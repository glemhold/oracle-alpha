
-- Oracle Alpha: persistent forecast memory
-- Stores original forecasts separately from their later realized outcomes.
-- No user-identifying information is stored.

CREATE TABLE IF NOT EXISTS public.oracle_forecasts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  symbol text NOT NULL,
  forecasted_at timestamptz NOT NULL DEFAULT now(),
  target_at timestamptz NOT NULL,

  spot_price numeric(20, 8) NOT NULL,
  expected_return numeric(12, 8),
  probability_up numeric(8, 7),
  lower_price numeric(20, 8),
  upper_price numeric(20, 8),

  data_source text NOT NULL,
  formula_version text NOT NULL,
  forecast_type text NOT NULL DEFAULT 'uncalibrated',

  -- Preserve relevant calculation inputs and diagnostics.
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT oracle_forecasts_symbol_valid
    CHECK (symbol = upper(symbol) AND length(symbol) BETWEEN 1 AND 20),

  CONSTRAINT oracle_forecasts_target_valid
    CHECK (target_at > forecasted_at),

  CONSTRAINT oracle_forecasts_spot_valid
    CHECK (spot_price > 0),

  CONSTRAINT oracle_forecasts_probability_valid
    CHECK (
      probability_up IS NULL
      OR probability_up BETWEEN 0 AND 1
    ),

  CONSTRAINT oracle_forecasts_interval_valid
    CHECK (
      lower_price IS NULL
      OR upper_price IS NULL
      OR lower_price <= upper_price
    )
);

CREATE INDEX IF NOT EXISTS oracle_forecasts_symbol_target_idx
  ON public.oracle_forecasts (symbol, target_at DESC);

CREATE INDEX IF NOT EXISTS oracle_forecasts_version_date_idx
  ON public.oracle_forecasts (formula_version, forecasted_at DESC);


CREATE TABLE IF NOT EXISTS public.oracle_forecast_outcomes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),

  forecast_id uuid NOT NULL UNIQUE
    REFERENCES public.oracle_forecasts(id) ON DELETE RESTRICT,

  evaluated_at timestamptz NOT NULL DEFAULT now(),
  realized_price numeric(20, 8) NOT NULL,
  realized_return numeric(12, 8) NOT NULL,

  outcome_source text NOT NULL,
  metadata jsonb NOT NULL DEFAULT '{}'::jsonb,

  created_at timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT oracle_outcomes_price_valid
    CHECK (realized_price > 0)
);

CREATE INDEX IF NOT EXISTS oracle_outcomes_evaluated_idx
  ON public.oracle_forecast_outcomes (evaluated_at DESC);


-- Keep these tables inaccessible to ordinary browser clients.
ALTER TABLE public.oracle_forecasts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.oracle_forecast_outcomes ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON public.oracle_forecasts FROM anon, authenticated;
REVOKE ALL ON public.oracle_forecast_outcomes FROM anon, authenticated;

GRANT ALL ON public.oracle_forecasts TO service_role;
GRANT ALL ON public.oracle_forecast_outcomes TO service_role;

