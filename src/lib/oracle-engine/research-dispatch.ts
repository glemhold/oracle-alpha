
import { getTopFindsCached } from "../../routes/api/top-finds";
import { getNextBigCached } from "../../routes/api/next-big";
import { getQuotes } from "@/lib/yahoo";
import { interpretResearchQuestion } from "./research-intent";
import {
  getForecastTargetDate,
  getMarketClock,
  formatMarketDateTime,
} from "./temporal-intelligence";

type AnyRecord = Record<string, any>;

const fmt = (n: unknown, digits = 2): string => {
  if (typeof n !== "number" || !Number.isFinite(n)) return "Unavailable";

  return n.toLocaleString("en-US", {
    minimumFractionDigits: digits,
    maximumFractionDigits: digits,
  });
};

const money = (n: unknown): string =>
  typeof n === "number" && Number.isFinite(n)
    ? `$${fmt(n)}`
    : "Unavailable";

const percent = (n: unknown): string =>
  typeof n === "number" && Number.isFinite(n)
    ? `${fmt(n)}%`
    : "Unavailable";

function horizonLabel(horizon: string): string {
  const labels: Record<string, string> = {
    "1h": "one hour",
    close: "market close",
    "1d": "one trading day",
    "3d": "three trading days",
    "5d": "five trading days",
    "20d": "twenty trading days",
    "60d": "sixty trading days",
  };

  return labels[horizon] ?? horizon;
}

function explainIntent(intent: string): string {
  const descriptions: Record<string, string> = {
    turnaround_scan: "Recovery and reversal signals",
    upside_scan: "Positive momentum and upside signals",
    downside_scan: "Negative momentum and deterioration signals",
    sell_risk_scan: "Downside and deterioration risk indicators",
    price_forecast: "Price research",
    time_forecast: "Time-horizon research",
    comparison: "Comparative research",
    general_research: "General quantitative research",
  };

  return descriptions[intent] ?? "Quantitative research";
}

function normalizeSignals(...values: unknown[]): string[] {
  const result = new Set<string>();

  for (const value of values) {
    if (Array.isArray(value)) {
      for (const signal of value) {
        if (typeof signal === "string" && signal.trim()) {
          result.add(signal.trim().toUpperCase());
        }
      }
    } else if (typeof value === "string" && value.trim()) {
      result.add(value.trim().toUpperCase());
    }
  }

  return [...result];
}

function scoreTurnaround(item: AnyRecord): number {
  const signals = normalizeSignals(item.signals);
  let score = 0;

  if (signals.includes("OVERSOLD")) score += 25;
  if (signals.includes("MOMENTUM_ACCEL")) score += 15;
  if (signals.includes("VOL_COMPRESSION_COIL")) score += 10;
  if (signals.includes("TREND_THRUST")) score += 10;
  if (signals.includes("MOMENTUM_BREAKDOWN")) score -= 20;
  if (signals.includes("52W_LOW_TEST")) score += 5;
  if (signals.includes("OVERBOUGHT")) score -= 10;

  return score;
}

function rankCandidates(
  intent: string,
  topFinds: AnyRecord[],
  movers: AnyRecord[],
  limit: number,
  requestedSymbols: string[],
): AnyRecord[] {
  const combined = new Map<string, AnyRecord>();

  for (const item of topFinds) {
    if (!item.symbol) continue;

    combined.set(item.symbol, {
      ...item,
      source: "Top Finds scanner",
      signals: normalizeSignals(item.signal),
    });
  }

  for (const item of movers) {
    if (!item.symbol) continue;

    const existing = combined.get(item.symbol);

    combined.set(item.symbol, {
      ...existing,
      ...item,
      source: existing
        ? "Combined scanner data"
        : "Next Big scanner",
      signals: normalizeSignals(existing?.signals, item.signals),
    });
  }

  let candidates = [...combined.values()];

  if (requestedSymbols.length) {
    const requested = new Set(requestedSymbols);
    candidates = candidates.filter(item => requested.has(item.symbol));
  }

  const ranked = candidates.map(item => {
    const signals = normalizeSignals(item.signals);
    const bull = Number(item.bull_prob);
    const bear = Number(item.bear_prob);

    let researchScore = Number(
      item.score ?? item.anomaly_score ?? 0
    );

    if (intent === "turnaround_scan") {
      researchScore =
        scoreTurnaround({ ...item, signals }) +
        (Number.isFinite(bull) ? bull * 0.1 : 0);
    } else if (
      intent === "downside_scan" ||
      intent === "sell_risk_scan"
    ) {
      researchScore =
        (Number.isFinite(bear) ? bear : 0) +
        (signals.includes("MOMENTUM_BREAKDOWN") ? 20 : 0) +
        (signals.includes("VOL_EXPANSION") ? 10 : 0) +
        (signals.includes("OVERBOUGHT") ? 5 : 0);
    } else if (intent === "upside_scan") {
      researchScore =
        (Number.isFinite(bull) ? bull : 0) +
        Number(item.anomaly_score ?? item.score ?? 0) * 0.2;
    }

    return {
      ...item,
      signals,
      researchScore,
    };
  });

  ranked.sort((a, b) => b.researchScore - a.researchScore);

  return ranked.slice(0, limit);
}

function formatCandidate(item: AnyRecord, index: number): string {
  const signals = item.signals.length
    ? item.signals.join(", ")
    : "No additional signals";

  const hasProxy =
    typeof item.bull_prob === "number" &&
    typeof item.bear_prob === "number";

  return [
    `${index + 1}. **${item.symbol}**`,
    `Current available quote: ${money(item.price)}`,
    `Daily change: ${percent(item.change_pct)}`,
    `Research ranking score: ${fmt(item.researchScore, 1)}`,
    `Historical momentum: 5-day ${percent(item.ret_5d)}; 20-day ${percent(item.ret_20d)}`,
    `RSI: ${fmt(item.rsi14, 1)}`,
    `Signals: ${signals}`,
    hasProxy
      ? `Uncalibrated directional model output: bullish ${fmt(item.bull_prob, 0)}% / bearish ${fmt(item.bear_prob, 0)}%. These are heuristic scores, not verified probabilities.`
      : "",
    `Scanner source: ${item.source}`,
    item.catalyst ? `Research context: ${item.catalyst}` : "",
    item.why ? `Signal explanation: ${item.why}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function runResearchDispatch(
  question: string
): Promise<string> {
  const request = interpretResearchQuestion(question);
  const now = new Date();
  const clock = getMarketClock(now);
  const target = getForecastTargetDate(request.horizon, now);

  const [topResult, moverResult] = await Promise.all([
    getTopFindsCached().catch(() => null),
    getNextBigCached().catch(() => null),
  ]);

  const topFinds: AnyRecord[] = topResult?.finds ?? [];
  const movers: AnyRecord[] = moverResult?.movers ?? [];

  if (!topFinds.length && !movers.length) {
    return [
      "## ORACLE RESEARCH",
      "Both market scanners are currently unavailable.",
      "No forecast or probability has been fabricated.",
    ].join("\n\n");
  }

  let candidates = rankCandidates(
    request.intent,
    topFinds,
    movers,
    request.requestedLimit,
    request.symbols,
  );

  if (request.symbols.length) {
    const found = new Set(candidates.map(item => item.symbol));
    const missing = request.symbols.filter(symbol => !found.has(symbol));

    if (missing.length) {
      const quotes = await getQuotes(missing).catch(() => []);

      for (const quote of quotes as AnyRecord[]) {
        const price =
          quote.marketState?.toUpperCase().includes("PRE")
            ? quote.preMarketPrice ?? quote.regularMarketPrice
            : quote.marketState?.toUpperCase().includes("POST")
              ? quote.postMarketPrice ?? quote.regularMarketPrice
              : quote.regularMarketPrice ??
                quote.postMarketPrice ??
                quote.preMarketPrice;

        candidates.push({
          symbol: quote.symbol,
          price,
          change_pct:
            quote.regularMarketChangePercent ??
            quote.preMarketChangePercent ??
            quote.postMarketChangePercent,
          source: "Live quote only — not scanner ranked",
          researchScore: null,
          signals: [],
        });
      }
    }
  }

  if (!candidates.length) {
    return [
      "## ORACLE RESEARCH",
      `Research type: ${explainIntent(request.intent)}`,
      `Requested horizon: ${horizonLabel(request.horizon)}`,
      "No matching candidates were found in the available scanner universes.",
      "Try a supported ticker or a broader market scan.",
    ].join("\n\n");
  }

  const generatedAt =
    topResult?.generated_at ??
    moverResult?.generated_at ??
    now.toISOString();

  const sessionLabel: Record<string, string> = {
    PRE_MARKET: "Pre-market",
    REGULAR: "Regular trading session",
    AFTER_HOURS: "After-hours",
    CLOSED: "Market closed",
  };

  return [
    `## ORACLE — ${explainIntent(request.intent).toUpperCase()}`,
    `Question: ${request.originalQuestion}`,
    `Research horizon: ${horizonLabel(request.horizon)}`,
    `Calculated target date: ${formatMarketDateTime(target)}`,
    `Current market session: ${sessionLabel[clock.session]}`,
    `New York market date: ${clock.localDate}`,
    `Scanner data generated: ${generatedAt}`,
    `Results: ${candidates.length}`,
    "",
    ...candidates.map(formatCandidate),
    "",
    "### MODEL LIMITATIONS",
    "- Research scores rank available signals; they are not probabilities.",
    "- Bullish/bearish percentages are uncalibrated heuristic estimates, not validated odds.",
    "- Current quotes may be delayed or stale.",
    "- The target date is a calculated research horizon, not a prediction of when a price will be reached.",
    "- This version does not yet calculate a validated future price target.",
    "- No result guarantees a market outcome or tells you to buy or sell.",
  ].join("\n\n");
}
