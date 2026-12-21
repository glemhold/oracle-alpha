
import { extractCloses, logReturns, mean, stdev } from "./indicators";
import { lognormalSummary } from "./analysis-math";

/**
 * META-STATE LAYER
 *
 * Deterministic, reproducible heuristic calculations.
 *
 * Important limitations:
 * - BC is a scenario-dispersion score, NOT a Bayesian posterior.
 * - TradeScore is a heuristic composite, NOT a validated trading model.
 * - Action is a legacy label derived from heuristic thresholds.
 * - No persistent learning or calibrated forecast is claimed here.
 */

const tanh = Math.tanh;

const clamp01 = (x: number): number =>
  Math.max(0, Math.min(1, Number.isFinite(x) ? x : 0));

const clamp = (x: number, lo: number, hi: number): number =>
  Math.max(lo, Math.min(hi, Number.isFinite(x) ? x : 0));

function finiteOr(value: number | undefined, fallback: number): number {
  return typeof value === "number" && Number.isFinite(value)
    ? value
    : fallback;
}

function round(n: number, decimals = 3): number {
  if (!Number.isFinite(n)) return 0;
  const factor = 10 ** decimals;
  return Math.round(n * factor) / factor;
}

function normalizedProbabilities(probs: number[]): number[] {
  const valid = probs.map((p) =>
    typeof p === "number" && Number.isFinite(p) && p >= 0 ? p : 0
  );

  const total = valid.reduce((sum, p) => sum + p, 0);
  if (total <= 0) return [];

  return valid.map((p) => p / total);
}

/**
 * Historical, capped horizon drift.
 *
 * Oracle's next_price_drift is deliberately not treated as a calibrated
 * return forecast. It is used separately as a bounded directional input.
 */
function boundedHorizonDrift(
  closes: number[],
  horizon = 60
): number {
  const returns = logReturns(closes).slice(-90);

  if (returns.length < 2) return 0;

  const meanDaily = mean(returns.slice(-60));
  const dailyVol = stdev(returns);

  const raw = meanDaily * horizon;
  const cap = Math.min(
    0.35,
    Math.max(0.06, dailyVol * Math.sqrt(horizon) * 0.75 + 0.06)
  );

  return clamp(raw, -cap, cap);
}

// ── MAD outlier utility ────────────────────────────────────────────────

/**
 * Returns a copy with extreme values removed using median absolute deviation.
 * Do not apply this to close-price history before calculating returns:
 * removing price observations can distort chronology and risk.
 */
export function madScrub(
  values: number[],
  threshold = 3.5
): number[] {
  if (!Array.isArray(values)) return [];
  if (values.length < 5) return values.slice();

  const valid = values.filter(Number.isFinite);
  if (valid.length < 5) return valid;

  const sorted = [...valid].sort((a, b) => a - b);
  const median = sorted[Math.floor(sorted.length / 2)];

  const deviations = valid
    .map((value) => Math.abs(value - median))
    .sort((a, b) => a - b);

  const mad = deviations[Math.floor(deviations.length / 2)];

  if (!Number.isFinite(mad) || mad === 0) return valid;

  const safeThreshold =
    Number.isFinite(threshold) && threshold > 0 ? threshold : 3.5;

  return valid.filter(
    (value) =>
      Math.abs((0.6745 * (value - median)) / mad) <= safeThreshold
  );
}

// ── Cross-source agreement ─────────────────────────────────────────────

/**
 * Fraction of nonzero signals agreeing with the dominant direction.
 * Signals are expected to be in the range [-1, 1].
 */
export function crossSourceAgreement(signals: number[]): number {
  if (!Array.isArray(signals)) return 0.5;

  const valid = signals.filter(
    (signal) =>
      Number.isFinite(signal) &&
      signal !== 0
  );

  if (valid.length === 0) return 0.5;

  const positive = valid.filter((signal) => signal > 0).length;
  const negative = valid.length - positive;

  return Math.max(positive, negative) / valid.length;
}

// ── Per-document data quality ──────────────────────────────────────────

export function docDataQuality(d: {
  source_trust?: number;
  historical_accuracy?: number;
  freshness?: number;
  verified?: boolean;
  length?: number;
  sentiment_confidence?: number;
}): number {
  const sourceTrust = clamp01(finiteOr(d.source_trust, 0.5));
  const historicalAccuracy = clamp01(
    finiteOr(d.historical_accuracy, 0.5)
  );
  const freshness = clamp01(finiteOr(d.freshness, 0.5));
  const sentimentConfidence = clamp01(
    finiteOr(d.sentiment_confidence, 1)
  );

  const length =
    typeof d.length === "number" && Number.isFinite(d.length)
      ? Math.max(0, d.length)
      : 0;

  const adjustedTrust =
    0.7 * sourceTrust + 0.3 * historicalAccuracy;

  const lengthScore = Math.min(length / 500, 1);
  const verificationScore = d.verified === true ? 1 : 0.4;

  return clamp01(
    0.35 * adjustedTrust +
    0.25 * freshness +
    0.20 * verificationScore +
    0.10 * lengthScore +
    0.10 * sentimentConfidence
  );
}

// ── Regime-aware trust threshold ────────────────────────────────────────

export function regimeTrustThreshold(regime: string): number {
  switch (String(regime).toUpperCase()) {
    case "EXTREME_FEAR":
      return 0.8;
    case "FEAR":
      return 0.7;
    case "GREED":
      return 0.6;
    case "EXTREME_GREED":
      return 0.75;
    default:
      return 0.55;
  }
}

// ── Scenario dispersion score ──────────────────────────────────────────

/**
 * Compatibility export.
 *
 * This is NOT Bayesian confidence. It is a simple score based on the
 * dispersion of scenario prices relative to their mean.
 */
export function scenarioDispersionConfidence(
  scenarioPrices: number[]
): number {
  if (!Array.isArray(scenarioPrices)) return 0.5;

  const valid = scenarioPrices.filter(
    (price) => Number.isFinite(price) && price > 0
  );

  if (valid.length < 2) return 0.5;

  const average = mean(valid);
  if (!Number.isFinite(average) || average <= 0) return 0.5;

  const variance = stdev(valid) ** 2;

  return clamp01(1 - variance / (average * average));
}

/**
 * Legacy name retained so existing imports do not break.
 * Do not interpret this as a Bayesian posterior probability.
 */
export function bayesianConfidence(
  scenarioPrices: number[]
): number {
  return scenarioDispersionConfidence(scenarioPrices);
}

// ── Regime uncertainty ─────────────────────────────────────────────────

/**
 * Normalized Shannon entropy.
 * 0 = one dominant regime; 1 = maximum uncertainty.
 */
export function regimeUncertainty(probs: number[]): number {
  if (!Array.isArray(probs) || probs.length <= 1) return 0;

  const normalized = normalizedProbabilities(probs);

  if (normalized.length <= 1) return 0;

  const positive = normalized.filter((p) => p > 0);
  if (positive.length <= 1) return 0;

  const entropy = -positive.reduce(
    (sum, p) => sum + p * Math.log(p),
    0
  );

  return clamp01(entropy / Math.log(normalized.length));
}

// ── A-star: regime-adjusted composite ───────────────────────────────────

export function computeAStar(args: {
  psychology: number;
  information: number;
  execution: number;
  final_signal: number;
  behavioral?: number;
  leadership?: number;
  macro?: number;
  regimeProbs?: number[];
}): number {
  const psychology = clamp(
    finiteOr(args.psychology, 0),
    -1,
    1
  );
  const information = clamp(
    finiteOr(args.information, 0),
    -1,
    1
  );
  const execution = clamp(
    finiteOr(args.execution, 0),
    -1,
    1
  );
  const finalSignal = clamp(
    finiteOr(args.final_signal, 0),
    -1,
    1
  );

  const behavioral = clamp(
    finiteOr(args.behavioral, 0),
    -1,
    1
  );
  const leadership = clamp(
    finiteOr(args.leadership, 0),
    -1,
    1
  );
  const macro = clamp(
    finiteOr(args.macro, 0),
    -1,
    1
  );

  const composite =
    0.22 * psychology +
    0.20 * information +
    0.18 * execution +
    0.14 * finalSignal +
    0.10 * behavioral +
    0.08 * leadership +
    0.08 * macro;

  const probabilities = normalizedProbabilities(
    args.regimeProbs ?? []
  );

  const regimePeak =
    probabilities.length > 0
      ? Math.max(...probabilities)
      : 0.6;

  return clamp(composite * regimePeak, -1, 1);
}

// ── Omega-star: recursive composite ────────────────────────────────────

export function computeOmegaStar(args: {
  omegaPrime: number;
  aStar: number;
  causal: number;
  confidence: number;
  uncertainty: number;
}): number {
  const omegaPrime = clamp(
    finiteOr(args.omegaPrime, 0),
    -1,
    1
  );

  const aStar = clamp(
    finiteOr(args.aStar, 0),
    -1,
    1
  );

  const causal = clamp(
    finiteOr(args.causal, 0),
    -1,
    1
  );

  const confidence = clamp01(
    finiteOr(args.confidence, 0.5)
  );

  const uncertainty = clamp01(
    finiteOr(args.uncertainty, 0.5)
  );

  return tanh(
    omegaPrime +
    aStar +
    causal +
    confidence -
    uncertainty
  );
}

// ── Unified heuristic score ────────────────────────────────────────────

/**
 * A deterministic composite score.
 *
 * This formula is not a validated trading strategy and does not establish
 * that a positive or negative result predicts a profitable outcome.
 */
export function tradeScore(args: {
  pUp: number;
  expectedReturn: number;
  bayesianConf: number;
  dataQuality: number;
  csa: number;
  risk: number;
}): number {
  const pUp = clamp01(finiteOr(args.pUp, 0.5));
  const expectedReturn = finiteOr(args.expectedReturn, 0);
  const dispersionScore = clamp01(
    finiteOr(args.bayesianConf, 0.5)
  );
  const dataQuality = clamp01(
    finiteOr(args.dataQuality, 0.5)
  );
  const agreement = clamp01(finiteOr(args.csa, 0.5));
  const risk = clamp01(finiteOr(args.risk, 0.5));

  return (
    pUp *
    expectedReturn *
    dispersionScore *
    dataQuality *
    agreement *
    (1 - risk)
  );
}

// ── Realized risk proxy ────────────────────────────────────────────────

export function realizedRisk(closes: number[]): number {
  if (!Array.isArray(closes) || closes.length < 3) return 0.5;

  const returns = logReturns(closes).filter(Number.isFinite);
  if (returns.length < 2) return 0.5;

  const annualizedVolatility =
    stdev(returns) * Math.sqrt(252);

  return clamp01(annualizedVolatility / 0.8);
}

// ── Full Meta-State computation ────────────────────────────────────────

export function computeMetaState(
  closes: number[],
  oracle: {
    psychology: number;
    information: number;
    execution: number;
    final_signal: number;
    next_price_drift: number;
  },
  opts?: {
    behavioral?: number;
    leadership?: number;
    macro?: number;
    regimeProbs?: number[];
    csaSignals?: number[];
    docs?: Parameters<typeof docDataQuality>[0][];
    causal?: number;
  }
) {
  if (
    !Array.isArray(closes) ||
    closes.length < 60 ||
    closes.some(
      (price) =>
        !Number.isFinite(price) ||
        price <= 0
    )
  ) {
    throw new Error(
      "Meta-State requires at least 60 positive finite closing prices"
    );
  }

  const oracleValues = [
    oracle?.psychology,
    oracle?.information,
    oracle?.execution,
    oracle?.final_signal,
    oracle?.next_price_drift,
  ];

  if (
    !oracle ||
    oracleValues.some(
      (value) =>
        typeof value !== "number" ||
        !Number.isFinite(value)
    )
  ) {
    throw new Error(
      "Meta-State requires finite Oracle input values"
    );
  }

  // Preserve the original chronological close series.
  const last = closes[closes.length - 1];

  // Historical mean return is the horizon drift estimator.
  // Oracle drift is not treated as a calibrated expected return.
  const drift = boundedHorizonDrift(closes, 60);

  const recentReturns = logReturns(closes).slice(-90);
  const dailyVariance = stdev(recentReturns) ** 2;
  const horizonVariance = dailyVariance * 60;

  const scenario = lognormalSummary(
    last,
    drift,
    horizonVariance
  );

  const dispersionScore =
    scenario.dispersionConfidence;

  const pUp = clamp01(scenario.pUp);
  const expectedReturn = finiteOr(
    scenario.expectedReturn,
    0
  );

  const risk = realizedRisk(closes);

  const csa =
    opts?.csaSignals && opts.csaSignals.length > 0
      ? crossSourceAgreement(opts.csaSignals)
      : 0.5;

  const validDocs = (opts?.docs ?? []).filter(
    (doc) => doc != null && typeof doc === "object"
  );

  const dq =
    validDocs.length > 0
      ? mean(validDocs.map(docDataQuality))
      : 0.5;

  // BC remains as a compatibility field.
  // It now explicitly represents dispersion × agreement.
  const bcAdjusted = clamp01(
    dispersionScore * csa
  );

  const regimeProbabilities =
    opts?.regimeProbs ?? [0.4, 0.3, 0.2, 0.1];

  const ru = regimeUncertainty(regimeProbabilities);

  const aStar = computeAStar({
    psychology: oracle.psychology,
    information: oracle.information,
    execution: oracle.execution,
    final_signal: oracle.final_signal,
    behavioral: opts?.behavioral,
    leadership: opts?.leadership,
    macro: opts?.macro,
    regimeProbs: regimeProbabilities,
  });

  const omegaPrime = tanh(
    oracle.final_signal +
    oracle.psychology * 0.3
  );

  const omegaStar = computeOmegaStar({
    omegaPrime,
    aStar,
    causal: opts?.causal ?? 0,
    confidence: bcAdjusted,
    uncertainty: ru,
  });

  const score = tradeScore({
    pUp,
    expectedReturn,
    bayesianConf: bcAdjusted,
    dataQuality: dq,
    csa,
    risk,
  }) * omegaStar;

  /**
   * Oracle's drift field is a score-to-drift heuristic from Oracle100.
   * Normalize it into a bounded directional input rather than treating
   * it as a calibrated percentage return.
   */
  const oracleDirectionalInput = tanh(
    clamp(oracle.next_price_drift / 0.03, -3, 3)
  );

  const directionalEdge = clamp(
    (
      (pUp - 0.5) * 2 +
      tanh(expectedReturn * 6) +
      oracle.final_signal +
      oracleDirectionalInput +
      omegaStar
    ) / 5,
    -1,
    1
  );

  // Retained for compatibility with the existing engine output.
  // These labels are heuristic classifications, not validated actions.
  const action: "BUY" | "SHORT" | "HOLD" =
    score > 0.0002 && directionalEdge > 0.12
      ? "BUY"
      : score < -0.0002 && directionalEdge < -0.12
        ? "SHORT"
        : "HOLD";

  return {
    A_star: round(aStar, 3),
    Omega_star: round(omegaStar, 3),

    // Compatibility field: dispersion score × agreement,
    // not a Bayesian posterior.
    BC: round(bcAdjusted, 3),

    // Explicitly named equivalent for clearer future UI labels.
    DispersionScore: round(dispersionScore, 3),

    DQ: round(dq, 3),
    CSA: round(csa, 3),
    RU: round(ru, 3),
    P_up: round(pUp, 3),
    E_R_60d: round(expectedReturn, 4),
    Risk: round(risk, 3),
    TradeScore: round(score, 4),
    DirectionalEdge: round(directionalEdge, 3),
    Action: action,

    // Transparency fields.
    ForecastCalibrated: false,
    PersistentLearningEnabled: false,
    ScoreType: "HEURISTIC",
    ConfidenceType: "DISPERSION_PROXY",
  };
}

export { extractCloses };
