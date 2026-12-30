import { createServerFn } from "@tanstack/react-start";
import { requireSupabaseAuth } from "@/integrations/supabase/auth-middleware";
import { z } from "zod";

export const getOracleSystem = createServerFn({ method: "GET" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (error || data !== true) {
      return { authorized: false as const };
    }

    const { FORMULAS } = await import("./oracle-engine/formula-registry");
    const { marketDataStatus } = await import("./yahoo");

    const {
      data: settings,
      error: settingsError,
    } = await context.supabase
      .from("formula_settings")
      .select("formula_id,enabled,version,updated_at")
      .order("formula_id");

    if (settingsError) {
      throw new Error("Formula settings unavailable");
    }

    return {
      authorized: true as const,

      formulas: FORMULAS.map((f) => ({
        ...f,
        enabled:
          settings?.find((s) => s.formula_id === f.id)?.enabled ?? true,
        configuredVersion:
          settings?.find((s) => s.formula_id === f.id)?.version ??
          f.version,
      })),

      market: marketDataStatus(),

      modules: [
        "Oracle100",
        "UVETA",
        "Meta-State",
        "Indicators",
        "Statistics",
        "Seeded Monte Carlo",
        "Behavioral",
        "Market Data",
        "Deterministic Explanations",
      ],

      performance:
        "Not calibrated. No verified forecast accuracy is claimed.",

      state:
        "Request-scoped UVETA; process-local cache resets with server lifecycle.",
    };
  });

export const setOracleFormula = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .inputValidator(
    z.object({
      id: z.number().int().min(1).max(100),
      enabled: z.boolean(),
    }),
  )
  .handler(async ({ context, data }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (error || admin !== true) {
      throw new Error("Administrator access required");
    }

    const { error: writeError } = await context.supabase
      .from("formula_settings")
      .upsert({
        formula_id: data.id,
        enabled: data.enabled,
        version: "2.0.0",
        updated_at: new Date().toISOString(),
      });

    if (writeError) {
      throw new Error("Formula settings could not be saved");
    }

    return { saved: true };
  });

export const runOracleEvaluation = createServerFn({ method: "POST" })
  .middleware([requireSupabaseAuth])
  .handler(async ({ context }) => {
    const { data: admin, error } = await context.supabase.rpc("has_role", {
      _user_id: context.userId,
      _role: "admin",
    });

    if (error || admin !== true) {
      throw new Error("Administrator access required");
    }

    const { evaluateMaturedOracleForecasts } = await import(
      "./oracle-outcomes.server"
    );

    const result = await evaluateMaturedOracleForecasts({
      limit: 100,
    });

    return {
      success: true,
      evaluated: result.evaluated,
      skipped: result.skipped,
      failed: result.failed,
      historical: result.historical,
      completedAt: new Date().toISOString(),
    };
  });
