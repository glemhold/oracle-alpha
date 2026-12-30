
import { supabaseAdmin } from "@/integrations/supabase/client.server";
import { getHistory } from "@/lib/yahoo";

type Forecast = {
  id: string;
  symbol: string;
  target_at: string;
  spot_price: string | number;
  expected_return: string | number | null;
  probability_up: string | number | null;
  lower_price: string | number | null;
  upper_price: string | number | null;
};

type HistoricalOutcome = {
  forecast_id: string;
  realized_price: string | number;
  realized_return: string | number;
};

function finite(value: unknown): number | null {
  if (value === null || value === undefined || value === "") {
    return null;
  }

  const n = Number(value);
  return Number.isFinite(n) ? n : null;
}

function average(values: number[]): number | null {
  return values.length
    ? values.reduce((a, b) => a + b, 0) / values.length
    : null;
}

async function calculateHistoricalMetrics(db: any) {
  const outcomes: HistoricalOutcome[] = [];
  const pageSize = 1000;
  let offset = 0;

  // Read all recorded outcomes using pagination.
  while (true) {
    const { data, error } = await db
      .from("oracle_forecast_outcomes")
      .select("forecast_id,realized_price,realized_return")
      .order("evaluated_at", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) {
      throw new Error(
        `Historical outcome retrieval failed: ${error.message}`,
      );
    }

    if (!data?.length) break;

    outcomes.push(...(data as HistoricalOutcome[]));

    offset += pageSize;

    if (data.length < pageSize) break;
  }

  const brierScores: number[] = [];
  const returnErrors: number[] = [];
  const intervalCoverage: number[] = [];

  // Retrieve original forecasts in manageable batches.
  const chunkSize = 500;

  for (let i = 0; i < outcomes.length; i += chunkSize) {
    const chunk = outcomes.slice(i, i + chunkSize);
    const ids = chunk.map((outcome) => outcome.forecast_id);

    const { data: forecasts, error } = await db
      .from("oracle_forecasts")
      .select(
        "id,expected_return,probability_up,lower_price,upper_price",
      )
      .in("id", ids);

    if (error) {
      throw new Error(
        `Historical forecast retrieval failed: ${error.message}`,
      );
    }

    const forecastMap = new Map(
      (forecasts ?? []).map((forecast: any) => [
        forecast.id,
        forecast,
      ]),
    );

    for (const outcome of chunk) {
      const forecast = forecastMap.get(outcome.forecast_id);

      if (!forecast) continue;

      const realizedPrice = finite(outcome.realized_price);
      const realizedReturn = finite(outcome.realized_return);

      if (
        realizedPrice === null ||
        realizedPrice <= 0 ||
        realizedReturn === null
      ) {
        continue;
      }

      // Historical Brier score.
      const probability = finite(forecast.probability_up);

      if (
        probability !== null &&
        probability >= 0 &&
        probability <= 1
      ) {
        const actual = realizedReturn > 0 ? 1 : 0;

        brierScores.push(
          (probability - actual) ** 2,
        );
      }

      // Historical expected-return MAE.
      const expected = finite(forecast.expected_return);

      if (expected !== null) {
        returnErrors.push(
          Math.abs(expected - realizedReturn),
        );
      }

      // Historical forecast interval coverage.
      const lower = finite(forecast.lower_price);
      const upper = finite(forecast.upper_price);

      if (
        lower !== null &&
        upper !== null &&
        lower <= upper
      ) {
        intervalCoverage.push(
          realizedPrice >= lower && realizedPrice <= upper
            ? 1
            : 0,
        );
      }
    }
  }

  return {
    totalEvaluatedForecasts: outcomes.length,

    brierScore: average(brierScores),
    brierSampleSize: brierScores.length,

    expectedReturnMae: average(returnErrors),
    expectedReturnSampleSize: returnErrors.length,

    intervalCoverage: average(intervalCoverage),
    intervalCoverageSampleSize: intervalCoverage.length,
  };
}

export async function evaluateMaturedOracleForecasts(
  options: { limit?: number; now?: Date } = {},
) {
  const now = options.now ?? new Date();
  const limit = Math.max(1, Math.min(250, options.limit ?? 100));

  if (!Number.isFinite(now.getTime())) {
    throw new Error("Invalid evaluation date.");
  }

  const db = supabaseAdmin as any;

  const pending: Forecast[] = [];
  const pageSize = 250;
  let offset = 0;

  // Find matured forecasts that have not already been evaluated.
  while (pending.length < limit && offset < 5000) {
    const { data, error } = await db
      .from("oracle_forecasts")
      .select(
        "id,symbol,target_at,spot_price,expected_return,probability_up,lower_price,upper_price",
      )
      .lte("target_at", now.toISOString())
      .order("target_at", { ascending: true })
      .range(offset, offset + pageSize - 1);

    if (error) throw new Error(error.message);
    if (!data?.length) break;

    const ids = data.map((f: Forecast) => f.id);

    const { data: existing, error: outcomeError } = await db
      .from("oracle_forecast_outcomes")
      .select("forecast_id")
      .in("forecast_id", ids);

    if (outcomeError) throw new Error(outcomeError.message);

    const completed = new Set(
      (existing ?? []).map(
        (o: { forecast_id: string }) => o.forecast_id,
      ),
    );

    for (const forecast of data as Forecast[]) {
      if (!completed.has(forecast.id)) {
        pending.push(forecast);
      }
    }

    offset += pageSize;

    if (data.length < pageSize) break;
  }

  let evaluated = 0;
  let skipped = 0;
  let failed = 0;

  for (const forecast of pending.slice(0, limit)) {
    try {
      const targetMs = new Date(forecast.target_at).getTime();
      const spot = finite(forecast.spot_price);

      if (!Number.isFinite(targetMs) || spot === null || spot <= 0) {
        failed++;
        continue;
      }

      const bars = await getHistory(
        forecast.symbol,
        "1y",
        "1d",
      );

      const targetBar = bars
        .filter(
          (bar) =>
            Number.isFinite(bar.t) &&
            bar.t * 1000 >= targetMs &&
            finite(bar.c) !== null &&
            (bar.c as number) > 0,
        )
        .sort((a, b) => a.t - b.t)[0];

      if (!targetBar) {
        skipped++;
        continue;
      }

      const realizedPrice = finite(targetBar.c)!;
      const realizedReturn = realizedPrice / spot - 1;

      const { error } = await db
        .from("oracle_forecast_outcomes")
        .insert({
          forecast_id: forecast.id,
          evaluated_at: now.toISOString(),
          realized_price: realizedPrice,
          realized_return: realizedReturn,
          outcome_source:
            "getHistory daily bars: Yahoo/StockAnalysis fallback",
          metadata: {
            target_timestamp: forecast.target_at,
            actual_bar_timestamp:
              new Date(targetBar.t * 1000).toISOString(),
            evaluation_method:
              "first_available_daily_close_at_or_after_target",
            target_overshoot_seconds: Math.max(
              0,
              Math.round(targetBar.t - targetMs / 1000),
            ),
          },
        });

      if (error) {
        if (error.code === "23505") {
          skipped++;
          continue;
        }

        throw error;
      }

      evaluated++;
    } catch (error) {
      failed++;

      console.error(
        `[Oracle outcomes] ${forecast.symbol}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  // Calculate metrics across the complete historical outcome database.
  const historical = await calculateHistoricalMetrics(db);

  return {
    evaluated,
    skipped,
    failed,

    historical,
  };
}
