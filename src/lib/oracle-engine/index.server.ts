
import { getHistory, getMarketSnapshot, getQuotes, searchSymbols } from "@/lib/yahoo";
import {
  atr, bollinger, calmar, downsideDeviation, ema, extractCloses, extractVolumes,
  macd, maxDrawdown, mean, roc, rsi, sharpe, sma, sortino, stdev,
} from "@/lib/indicators";
import { marketFearGreed, tickerBehavioral } from "@/lib/behavioral";
import { getTopFindsCached } from "../../routes/api/top-finds";
import { getNextBigCached } from "../../routes/api/next-big";
import { getNewsCached } from "../../routes/api/news";
import { getPulseCached } from "../../routes/api/pulse";
import { computeOracle100FromBars } from "@/lib/oracle100";
import { REGIONS, SECTORS } from "@/lib/universes";
import { getPrivateEquityCached } from "../../routes/api/private-equity";
import { computeMetaState } from "@/lib/meta-state";
import { evaluateArithmetic, lognormalSummary } from "@/lib/analysis-math";
import { uvetaStep, buildPerspectives } from "@/lib/uveta";
import { saveOracleForecast } from "@/lib/oracle-memory.server";

import { detectIntent, type Intent } from "./query-parser";
import { explainDefinition } from "./explanation-engine";

const r = (n: number | null | undefined, d = 2): string => {
  if (n == null || !Number.isFinite(n)) return "—";
  const f = 10 ** d;
  return (Math.round(n * f) / f).toLocaleString();
};

const pct = (n: number | null | undefined, d = 2): string =>
  n == null || !Number.isFinite(n)
    ? "—"
    : `${(Math.round(n * 10 ** d) / 10 ** d).toFixed(d)}%`;

const logReturnsLocal = (closes: number[]): number[] => {
  const o: number[] = [];
  for (let i = 1; i < closes.length; i++) {
    if (closes[i - 1] > 0 && closes[i] > 0) {
      o.push(Math.log(closes[i] / closes[i - 1]));
    }
  }
  return o;
};

// Normalize a Quote to short keys (price/changePct) so downstream renderers
// always have a real number. Session-aware: during pre/after-hours the current
// price is the extended-hours print, not the last regular-session close.
const qPrice = (q: any): number | null | undefined => {
  const state = String(q?.marketState ?? "").toUpperCase();
  const fin = (n: unknown) =>
    typeof n === "number" && Number.isFinite(n) && n > 0 ? n : null;

  if (state.includes("PRE")) {
    const p = fin(q?.preMarketPrice);
    if (p) return p;
  }

  if (state.includes("POST")) {
    const p = fin(q?.postMarketPrice);
    if (p) return p;
  }

  return q?.price ?? q?.regularMarketPrice ?? q?.last ?? null;
};

const qChangePct = (q: any): number | null | undefined => {
  const state = String(q?.marketState ?? "").toUpperCase();
  const fin = (n: unknown) =>
    typeof n === "number" && Number.isFinite(n) ? n : null;

  if (state.includes("PRE")) {
    const p = fin(q?.preMarketChangePercent);
    if (p != null) return p;
  }

  if (state.includes("POST")) {
    const p = fin(q?.postMarketChangePercent);
    if (p != null) return p;
  }

  return q?.changePct ?? q?.regularMarketChangePercent ?? null;
};

const quoteSymbol = (q: any): string =>
  String(q?.symbol ?? "").toUpperCase();

const asFinite = (n: unknown): number | null =>
  typeof n === "number" && Number.isFinite(n) ? n : null;

async function fetchLiveQuoteMap(symbols: string[]): Promise<Map<string, any>> {
  const unique = Array.from(
    new Set(symbols.map((s) => s.toUpperCase()).filter(Boolean))
  ).slice(0, 12);

  const quotes = await getQuotes(unique).catch(() => []);
  const map = new Map<string, any>();

  for (const q of quotes) {
    const sym = quoteSymbol(q);
    const price = asFinite(qPrice(q));

    if (!sym || price == null || price <= 0) continue;
    map.set(sym, q);
  }

  return map;
}

function mergeLivePriceIntoBars(
  bars: Awaited<ReturnType<typeof getHistory>>,
  quote: any
) {
  const live = asFinite(qPrice(quote));
  if (live == null || live <= 0 || bars.length === 0) return bars;

  const out = bars.slice();
  const lastBar = out[out.length - 1];
  const lastClose = asFinite(lastBar.c);

  if (lastClose == null) return out;

  out[out.length - 1] = {
    ...lastBar,
    c: live,
    h: Math.max(asFinite(lastBar.h) ?? live, live),
    l: Math.min(asFinite(lastBar.l) ?? live, live),
    v: asFinite(quote?.regularMarketVolume) ?? lastBar.v,
  };

  return out;
}

function quoteSessionLabel(q: any): string {
  const state = String(q?.marketState ?? "").toUpperCase();

  if (state.includes("PRE")) return "pre-market";
  if (state.includes("POST")) return "after-hours";
  if (state.includes("REGULAR")) return "regular-session";
  if (state.includes("CLOSED")) return "latest official";

  return "Yahoo quote";
}

function evidenceNote(signals: string[]): string {
  if (!signals.length) return "no confirmed live signal";
  return signals.join(" · ");
}

function namedBiases(
  rsiVal: number | null,
  distFromHigh: number,
  distFromLow: number,
  volZ: number | null
): string[] {
  const out: string[] = [];

  if (rsiVal != null && rsiVal > 70) {
    out.push("HERDING", "RECENCY", "OVERCONFIDENCE");
  }

  if (rsiVal != null && rsiVal < 30) {
    out.push("LOSS_AVERSION", "DISPOSITION");
  }

  if (distFromHigh > -2) out.push("ANCHORING (52w high)");
  if (distFromLow < 5) out.push("ANCHORING (52w low)");

  if (volZ != null && volZ > 2) {
    out.push("AVAILABILITY", "NARRATIVE_REFLEXIVITY");
  }

  if (out.length === 0) {
    out.push("CONFIRMATION (low-conviction regime)");
  }

  return Array.from(new Set(out));
}

// ───────────────────────────── synthesis ─────────────────────────────

async function synthTicker(
  symbols: string[],
  deep: boolean
): Promise<string> {
  const blocks: string[] = [];
  const liveQuoteMap = await fetchLiveQuoteMap(symbols);

  for (const sym of symbols) {
    const liveQuote = liveQuoteMap.get(sym.toUpperCase());
    const livePrice = asFinite(qPrice(liveQuote));

    try {
      const bars = await getHistory(sym, "1y", "1d");
      const closes = extractCloses(bars);
      const vols = extractVolumes(bars);

      if (closes.length < 30) {
        blocks.push(
          livePrice != null
            ? `### ${sym}\n**Latest available price:** **$${r(livePrice)}**${qChangePct(liveQuote) != null ? ` (${pct(qChangePct(liveQuote), 2)})` : ""}. Insufficient Yahoo history for indicators.`
            : `### ${sym}\nInsufficient Yahoo history / live quote unavailable.`
        );
        continue;
      }

      const last = closes[closes.length - 1];
      const first = closes[0];

      const m = macd(closes);
      const bb = bollinger(closes, 20, 2);
      const dd = maxDrawdown(closes);

      const sma20v = sma(closes, 20);
      const sma50v = sma(closes, 50);
      const sma200v = sma(closes, 200);

      const rsi14 = rsi(closes, 14);
      const annVol = stdev(logReturnsLocal(closes)) * Math.sqrt(252) * 100;

      const volumeBaseline = vols.slice(-21, -1);
      const vol20 = volumeBaseline.length === 20 ? mean(volumeBaseline) : null;
      const volumeSd = stdev(volumeBaseline);

      const volZ =
        vol20 != null && volumeSd > 0
          ? (vols[vols.length - 1] - vol20) / volumeSd
          : null;

      const Pmax =
        asFinite(liveQuote?.fiftyTwoWeekHigh) ?? Math.max(...closes);

      const Pmin =
        asFinite(liveQuote?.fiftyTwoWeekLow) ?? Math.min(...closes);

      const distHigh = (last / Pmax - 1) * 100;
      const distLow = (last / Pmin - 1) * 100;

      const regime = sma200v
        ? last > sma200v
          ? "BULL"
          : "BEAR"
        : "UNKNOWN";

      const beh = await tickerBehavioral(sym).catch(() => null as any);
      const oracle = deep
        ? Promise.resolve().then(() => computeOracle100FromBars({ symbol: sym }, bars)).catch(() => null)
        : null;

      const biases = namedBiases(rsi14, distHigh, distLow, volZ);

      const thesisDir =
        sma50v && last > sma50v && (m?.hist ?? 0) > 0
          ? "constructive"
          : sma50v && last < sma50v && (m?.hist ?? 0) < 0
            ? "deteriorating"
            : "mixed";

      const parts: string[] = [];

      parts.push(
        `### ${sym}${liveQuote?.shortName ? ` (${liveQuote.shortName})` : ""} — ${thesisDir.toUpperCase()} (${regime} regime)`
      );

      if (livePrice != null) {
        parts.push(
          `**[LATEST AVAILABLE QUOTE]** Current ${quoteSessionLabel(liveQuote)} price **$${r(livePrice)}**${qChangePct(liveQuote) != null ? ` (${pct(qChangePct(liveQuote), 2)})` : ""}${liveQuote?.currency ? ` ${liveQuote.currency}` : ""}. Source **${liveQuote?.source ?? "unknown"}** · observed **${liveQuote?.observedAt ?? "timestamp unavailable"}** · retrieved **${liveQuote?.retrievedAt ?? "unknown"}** · ${liveQuote?.isRealTime === true ? "provider reports real-time" : "delay unknown or delayed"}. Daily indicators use observed historical closes; this spot anchors the forward scenario only.`
        );

        parts.push(
          `**Thesis:** ${sym} prints **$${r(livePrice)}** with **RSI ${r(rsi14, 1)}** and **${pct(annVol, 1)} ann. vol**. Trend tape is ${thesisDir}; behavioral read is ${beh?.regime ?? "—"}.`
        );
      } else {
        parts.push(
          `**[LATEST AVAILABLE QUOTE]** Current quote unavailable from Yahoo right now; no current dollar price is being printed.`
        );

        parts.push(
          `**Thesis:** Indicator stack uses the latest available Yahoo daily bar with **RSI ${r(rsi14, 1)}** and **${pct(annVol, 1)} ann. vol**. Trend tape is ${thesisDir}; behavioral read is ${beh?.regime ?? "—"}.`
        );
      }

      parts.push("");

      parts.push(
        `**[QUANT]** TR ${pct((last / first - 1) * 100, 1)} (1y) · ROC10 ${pct(roc(closes, 10), 1)} · ROC30 ${pct(roc(closes, 30), 1)} · ROC90 ${pct(roc(closes, 90), 1)} · MACD ${m ? `${r(m.macd, 3)}/${r(m.signal, 3)} (hist ${r(m.hist, 3)})` : "—"} · Sharpe ${r(sharpe(closes), 2)} · Sortino ${r(sortino(closes), 2)} · Calmar ${r(calmar(closes), 2)} · MDD ${dd ? pct(dd.dd_pct, 1) : "—"} over ${dd?.duration ?? "—"}d.`
      );

      parts.push(
        `**[TECH]** SMA20 ${r(sma20v)} · SMA50 ${r(sma50v)} · SMA200 ${r(sma200v)} · price vs SMA200 ${pct(sma200v ? (last / sma200v - 1) * 100 : null, 1)} · Bollinger %B ${bb ? r(bb.pctB, 2) : "—"} · ATR14 ${r(atr(bars, 14), 2)} · realized vol 20d ${pct(stdev(logReturnsLocal(closes.slice(-20))) * Math.sqrt(252) * 100, 1)}.`
      );

      parts.push(
        livePrice != null
          ? `**[MICROSTRUCTURE]** last vol ${r(vols[vols.length - 1], 0)} vs 20d avg ${r(vol20, 0)} · volume z-score **${r(volZ, 2)}** · $ vol today ≈ $${r((vols[vols.length - 1] || 0) * last, 0)}.`
          : `**[MICROSTRUCTURE]** last vol ${r(vols[vols.length - 1], 0)} vs 20d avg ${r(vol20, 0)} · volume z-score **${r(volZ, 2)}**. Dollar-volume estimate paused until live quote returns.`
      );

      if (beh) {
        parts.push(
          `**[BEHAVIOR]** anchoring distance from 52w high **${pct(distHigh, 1)}** / low **${pct(distLow, 1)}** · reflexivity (px/vol corr) **${r(beh.reflexivity_20d, 2)}** · crowding **${r(beh.crowding?.compression_ratio, 2)}** · recency-z **${r(beh.recency?.z_score, 2)}**. Active biases: ${biases.join(", ")}. Reflexive loop: price → narrative (volume z=${r(volZ, 2)}) → flow → price.`
        );
      }

      if (oracle) {
        const o = oracle.master;

        parts.push(
          `**[ORACLE100]** Ψ psychology ${r(o.psychology, 3)} · ℐ information ${r(o.information, 3)} · ε execution ${r(o.execution, 3)} · 𝐒₉₉ final ${r(o.final_signal, 3)} · next-bar drift heuristic ${pct(o.next_price_drift * 100, 2)} · regime-shift heuristic ${r(oracle.diagnostics.regime_shift, 2)} · avalanche heuristic ${r(oracle.diagnostics.avalanche_risk, 2)} · anchor ${r(oracle.diagnostics.P_anchor)}${livePrice != null ? ` vs historical close ${r(last)}` : " (latest daily-history basis)"}.`
        );

        const meta = computeMetaState(closes, o, {
          behavioral: beh ? (beh.reflexivity_20d ?? 0) : 0,
        });

        parts.push(
          `**[META Ω*]** A* **${r(meta.A_star, 3)}** · Ω* **${r(meta.Omega_star, 3)}** · P(up) ${pct(meta.P_up * 100, 0)} · E[R]₆₀d ${pct(meta.E_R_60d * 100, 2)} · dispersion score ${r(meta.BC, 2)} · DQ proxy ${r(meta.DQ, 2)} · signal agreement proxy ${r(meta.CSA, 2)} · RU ${r(meta.RU, 2)} · Risk ${r(meta.Risk, 2)} · edge ${r((meta as any).DirectionalEdge, 3)} · **TradeScore ${r(meta.TradeScore, 4)} → ${meta.Action}**. (A* = regime-adj alpha; Ω* = tanh(Ω′ + A* + C + Conf − U); TradeScore = P(up)·E[R]·BC·DQ·CSA·(1−Risk)·Ω*.)`
        );

        const perspectives = buildPerspectives({
          last,
          sma50: sma50v,
          sma200: sma200v,
          rsi14,
          macdHist: m?.hist ?? null,
          volZ,
          annVol,
          oracleSignal: o.final_signal,
          behReflexivity: beh?.reflexivity_20d ?? 0,
          metaEdge: (meta as any).DirectionalEdge ?? 0,
        });

        const uv = uvetaStep({
          perspectives,
          prevUpsilon: o.final_signal,
        });

        const topAttn = Object.entries(uv.attention)
          .sort((a, b) => b[1] - a[1])
          .slice(0, 3)
          .map(([k, v]) => `${k} ${r(v, 2)}`)
          .join(" · ");

        parts.push(
          `**[UVETA Υ* — request-scoped, no persistent learning]** Υ_{t+1} **${r(uv.Upsilon, 3)}** · Ξ synth ${r(uv.Xi, 3)} · Λ contradiction ${r(uv.Lambda, 3)} · Ω coherence ${r(uv.Omega, 3)} · Θ novelty ${r(uv.Theta, 3)} · Φ failure ${r(uv.Phi, 3)} · σ uncertainty ${r(uv.Sigma, 3)} · J ${r(uv.J, 3)} → **${uv.state}**. Attention: ${topAttn}. (Master law: Υ_{t+1} = tanh(Υ_t ⊕ Ξ ⊕ −Λ ⊕ −Φ ⊕ Θ); contradiction and prediction error erode understanding, novelty perturbs it.)`
        );
      }

      // ─────────────────────────────────────────────────────────────
      // SCENARIO ENGINE — 60 TRADING SESSIONS
      // ─────────────────────────────────────────────────────────────

      const recentRets = logReturnsLocal(closes).slice(-90);
      const dailyVol = stdev(recentRets);
      const dailyMean = mean(recentRets.slice(-60));

      // Historical mean log return is the drift estimator.
      // Oracle scores are not calibrated drift.
      const rawDrift = dailyMean * 60;

      const driftCap = Math.min(
        0.35,
        Math.max(0.06, dailyVol * Math.sqrt(60) * 0.75 + 0.06)
      );

      const drift = Math.max(
        -driftCap,
        Math.min(driftCap, rawDrift)
      );

      const horizonVol = dailyVol * Math.sqrt(60);
      const anchorSpot = livePrice ?? last;

      const scenario = lognormalSummary(
        anchorSpot,
        drift,
        horizonVol ** 2
      );

      const upTarget = scenario.p95;
      const dnTarget = scenario.p05;
      const baseTarget = scenario.median;

      // ─────────────────────────────────────────────────────────────
      // PERSISTENT FORECAST MEMORY
      // ─────────────────────────────────────────────────────────────
      // Save only when an actual live quote is available.
      // The scenario horizon is 60 trading sessions.
      // 84 calendar days is an approximation, not an exact trading calendar.

      if (
        livePrice != null &&
        Number.isFinite(anchorSpot) &&
        anchorSpot > 0
      ) {
        const forecastedAt = new Date();

        const targetAt = new Date(
          forecastedAt.getTime() + 84 * 24 * 60 * 60 * 1000
        );

        const memoryResult = await saveOracleForecast({
          symbol: sym,
          forecastedAt,
          targetAt,
          spotPrice: anchorSpot,
          expectedReturn: scenario.expectedReturn,
          probabilityUp: scenario.pUp,
          lowerPrice: scenario.p05,
          upperPrice: scenario.p95,
          dataSource: liveQuote?.source ?? "unknown",
          formulaVersion: "scenario-lognormal-v1",
          forecastType: "uncalibrated",
          metadata: {
            horizon_sessions: 60,
            target_date_method: "approx_84_calendar_days",
            horizon_date_approximate: true,
            daily_volatility: dailyVol,
            historical_daily_mean: dailyMean,
            capped_horizon_drift: drift,
            horizon_volatility: horizonVol,
            live_quote_source: liveQuote?.source ?? "unknown",
            live_quote_observed_at: liveQuote?.observedAt ?? null,
            model_assumptions: [
              "independent normally distributed daily log returns",
              "historical volatility",
              "capped historical drift",
            ],
          },
        });

        if (!memoryResult.saved) {
          console.warn(
            `[Oracle memory] ${sym} forecast was not saved:`,
            memoryResult.error
          );
        }
      }

      parts.push(
        livePrice != null
          ? `**[SCENARIOS — 60d horizon]** Anchor spot **$${r(anchorSpot)}** · Model median $${r(baseTarget)} · 5th–95th percentile interval $${r(dnTarget)}–$${r(upTarget)} · model P(end above spot) ${pct(scenario.pUp * 100, 1)}. Assumes independent normally distributed daily log returns, historical volatility and capped historical drift; 60 trading sessions, not calendar days. These are uncalibrated model estimates, not guaranteed coverage or price predictions.`
          : `**[SCENARIOS — 60d horizon]** Dollar targets paused because Yahoo live quote is unavailable. No current-price scenario is published without a quote.`
      );

      parts.push(
        `**[RISK GEOMETRY]** ann. vol ${pct(annVol, 1)} · downside dev ${pct(downsideDeviation(closes), 1)} · MDD ${dd ? pct(dd.dd_pct, 1) : "—"} · regime ${regime}. Fragility ${rsi14 != null && rsi14 > 70 ? "elevated (overbought)" : rsi14 != null && rsi14 < 30 ? "elevated (oversold cascade)" : "moderate"}.`
      );

      parts.push(
        `**[ASYMMETRY]** Reward/risk ~ ${r((upTarget - anchorSpot) / Math.max(anchorSpot - dnTarget, 0.01), 2)}× with current setup. ${distHigh > -3 ? "Near 52w high — breakout vs. exhaustion choice." : distLow < 5 ? "Near 52w low — capitulation vs. continuation choice." : "Mid-range — momentum-driven."}.`
      );

      blocks.push(parts.join("\n"));
    } catch (e) {
      blocks.push(
        livePrice != null
          ? `### ${sym}${liveQuote?.shortName ? ` (${liveQuote.shortName})` : ""}\n**[LATEST AVAILABLE QUOTE]** Current price **$${r(livePrice)}**${qChangePct(liveQuote) != null ? ` (${pct(qChangePct(liveQuote), 2)})` : ""}${liveQuote?.currency ? ` ${liveQuote.currency}` : ""}.\n\nHistorical indicator stack unavailable right now (${String(e).slice(0, 120)}), so Oracle is not producing RSI/MACD/scenarios for this symbol until Yahoo history is available.`
          : `### ${sym}\n_Could not fetch live quote or history — ${String(e).slice(0, 140)}._`
      );
    }
  }

  blocks.push(
    `\n---\n*Not investment advice. Synthesis from Yahoo/NASDAQ feed + Oracle100 behavioral state-space. No LLM call on this path — pure data + math.*`
  );

  return blocks.join("\n\n");
}

async function synthPulse(): Promise<string> {
  const [pulse, fg, snap] = await Promise.all([
    getPulseCached().catch(() => null),
    marketFearGreed().catch(() => null),
    getMarketSnapshot().catch(() => null),
  ]);

  const out: string[] = [];
  out.push(`## OMEGA THETA — GLOBAL MARKET PULSE`);

  if (fg) {
    out.push(
      `**[BEHAVIOR]** Composite fear/greed **${r(fg.score, 0)}/100 → ${fg.regime}**. Components: ${Object.entries(fg.components).map(([k, v]) => `${k} ${r(v, 0)}`).join(" · ")}.`
    );
  }

  if (snap?.length) {
    const named = snap
      .slice(0, 12)
      .map((q: any) => `${q.symbol} ${r(qPrice(q))} (${pct(qChangePct(q), 2)})`)
      .join(" · ");

    out.push(`**[QUANT]** Indices/cross-asset: ${named}.`);
  }

  if (pulse) {
    if (pulse.narrative_dominant) {
      out.push(`**[NARRATIVE]** ${pulse.narrative_dominant}`);
    }

    if (pulse.top_bullish?.length) {
      out.push(
        `**[OPPORTUNITY]** Top bullish: ${pulse.top_bullish.slice(0, 5).map((x: any) => `${x.symbol} (${r(x.score, 2)})`).join(", ")}.`
      );
    }

    if (pulse.highest_anomalies?.length) {
      out.push(
        `**[RISK / ASYMMETRY]** Anomalies: ${pulse.highest_anomalies.slice(0, 5).map((x: any) => `${x.symbol} (${r(x.score, 2)})`).join(", ")}.`
      );
    }
  }

  out.push(`\n---\n*Pure data synthesis. No LLM in-loop on this request.*`);
  return out.join("\n\n");
}

async function synthTopFinds(): Promise<string> {
  const tf: any = await getTopFindsCached().catch(() => null);

  if (!tf?.finds?.length) {
    return "Top finds engine returned no rankings.";
  }

  const rows = tf.finds.slice(0, 10).map((f: any, i: number) =>
    `${i + 1}. **${f.symbol}** — $${r(f.price)} · score ${r(f.score, 1)} · ${pct(f.change_pct, 2)} · RSI ${r(f.rsi14, 0)} · RS vs SPY ${pct(f.rs_vs_spy, 1)} · ${f.signal || "MIXED"}`
  );

  return [
    `## TOP FINDS — LIVE RANKED BOARD`,
    ...rows,
    "\n*Composite = momentum × trend × rel-strength × vol thrust × quality. Pure data.*",
  ].join("\n");
}

async function synthNextBig(): Promise<string> {
  const nb: any = await getNextBigCached().catch(() => null);

  if (!nb?.movers?.length) {
    return "Next-big scanner returned no candidates.";
  }

  const rows = nb.movers.slice(0, 12).map((f: any, i: number) =>
    `${i + 1}. **${f.symbol}** — $${r(f.price)} · anomaly ${r(f.anomaly_score, 0)} · heuristic confidence ${r(f.confidence, 0)} (not calibrated) · ${evidenceNote(f.signals || [])} — ${f.catalyst || f.thesis || ""}`
  );

  return [
    `## NEXT BIG MOVERS — MICRO/SMALL/MID-CAP SCANNER`,
    ...rows,
  ].join("\n");
}

async function synthNews(): Promise<string> {
  const n: any = await getNewsCached().catch(() => null);

  if (!n?.items?.length) {
    return "News engine returned no events.";
  }

  const rows = n.items.slice(0, 12).map((e: any, i: number) =>
    `${i + 1}. **[${e.classification || "INFO"}]** ${e.title} — importance ${r(e.importance, 2)} ${e.tickers?.length ? `· ${e.tickers.slice(0, 4).join(", ")}` : ""}\n   ${e.synthesis ?? ""}`
  );

  return [`## TOP EMERGING EVENTS`, ...rows].join("\n\n");
}

async function synthPrivateEquity(): Promise<string> {
  const pe: any = await getPrivateEquityCached().catch(() => null);

  if (!pe?.segments) {
    return "Private-equity hub unavailable.";
  }

  const out = [`## PRIVATE EQUITY / ALT-ASSET HUB`];

  for (const seg of Object.values(pe.segments) as any[]) {
    const top = (seg.rows || [])
      .slice(0, 5)
      .map(
        (x: any) =>
          `${x.symbol} ${r(qPrice(x))} (${pct(qChangePct(x), 2)}) score ${r(x.score, 2)}`
      )
      .join(" · ");

    out.push(`**${seg.label}** — ${top}`);
  }

  return out.join("\n\n");
}

async function synthRegionSector(
  group: "region" | "sector",
  key: string
): Promise<string> {
  const src: any = group === "sector" ? SECTORS : REGIONS;
  const entry = src[key.toLowerCase()];

  if (!entry) return `Unknown ${group}: ${key}`;

  const q = await getQuotes(entry.symbols).catch(() => []);

  const rows = q
    .slice(0, 20)
    .map(
      (x: any) =>
        `- **${x.symbol}** ${r(qPrice(x))} (${pct(qChangePct(x), 2)})${x.shortName ? ` — ${x.shortName}` : ""}`
    );

  return [`## ${entry.label.toUpperCase()} (${group.toUpperCase()})`, ...rows].join("\n");
}

async function synthSearch(q: string): Promise<string> {
  const res: any = await searchSymbols(q).catch(() => null);

  if (!res?.quotes?.length) {
    return `No matches for "${q}".`;
  }

  const rows = res.quotes
    .slice(0, 10)
    .map(
      (x: any) =>
        `- **${x.symbol}** — ${x.shortname ?? x.longname ?? ""} (${x.exchDisp ?? ""})`
    );

  return [
    `## SEARCH — "${q}"`,
    ...rows,
    "\n*Use $TICKER in your query to pull full quant + behavioral synthesis.*",
  ].join("\n");
}

function intentToUIAction(intent: Intent): any[] {
  switch (intent.kind) {
    case "ui_add_bag":
      return (intent.symbols.length ? intent.symbols : [intent.symbol])
        .slice(0, 12)
        .map((s) => ({
          ui_action: "add_to_bag",
          symbol: s,
          thresholdPct: 3,
        }));

    case "ui_remove_bag":
      return (intent.symbols.length ? intent.symbols : [intent.symbol])
        .slice(0, 12)
        .map((s) => ({
          ui_action: "remove_from_bag",
          symbol: s,
        }));

    case "ui_simulate":
      return [{ ui_action: "simulate", symbol: intent.symbol }];

    case "ui_open":
      return [{ ui_action: "open_ticker", symbol: intent.symbol }];

    case "ui_switch_tab":
      return [{ ui_action: "switch_tab", tab: intent.tab }];

    default:
      return [];
  }
}

function localBasicAnswer(query: string): string | null {
  const q = query.trim();
  const lower = q.toLowerCase();

  const arithmetic =
    q.match(/^\s*(?:what\s+is|calculate|compute)\s+([0-9+\-*/().^\s]+)\??\s*$/i) ??
    q.match(/^\s*([0-9+\-*/().^\s]+)=?\s*$/);

  if (arithmetic) {
    const expr = arithmetic[1].trim();
    const value = evaluateArithmetic(expr);

    return value == null
      ? "That expression is invalid or has no finite result; check parentheses and division by zero."
      : `${expr} = **${Number(value.toPrecision(14)).toLocaleString("en-US", { maximumSignificantDigits: 14 })}**`;
  }

  if (
    /\b(what is|define|explain)\b.*\b(inflation|inflacion|inflación)\b/i.test(
      lower
    )
  ) {
    return "**Inflation** is a sustained rise in the general price level, which means each unit of currency buys less over time. Main drivers: demand running hotter than supply, higher input costs, money/credit expansion, supply shocks, and expectations feeding into wages/prices.";
  }

  if (
    /\b(que es|qué es|define|explica)\b.*\b(inflacion|inflación)\b/i.test(
      lower
    )
  ) {
    return "**La inflación** es un aumento sostenido del nivel general de precios. En términos simples: con la misma cantidad de dinero compras menos que antes. Suele venir de demanda fuerte, costos más altos, expansión de crédito/dinero, shocks de oferta y expectativas que se trasladan a salarios/precios.";
  }

  if (
    /\b(what is|explain)\b.*\b(uveta|oracle100|oracle 100)\b/i.test(lower)
  ) {
    return "**UVETA** is the app’s recursive market-cognition layer: it combines multiple perspectives — trend, momentum, psychology, flow, risk, Oracle100, behavior, and meta-state — into a bounded understanding state. It is not a magic price predictor; it produces probabilistic, uncertainty-aware market scenarios anchored to live prices.";
  }

  if (/^(hi|hello|hey|yo|hola|bonjour|hallo|ciao|ol[áa])\b[!?.\s]*$/i.test(lower)) {
    return "Hello — I am the independent Oracle quantitative engine. Try ANALYZE NVDA, MARKET PULSE, EXPLAIN RSI, or CALCULATE 2 + 3. Unsupported questions are identified clearly.";
  }

  return null;
}

async function deterministicAnswer(
  query: string,
  intent: Intent
): Promise<string> {
  try {
    switch (intent.kind) {
      case "ui_add_bag":
        return `Requested adding **${intent.symbols.join(", ")}** to the Bag. Alerts run while the app is open and market data is available.`;

      case "ui_remove_bag":
        return `Removed **${intent.symbol}** from the Bag.`;

      case "ui_simulate":
        return `Opening the seeded historical-log-return scenario engine for **${intent.symbol}**. Simulations are not guaranteed forecasts.`;

      case "ui_open":
        return `Opening **${intent.symbol}**.`;

      case "ui_switch_tab":
        return `Switched to **${intent.tab}**.`;

      case "definition":
        return explainDefinition(intent.query);

      case "compare":
        return `## COMPARISON\nSame definitions and historical windows for each symbol; do not compare raw prices as valuations.\n\n${await synthTicker(intent.symbols, true)}`;

      case "ticker":
        return await synthTicker(intent.symbols, intent.deep);

      case "pulse":
        return await synthPulse();

      case "fear_greed": {
        const fg = await marketFearGreed();

        return `## FEAR / GREED\n\n**${r(fg.score, 0)}/100 → ${fg.regime}**\n\nComponents: ${Object.entries(fg.components).map(([k, v]) => `${k} ${r(v as number, 0)}`).join(" · ")}.`;
      }

      case "snapshot": {
        const s = await getMarketSnapshot();

        return [
          `## GLOBAL SNAPSHOT`,
          ...s.map(
            (q: any) =>
              `- **${q.symbol}** ${r(qPrice(q))} (${pct(qChangePct(q), 2)})${q.shortName ? ` — ${q.shortName}` : ""}`
          ),
        ].join("\n");
      }

      case "top_finds":
        return await synthTopFinds();

      case "next_big":
        return await synthNextBig();

      case "news":
        return await synthNews();

      case "private_equity":
        return await synthPrivateEquity();

      case "region_sector":
        return await synthRegionSector(intent.group, intent.key);

      case "search":
        return await synthSearch(intent.query);

      case "help":
      default: {
        const basic = localBasicAnswer(query);

        if (basic) return basic;

        return `This deterministic engine does not support that question yet. Try ANALYZE NVDA, COMPARE NVDA AMD, RISK NVDA, MARKET PULSE, SHOW FORMULAS, EXPLAIN RSI, or CALCULATE (2 + 3) * 4.`;
      }
    }
  } catch (e) {
    return "The requested market data is temporarily unavailable. Arithmetic and formula explanations still work; try the analysis again later.";
  }
}

function synthHelp(): string {
  return [
    `## OMEGA THETA CORE`,
    ``,
    `Independent quantitative engine over available market observations. Supported commands require no generative AI.`,
    ``,
    `**Examples:**`,
    `- \`NVDA\` or \`$TSLA deep\` — full quant + behavioral + Oracle100 synthesis`,
    `- \`market pulse\` / \`fear greed\` / \`snapshot\` — global regime`,
    `- \`top finds\` / \`next big movers\` / \`news\` — live ranked boards`,
    `- \`private equity\` — alt-asset / BDC / PE-ETF hub`,
    `- \`semiconductors\`, \`china\`, \`energy\`, \`biotech\` — region/sector pull`,
    `- \`add NVDA to bag\` / \`simulate TSLA\` / \`switch to PULSE\` — UI control`,
    `- \`explain reflexivity\` / \`what is Oracle100\` — free-form Q&A`,
  ].join("\n");
}

export async function runOracleQuery(query: string) {
  const started = performance.now();

  if (query.length > 4000) {
    return {
      text: "Please keep the command under 4,000 characters.",
      ui_action: null,
      ui_actions: [],
      engine: "deterministic",
    };
  }

  const basic = localBasicAnswer(query);
  const intent = detectIntent(query);
  const text = basic ?? (await deterministicAnswer(query, intent));
  const acts = basic ? [] : intentToUIAction(intent);

  return {
    text,
    ui_action: acts[0] ?? null,
    ui_actions: acts,
    engine: "deterministic",
    execution_ms: Math.round(performance.now() - started),
  };
}
