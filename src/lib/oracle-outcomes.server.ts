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

  // Paginate so previously evaluated forecasts cannot permanently
  // occupy the first page and starve newer forecasts.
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
      (existing ?? []).map((o: { forecast_id: string }) => o.forecast_id),
    );

    for (const forecast of data as Forecast[]) {
      if (!completed.has(forecast.id)) {
        pending.push(forecast);
      }
    }

    offset += pageSize;
    if (data.length < pageSize) break;
  }

  const brier: number[] = [];
  const returnErrors: number[] = [];
  const coverage: number[] = [];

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

      // Keep forecast pending if the provider hasn't published
      // the required daily bar yet.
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

      // Brier score: probability forecast versus actual direction.
      const probability = finite(forecast.probability_up);

      if (
        probability !== null &&
        probability >= 0 &&
        probability <= 1
      ) {
        const actual = realizedReturn > 0 ? 1 : 0;
        brier.push((probability - actual) ** 2);
      }

      // Expected-return absolute error.
      const expected = finite(forecast.expected_return);

      if (expected !== null) {
        returnErrors.push(
          Math.abs(expected - realizedReturn),
        );
      }

      // Actual coverage of the forecast interval.
      const lower = finite(forecast.lower_price);
      const upper = finite(forecast.upper_price);

      if (
        lower !== null &&
        upper !== null &&
        lower <= upper
      ) {
        coverage.push(
          realizedPrice >= lower && realizedPrice <= upper
            ? 1
            : 0,
        );
      }
    } catch (error) {
      failed++;

      console.error(
        `[Oracle outcomes] ${forecast.symbol}:`,
        error instanceof Error ? error.message : error,
      );
    }
  }

  return {
    evaluated,
    skipped,
    failed,
    brierScore: average(brier),
    expectedReturnMae: average(returnErrors),
    intervalCoverage: average(coverage),
  };
}
