
// ORACLE 100-FORMULA BEHAVIORAL CORE
// Deterministic, request-scoped calculations using historical price data
// and explicitly supplied optional external inputs.
//
// IMPORTANT:
// - Missing external inputs are neutral, not fabricated observations.
// - No persistent learning or historical state is claimed.
// - The next-price drift conversion is heuristic, not a calibrated forecast.

import { extractCloses, logReturns, mean, stdev } from "./indicators";

const tanh = (x: number) => Math.tanh(x);
const sigm = (x: number) => 1 / (1 + Math.exp(-x));
const sgn = Math.sign;

export type OracleInputs = {
  symbol: string;
  newsVolume?: number;
  postsDelta?: number;
  llmSentiment?: number;
  algoVolumeFrac?: number;
  shortInterest?: number;
  optionsVolume?: number;
  orderBookDepth?: number;
  ratesLevelPct?: number;
  liquiditySpread?: number;
};

export type OracleOutput = {
  symbol: string;
  generated_at: string;
  state: {
    H: number[];
    I: number[];
    E: number[];
    S: number[];
  };
  master: {
    psychology: number;
    information: number;
    execution: number;
    final_signal: number;
    next_price_drift: number;
  };
  diagnostics: Record<string, number>;
};

const OPTIONAL_INPUTS = [
  "newsVolume",
  "postsDelta",
  "llmSentiment",
  "algoVolumeFrac",
  "shortInterest",
  "optionsVolume",
  "orderBookDepth",
  "ratesLevelPct",
  "liquiditySpread",
] as const;

export function computeOracle100FromBars(
  input: OracleInputs,
  bars: import("./indicators").Bar[],
  disabled: number[] = []
): OracleOutput {
  if (!input.symbol || !input.symbol.trim()) {
    throw new Error("A valid symbol is required");
  }

  if (!Array.isArray(bars)) {
    throw new Error("Historical bars must be an array");
  }

  if (
    bars.some(
      (bar) =>
        bar.c == null ||
        !Number.isFinite(bar.c) ||
        bar.c <= 0
    )
  ) {
    throw new Error("Positive finite consecutive closes required");
  }

  if (disabled.length > 0) {
    throw new Error(
      "Disabled formulas require dependency propagation; calculation is unavailable"
    );
  }

  for (const key of OPTIONAL_INPUTS) {
    const value = input[key];

    if (value !== undefined && !Number.isFinite(value)) {
      throw new Error(`Invalid Oracle input: ${key}`);
    }
  }

  const rangeChecks: Array<{
    key: (typeof OPTIONAL_INPUTS)[number];
    min: number;
    max?: number;
  }> = [
    { key: "newsVolume", min: 0 },
    { key: "llmSentiment", min: -1, max: 1 },
    { key: "algoVolumeFrac", min: 0, max: 1 },
    { key: "shortInterest", min: 0, max: 1 },
    { key: "optionsVolume", min: 0 },
    { key: "orderBookDepth", min: 0 },
    { key: "liquiditySpread", min: 0 },
  ];

  for (const check of rangeChecks) {
    const value = input[check.key];

    if (
      value !== undefined &&
      (value < check.min ||
        (check.max !== undefined && value > check.max))
    ) {
      throw new Error(`Oracle input outside valid range: ${check.key}`);
    }
  }

  const missingInputs = OPTIONAL_INPUTS.filter(
    (key) => input[key] === undefined
  );

  const suppliedInputs = OPTIONAL_INPUTS.length - missingInputs.length;

  const closes = extractCloses(bars);

  if (closes.length < 60) {
    throw new Error(`Insufficient history for ${input.symbol}`);
  }

  if (
    closes.some(
      (price) => !Number.isFinite(price) || price <= 0
    )
  ) {
    throw new Error("Invalid historical close data");
  }

  const gamma = 1.0;
  const lambda = 0.35;

  const lastClose = closes[closes.length - 1];
  const prevClose = closes[closes.length - 2];

  const R_t = Math.log(lastClose / prevClose);
  const rets = logReturns(closes.slice(-60));

  if (rets.length === 0 || rets.some((r) => !Number.isFinite(r))) {
    throw new Error("Invalid historical return series");
  }

  const sigma_t = stdev(rets) * Math.sqrt(252);
  const Pmax = Math.max(...closes);
  const Pmin = Math.min(...closes);
  const Pmean = mean(closes);
  const cumR = mean(rets) * rets.length;

  // Missing optional data is neutral.
  // These values are assumptions, not observed market data.
  const newsVol = input.newsVolume ?? 0;
  const postsDelta = input.postsDelta ?? 0;
  const llmSent = input.llmSentiment ?? 0;
  const algoFrac = input.algoVolumeFrac ?? 0.5;

  const shortInt = input.shortInterest ?? 0;
  const optVol = input.optionsVolume ?? 0;

  const hasDepth = input.orderBookDepth !== undefined;
  const depth = input.orderBookDepth ?? 0;

  const hasRates = input.ratesLevelPct !== undefined;
  const rates = input.ratesLevelPct ?? 4;

  const hasSpread = input.liquiditySpread !== undefined;
  const liqSpread = input.liquiditySpread ?? 0;

  // --------------------------------------------------
  // MODULE 1: HUMAN EMOTION / PSYCHOLOGY
  // --------------------------------------------------

  const H: number[] = new Array(26).fill(0);

  // No persistent memory is available in this function.
  // Therefore H[1] and H[2] use current observations directly.
  H[1] = tanh(gamma * Math.max(R_t, 0) * 50);
  H[2] = tanh(gamma * Math.max(-R_t, 0) * 50);

  H[3] = tanh(H[1] - H[2]);
  H[4] = sigm(gamma * H[2] * sigma_t);
  H[5] = tanh(R_t * 50 * (1 + H[4]));
  H[6] = sigm(gamma * cumR);
  H[7] = tanh(gamma * (1 - sigma_t));
  H[8] = sigm(gamma * sigma_t * Math.abs(H[3]));
  H[9] = tanh(H[8] * H[3]);
  H[10] = tanh(gamma * (sigma_t - 0.25));
  H[11] = tanh(H[1] * (1 - H[8]));
  H[12] = tanh(gamma * R_t * 50);
  H[13] = sigm(Math.abs(R_t * 50) - sigma_t);
  H[14] = tanh(
    rets.reduce((sum, r) => sum + sgn(r), 0) / rets.length
  );
  H[15] = tanh(H[14] * H[11]);
  H[16] = tanh((lastClose - Pmax) / Pmax);
  H[17] = tanh((lastClose - Pmin) / Pmin);
  H[18] = tanh(H[4] * H[17]);
  H[19] = tanh(H[5] - H[12]);
  H[20] = tanh(R_t * 50 * H[14]);
  H[21] = tanh(H[3] * H[8]);
  H[22] = sigm(H[2]);
  H[23] = sigm(H[1]);
  H[24] = tanh(
    H.slice(1, 24).reduce((sum, value) => sum + value, 0) / 23
  );

  const wH = [
    0.04, 0.04, 0.08, 0.05, 0.06, 0.04,
    0.03, 0.05, 0.04, 0.04, 0.05, 0.05,
    0.04, 0.04, 0.04, 0.05, 0.05, 0.04,
    0.04, 0.04, 0.05, 0.04, 0.04, 0.06,
  ];

  const hWeightTotal = wH.reduce((sum, weight) => sum + weight, 0);

  H[25] = tanh(
    H.slice(1, 25).reduce(
      (sum, value, index) => sum + value * wH[index],
      0
    ) / hWeightTotal
  );

  // --------------------------------------------------
  // MODULE 2: INFORMATION / NARRATIVE
  // --------------------------------------------------

  const I: number[] = new Array(51).fill(0);

  I[26] = tanh(newsVol / 20);
  I[27] = tanh(postsDelta / 20);
  I[28] = tanh(I[27] * (1 + H[21]));
  I[29] = sigm(I[28] * H[8]);
  I[30] = 1 - sigm(Math.abs(I[29]));
  I[31] = tanh(I[28] * I[30] * H[3]);
  I[32] = sigm(I[31]);
  I[33] = tanh(I[31] - I[32]);
  I[34] = sigm(I[27]);
  I[35] = tanh(llmSent);
  I[36] = sigm(algoFrac * 3 - 1.5);
  I[37] = (1 - I[36]) * I[33] + I[36] * I[35];
  I[38] = 1 + sigm(I[27] * H[13]);
  I[39] = tanh(I[37] * I[38] / 2);
  I[40] = tanh(I[39] * H[12]);
  I[41] = 1 - sigm(sigma_t);
  I[42] = tanh(I[40] * H[21]);
  I[43] = sigm(I[42]);
  I[44] = tanh(I[43]);
  I[45] = tanh(I[40] - I[44]);
  I[46] = sigm(I[33] * H[23]);
  I[47] = tanh(I[36] * I[31]);
  I[48] = tanh(I[29] * H[2]);
  I[49] = tanh(I[47] - I[48]);

  const wI = new Array(24).fill(1 / 24);

  I[50] = tanh(
    I.slice(26, 50).reduce(
      (sum, value, index) => sum + value * wI[index],
      0
    )
  );

  // --------------------------------------------------
  // MODULE 3: MARKET STRUCTURE / EXECUTION
  // --------------------------------------------------

  const E: number[] = new Array(76).fill(0);

  E[51] = tanh(H[25] * I[50]);
  E[52] = sigm(E[51]);
  E[53] = sigm(H[2] * E[52]);
  E[54] = tanh(E[53]);
  E[55] = sigm(sigma_t);

  // Missing liquidity data contributes neutral values.
  E[56] = hasSpread ? tanh(liqSpread) : 0;
  E[57] = hasSpread ? tanh(E[55] * E[56]) : 0;

  E[58] = tanh(H[7] * E[55]);
  E[59] = tanh(sigma_t);

  // Missing order-book depth is not treated as a measured value.
  E[60] = hasDepth ? 1 - tanh(depth) : 0;

  E[61] = sigm(E[57] + E[54]);
  E[62] = 1 + gamma * E[61];
  E[63] = tanh(E[54]);
  E[64] = tanh(E[57]);
  E[65] = tanh(E[58] - E[59]);
  E[66] = sigm(sigma_t * I[36]);

  // Missing interest-rate data contributes a neutral value.
  E[67] = hasRates ? tanh((rates - 4) / 2) : 0;
  E[68] = tanh(E[67]);

  E[69] = tanh(R_t * 50 * (1 - H[1]));
  E[70] = sigm((lastClose - Pmean) / Pmean);
  E[71] = tanh(shortInt * 5);
  E[72] = sigm((lastClose - Pmean) / (Pmean * 0.1));
  E[73] = tanh(optVol / 10);
  E[74] = tanh(E[61] * E[72]);

  const wE = new Array(24).fill(1 / 24);

  E[75] = tanh(
    E.slice(51, 75).reduce(
      (sum, value, index) => sum + value * wE[index],
      0
    )
  );

  // --------------------------------------------------
  // MODULE 4: REFLEXIVITY / PRICE FORMATION
  // --------------------------------------------------

  const S: number[] = new Array(101).fill(0);

  S[76] = tanh(H[25] - I[50]);
  S[77] = 1 + gamma * S[76] * E[75];
  S[78] = tanh(R_t * 50 * S[77]);
  S[79] = tanh(S[78]);
  S[80] = 0.5 + 0.5 * tanh(cumR);
  S[81] = tanh(2 - S[80]);
  S[82] = sigm(sigma_t * S[81]);
  S[83] = 4 * S[82] * (1 - S[82]) - 0.5;
  S[84] = sigm(Math.abs(S[79]));
  S[85] = (1 - S[84]) * Pmean + S[84] * lastClose;
  S[86] = tanh(S[84] * S[83]);
  S[87] = sigm(
    rets.reduce((sum, r) => sum + Math.abs(r), 0)
  );
  S[88] = tanh(H[25] * E[51]);
  S[89] = tanh(I[35] * E[57]);
  S[90] = tanh(S[88] + S[89]);
  S[91] = Math.exp(-gamma * E[62] / 10);
  S[92] = tanh(S[90] * S[91]);
  S[93] = tanh(S[92]);
  S[94] = Math.exp(gamma * S[83] / 5);
  S[95] = S[93] * S[94];
  S[96] = tanh((lastClose - S[85]) / S[85]);
  S[97] = tanh(S[95] - S[96]);
  S[98] = tanh(E[69] * S[80]);
  S[99] = tanh(S[97] - S[98]);

  // Compatibility conversion only.
  // This 3% scale is NOT learned, calibrated, or validated.
  const heuristicScale = 0.03;
  S[100] = lastClose * Math.exp(heuristicScale * S[99]);

  const allValues = [...H, ...I, ...E, ...S];

  if (allValues.some((value) => !Number.isFinite(value))) {
    throw new Error("Non-finite Oracle calculation");
  }

  return {
    symbol: input.symbol,
    generated_at: new Date().toISOString(),

    state: {
      H: H.slice(1, 26).map((value) => round(value, 3)),
      I: I.slice(26, 51).map((value) => round(value, 3)),
      E: E.slice(51, 76).map((value) => round(value, 3)),
      S: S.slice(76, 101).map((value) => round(value, 4)),
    },

    master: {
      psychology: round(H[25], 3),
      information: round(I[50], 3),
      execution: round(E[75], 3),
      final_signal: round(S[99], 3),
      next_price_drift: round(heuristicScale * S[99], 4),
    },

    diagnostics: {
      R_t: round(R_t, 4),
      ann_vol_pct: round(sigma_t * 100, 1),
      P: round(lastClose, 2),
      P_anchor: round(S[85], 2),
      P_next_est: round(S[100], 2),
      reflex_divergence: round(S[76], 3),
      avalanche_risk: round(S[87], 3),
      regime_shift: round(S[84], 3),

      external_inputs_supplied: suppliedInputs,
      external_inputs_missing: missingInputs.length,
      external_input_coverage_pct: round(
        (suppliedInputs / OPTIONAL_INPUTS.length) * 100,
        1
      ),

      h_weight_total: round(hWeightTotal, 4),
      i_weight_total: round(wI.reduce((sum, weight) => sum + weight, 0), 4),
      e_weight_total: round(wE.reduce((sum, weight) => sum + weight, 0), 4),

      persistent_memory_enabled: 0,
      forecast_calibrated: 0,
      heuristic_drift_scale: heuristicScale,
    },
  };
}

function round(value: number, decimals = 2): number {
  if (!Number.isFinite(value)) return 0;

  const factor = 10 ** decimals;
  return Math.round(value * factor) / factor;
}
