
import { supabaseAdmin } from "@/integrations/supabase/client.server";

export type OracleForecastRecord = {
  symbol: string;
  forecastedAt?: Date;
  targetAt: Date;
  spotPrice: number;
  expectedReturn: number | null;
  probabilityUp: number | null;
  lowerPrice: number | null;
  upperPrice: number | null;
  dataSource: string;
  formulaVersion: string;
  forecastType?: string;
  metadata?: Record<string, unknown>;
};

export type OracleForecastSaveResult = {
  saved: boolean;
  id: string | null;
  error: string | null;
};

function isFiniteNumber(value: unknown): value is number {
  return typeof value === "number" && Number.isFinite(value);
}

function validOptionalNumber(value: number | null): boolean {
  return value === null || isFiniteNumber(value);
}

/**
 * Saves an immutable snapshot of a forecast.
 *
 * This function is server-only. It uses the Supabase service-role
 * client and must never be imported into browser/client components.
 *
 * Database failures are returned to the caller instead of breaking
 * the live analytical response.
 */
export async function saveOracleForecast(
  input: OracleForecastRecord,
): Promise<OracleForecastSaveResult> {
  const symbol = input.symbol.trim().toUpperCase();
  const forecastedAt = input.forecastedAt ?? new Date();

  if (!/^[A-Z0-9.^=_-]{1,20}$/.test(symbol)) {
    return { saved: false, id: null, error: "Invalid symbol." };
  }

  if (
    !(input.targetAt instanceof Date) ||
    !Number.isFinite(input.targetAt.getTime()) ||
    !Number.isFinite(forecastedAt.getTime()) ||
    input.targetAt <= forecastedAt
  ) {
    return { saved: false, id: null, error: "Invalid forecast dates." };
  }

  if (!isFiniteNumber(input.spotPrice) || input.spotPrice <= 0) {
    return { saved: false, id: null, error: "Invalid spot price." };
  }

  if (
    !validOptionalNumber(input.expectedReturn) ||
    !validOptionalNumber(input.probabilityUp) ||
    !validOptionalNumber(input.lowerPrice) ||
    !validOptionalNumber(input.upperPrice)
  ) {
    return { saved: false, id: null, error: "Non-finite forecast value." };
  }

  if (
    input.probabilityUp !== null &&
    (input.probabilityUp < 0 || input.probabilityUp > 1)
  ) {
    return { saved: false, id: null, error: "Probability must be between 0 and 1." };
  }

  if (
    input.lowerPrice !== null &&
    input.upperPrice !== null &&
    input.lowerPrice > input.upperPrice
  ) {
    return { saved: false, id: null, error: "Invalid forecast interval." };
  }

  if (!input.dataSource.trim() || !input.formulaVersion.trim()) {
    return { saved: false, id: null, error: "Missing forecast provenance." };
  }

  try {
    const payload = {
      symbol,
      forecasted_at: forecastedAt.toISOString(),
      target_at: input.targetAt.toISOString(),
      spot_price: input.spotPrice,
      expected_return: input.expectedReturn,
      probability_up: input.probabilityUp,
      lower_price: input.lowerPrice,
      upper_price: input.upperPrice,
      data_source: input.dataSource.trim().slice(0, 100),
      formula_version: input.formulaVersion.trim().slice(0, 100),
      forecast_type: input.forecastType ?? "uncalibrated",
      metadata: input.metadata ?? {},
    };

    // The generated Supabase Database type has not yet been updated
    // with these new migration tables, so this query is narrowly cast.
    const db = supabaseAdmin as any;

    const { data, error } = await db
      .from("oracle_forecasts")
      .insert(payload)
      .select("id")
      .single();

    if (error) {
      console.error("[Oracle memory] Forecast save failed:", error.message);
      return {
        saved: false,
        id: null,
        error: error.message,
      };
    }

    return {
      saved: true,
      id: typeof data?.id === "string" ? data.id : null,
      error: null,
    };
  } catch (error) {
    const message =
      error instanceof Error ? error.message : "Unknown database error.";

    console.error("[Oracle memory] Forecast save failed:", message);

    return {
      saved: false,
      id: null,
      error: message,
    };
  }
}
