
import {
  logReturns,
  mean,
  stdev,
} from "@/lib/indicators";

import type { ForecastHorizon } from "./temporal-intelligence";

import {
  getMarketClock,
  getForecastTargetDate,
  formatMarketDateTime,
} from "./temporal-intelligence";

export interface ForecastResult {
  currentPrice: number;
  expectedPrice: number;
  medianPrice: number;
  range68: {
    low: number;
    high: number;
  };
  range90: {
    low: number;
    high: number;
  };
  estimatedUpProbability: number;
  estimatedDownProbability: number;
  expectedReturnPct: number;
  volatilityDailyPct: number;
  horizonTradingDays: number;
  targetDate: string;
  model: string;
  observations: number;
  limitations: string[];
}

const MIN_OBSERVATIONS = 20;
const MAX_OBSERVATIONS = 60;
const DRIFT_SHRINKAGE = 0.25;

function clamp(value: number, min: number, max: number): number {
  return Math.max(min, Math.min(max, value));
}

function finitePositive(value: number): boolean {
  return Number.isFinite(value) && value > 0;
}

function normalCdf(value: number): number {
  const sign = value < 0 ? -1 : 1;
  const x = Math.abs(value) / Math.sqrt(2);

  const t = 1 / (1 + 0.3275911 * x);

  const erf =
    1 -
    (((((1.061405429 * t - 1.453152027) * t) +
      1.421413741) * t -
      0.284496736) * t +
      0.254829592) *
      t *
      Math.exp(-x * x);

  return 0.5 * (1 + sign * erf);
}

function getHorizonTradingDays(
  horizon: ForecastHorizon,
  now: Date,
): number {
  switch (horizon) {
    case "1h":
      return 1 / 6.5;

    case "close": {
      const clock = getMarketClock(now);

      if (clock.isRegularSession && clock.minutesUntilClose !== null) {
        return Math.max(clock.minutesUntilClose / 390, 1 / 390);
      }

      return 1;
    }

    case "1d":
      return 1;

    case "3d":
      return 3;

    case "5d":
      return 5;

    case "20d":
      return 20;

    case "60d":
      return 60;
  }
}

function cleanReturns(values: number[]): number[] {
  return values
    .filter(value => Number.isFinite(value))
    .map(value => clamp(value, -0.20, 0.20));
}

export function forecastPriceRange(
  currentPrice: number,
  historicalCloses: number[],
  horizon: ForecastHorizon,
  now = new Date(),
): ForecastResult {
  if (!finitePositive(currentPrice)) {
    throw new Error("A valid positive current price is required.");
  }

  const validCloses = historicalCloses.filter(finitePositive);

  if (validCloses.length < MIN_OBSERVATIONS + 1) {
    throw new Error(
      `At least ${MIN_OBSERVATIONS + 1} valid closing prices are required.`,
    );
  }

  const returns = cleanReturns(
    logReturns(validCloses).slice(-MAX_OBSERVATIONS),
  );

  if (returns.length < MIN_OBSERVATIONS) {
    throw new Error("Insufficient historical return observations.");
  }

  const dailyDrift = mean(returns);
  const dailyVolatility = stdev(returns);

  if (!Number.isFinite(dailyVolatility) || dailyVolatility <= 0) {
    throw new Error("Historical volatility could not be estimated.");
  }

  const horizonDays = getHorizonTradingDays(horizon, now);

  // Shrink historical drift toward zero to reduce noisy extrapolation.
  const adjustedDrift = dailyDrift * DRIFT_SHRINKAGE;

  const expectedLogReturn = adjustedDrift * horizonDays;
  const horizonVolatility =
    dailyVolatility * Math.sqrt(horizonDays);

  const expectedPrice =
    currentPrice *
    Math.exp(
      expectedLogReturn +
      0.5 * horizonVolatility ** 2,
    );

  const medianPrice =
    currentPrice * Math.exp(expectedLogReturn);

  const z68 = 1;
  const z90 = 1.6448536269514722;

  function calculateRange(z: number) {
    return {
      low: currentPrice * Math.exp(
        expectedLogReturn - z * horizonVolatility,
      ),
      high: currentPrice * Math.exp(
        expectedLogReturn + z * horizonVolatility,
      ),
    };
  }

  const range68 = calculateRange(z68);
  const range90 = calculateRange(z90);

  const standardizedReturn =
    dailyVolatility > 0
      ? expectedLogReturn / horizonVolatility
      : 0;

  const upProbability = clamp(
    normalCdf(standardizedReturn) * 100,
    0,
    100,
  );

  const targetDate = getForecastTargetDate(horizon, now);

  return {
    currentPrice,
    expectedPrice,
    medianPrice,
    range68,
    range90,
    estimatedUpProbability: upProbability,
    estimatedDownProbability: 100 - upProbability,
    expectedReturnPct:
      (expectedPrice / currentPrice - 1) * 100,
    volatilityDailyPct: dailyVolatility * 100,
    horizonTradingDays: horizonDays,
    targetDate: formatMarketDateTime(targetDate),
    model: "Historical log-return / lognormal scenario model",
    observations: returns.length,
    limitations: [
      "Model-implied estimates are not empirically calibrated probabilities.",
      "Historical returns and volatility may not represent future market conditions.",
      "The model does not account for future news, earnings surprises, or unexpected events.",
      "Price ranges are mathematical scenarios, not guaranteed boundaries.",
      "Intraday forecasts use daily historical data and therefore have limited intraday precision.",
      "The expected price is a mathematical estimate, not a guaranteed future price.",
    ],
  };
}
