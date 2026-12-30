
import { getTopFindsCached } from "../../routes/api/top-finds";
import { getNextBigCached } from "../../routes/api/next-big";
import { getQuotes } from "@/lib/yahoo";
import { interpretResearchQuestion } from "./research-intent";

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

function scoreTurnaround(item: AnyRecord): number {
  const signals = Array.isArray(item.signals) ? item.signals : [];
  let score = 0;

  if (signals.includes("OVERSOLD")) score += 25;
  if (signals.includes("MOMENTUM_ACCEL")) score += 15;
  if (signals.includes("VOL_COMPRESSION_COIL")) score += 10;
  if (signals.includes("TREND_THRUST")) score += 10;
  if (signals.includes("MOMENTUM_BREAKDOWN")) score -= 20;
  if (signals.includes("52W_LOW_TEST")) score += 5;

  return score;
}

function rankCandidates(
  intent: string,
  topFinds: AnyRecord[],
  movers: AnyRecord[],
  limit: number,
): AnyRecord[] {
  const combined = new Map<string, AnyRecord>();

  for (const item of topFinds) {
    combined.set(item.symbol, {
      ...item,
      source: "Top Finds scanner",
      signals: [item.signal].filter(Boolean),
    });
  }

  for (const item of movers) {
    const existing = combined.get(item.symbol);

    combined.set(item.symbol, {
      ...existing,
      ...item,
      source: existing
        ? "Combined scanner data"
        : "Next Big scanner",
    });
  }

  const candidates = [...combined.values()];

  const ranked = candidates.map((item) => {
    const turnaroundScore = scoreTurnaround(item);

    let researchScore = Number(item.score ?? item.anomaly_score ?? 0);

    if (intent === "turnaround_scan") {
      researchScore = turnaroundScore + Number(item.bull_prob ?? 0) * 0.1;
    } else if (
      intent === "downside_scan" ||
      intent === "sell_risk_scan"
    ) {
      researchScore =
        Number(item.bear_prob ?? 0) +
        (item.signals?.includes("MOMENTUM_BREAKDOWN") ? 20 : 0) +
        (item.signals?.includes("VOL_EXPANSION") ? 10 : 0);
    } else if (intent === "upside_scan") {
      researchScore =
        Number(item.bull_prob ?? 0) +
        Number(item.anomaly_score ?? item.score ?? 0) * 0.2;
    }

    return { ...item, researchScore };
  });

  ranked.sort((a, b) => b.researchScore - a.researchScore);

  return ranked.slice(0, limit);
}

function formatCandidate(item: AnyRecord, index: number): string {
  const signals = Array.isArray(item.signals)
    ? item.signals.join(", ")
    : "No additional signals";

  const hasProxy =
    typeof item.bull_prob === "number" &&
    typeof item.bear_prob === "number";

  return [
    `${index + 1}. **${item.symbol}**`,
    `Current available quote: ${money(item.price)}`,
    `Daily change: ${percent(item.change_pct)}`,
    `Research score: ${fmt(item.researchScore, 1)}`,
    `Historical momentum: 5-day ${percent(item.ret_5d)}; 20-day ${percent(item.ret_20d)}`,
    `RSI: ${fmt(item.rsi14, 1)}`,
    `Signals: ${signals}`,
    hasProxy
      ? `Directional heuristic: bullish ${fmt(item.bull_prob, 0)}% / bearish ${fmt(item.bear_prob, 0)}% — UNCALIBRATED, NOT A VERIFIED PROBABILITY`
      : "",
    `Scanner: ${item.source}`,
    item.catalyst ? `Research context: ${item.catalyst}` : "",
  ]
    .filter(Boolean)
    .join("\n");
}

export async function runResearchDispatch(question: string): Promise<string> {
  const request = interpretResearchQuestion(question);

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
  );

  if (request.symbols.length) {
    const requested = new Set(request.symbols);
    candidates = candidates.filter((item) => requested.has(item.symbol));

    const missing = request.symbols.filter(
      (symbol) => !candidates.some((item) => item.symbol === symbol),
    );

    if (missing.length) {
      const quotes = await getQuotes(missing).catch(() => []);
      for (const quote of quotes as AnyRecord[]) {
        candidates.push({
          symbol: quote.symbol,
          price:
            quote.preMarketPrice ??
            quote.postMarketPrice ??
            quote.regularMarketPrice,
          change_pct:
            quote.preMarketChangePercent ??
            quote.postMarketChangePercent ??
            quote.regularMarketChangePercent,
          source: "Live quote only",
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

  const generatedAt = new Date().toISOString();

  return [
    `## ORACLE — ${explainIntent(request.intent).toUpperCase()}`,
    `Question: ${request.originalQuestion}`,
    `Requested horizon: ${horizonLabel(request.horizon)}`,
    `Scanner data generated: ${topResult?.generated_at ?? moverResult?.generated_at ?? generatedAt}`,
    `Results: ${candidates.length}`,
    "",
    ...candidates.map(formatCandidate),
    "",
    "### MODEL LIMITATIONS",
    "- Research scores are ranking metrics, not probabilities.",
    "- Bullish/bearish percentages from the anomaly scanner are uncalibrated heuristic estimates.",
    "- Current quotes may be delayed; the provider's observation timestamp is not guaranteed.",
    "- This scanner does not yet calculate a validated future price target or the exact time a price may be reached.",
    "- No result guarantees a market outcome or tells you to buy or sell.",
  ].join("\n\n");
}
