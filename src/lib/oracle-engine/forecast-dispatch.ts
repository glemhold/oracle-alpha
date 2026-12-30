

import {
  currentPrice,
  getHistory,
  getQuotes,
} from "@/lib/yahoo";

import { extractCloses } from "@/lib/indicators";
import { interpretResearchQuestion } from "./research-intent";
import { forecastPriceRange } from "./forecasting-engine";

function money(value: number): string {
  return value.toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function percent(value: number): string {
  return `${value >= 0 ? "+" : ""}${value.toFixed(2)}%`;
}

export async function runForecastDispatch(
  question: string,
): Promise<string> {
  const request = interpretResearchQuestion(question);

  if (!request.symbols.length) {
    return [
      "## ORACLE PRICE FORECAST",
      "I need a stock ticker to calculate a forecast.",
      "Example: Forecast AAPL over the next 5 trading days.",
      "Oracle uses historical market data and mathematical estimates.",
    ].join("\n\n");
  }

  const quotes = await getQuotes(request.symbols);
  const quoteMap = new Map(
    quotes.map(quote => [quote.symbol.toUpperCase(), quote]),
  );

  const results: string[] = [];

  for (const symbol of request.symbols) {
    const quote = quoteMap.get(symbol.toUpperCase());

    if (!quote) {
      results.push(
        `### ${symbol}\nCurrent market quote unavailable. No forecast generated.`,
      );
      continue;
    }

    const spot = currentPrice(quote);

    if (!spot || !Number.isFinite(spot)) {
      results.push(
        `### ${symbol}\nA valid current market price is unavailable.`,
      );
      continue;
    }

    try {
      const history = await getHistory(symbol, "6mo", "1d");
      const closes = extractCloses(history);

      const forecast = forecastPriceRange(
        spot,
        closes,
        request.horizon,
      );

      results.push([
        `### ${symbol}`,
        `Current available price: ${money(forecast.currentPrice)}`,
        `Expected-price estimate: ${money(forecast.expectedPrice)}`,
        `Median-price estimate: ${money(forecast.medianPrice)}`,
        "",
        `**68% model scenario range:** ${money(forecast.range68.low)} – ${money(forecast.range68.high)}`,
        `**90% model scenario range:** ${money(forecast.range90.low)} – ${money(forecast.range90.high)}`,
        "",
        `Expected modeled return: ${percent(forecast.expectedReturnPct)}`,
        `Model-implied upward estimate: ${forecast.estimatedUpProbability.toFixed(1)}%`,
        `Model-implied downward estimate: ${forecast.estimatedDownProbability.toFixed(1)}%`,
        `Daily historical volatility: ${forecast.volatilityDailyPct.toFixed(2)}%`,
        `Historical observations: ${forecast.observations}`,
        `Target date: ${forecast.targetDate}`,
        `Model: ${forecast.model}`,
      ].join("\n"));
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Forecast calculation unavailable.";

      results.push(`### ${symbol}\n${message}`);
    }
  }

  return [
    "## ORACLE — QUANTITATIVE PRICE FORECAST",
    `Question: ${request.originalQuestion}`,
    `Forecast horizon: ${request.horizon}`,
    "",
    ...results,
    "",
    "### IMPORTANT MODEL LIMITATIONS",
    "- These are mathematical estimates, not guaranteed future prices.",
    "- Directional percentages are model-implied estimates, not empirically calibrated probabilities.",
    "- Historical daily data cannot provide precise intraday forecasting.",
    "- Unexpected news, market events, liquidity changes, and volatility shifts can invalidate estimates.",
    "- The model does not provide buy or sell instructions.",
  ].join("\n\n");
}
