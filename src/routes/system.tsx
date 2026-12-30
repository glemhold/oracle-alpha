import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import {
  getOracleSystem,
  setOracleFormula,
  runOracleEvaluation,
} from "@/lib/oracle-system.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/system")({
  component: System,
  head: () => ({
    meta: [
      { title: "Oracle Alpha — Private System" },
      { name: "description", content: "Private formula and computation inspection." },
      { property: "og:title", content: "Oracle Alpha — Private System" },
      { property: "og:description", content: "Administrator-only quantitative engine transparency." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
      { name: "robots", content: "noindex" },
    ],
  }),
});

function System() {
  const load = useServerFn(getOracleSystem);
  const update = useServerFn(setOracleFormula);
  const evaluate = useServerFn(runOracleEvaluation);

  const cache = useQueryClient();
  const navigate = useNavigate();

  const [filter, setFilter] = useState("");

  const { data, isPending, error } = useQuery({
    queryKey: ["oracle-system"],
    queryFn: () => load(),
    retry: false,
  });

  const mutation = useMutation({
    mutationFn: update,
    onSuccess: () =>
      cache.invalidateQueries({ queryKey: ["oracle-system"] }),
  });

  const evaluationMutation = useMutation({
    mutationFn: evaluate,
  });

  async function signOut() {
    await cache.cancelQueries();
    cache.clear();
    await supabase.auth.signOut();
    await navigate({ to: "/auth", replace: true });
  }

  if (isPending) {
    return (
      <main className="p-6 font-mono">
        Checking administrator access…
      </main>
    );
  }

  if (error || !data?.authorized) {
    return (
      <main className="p-6 font-mono space-y-4">
        <h1 className="text-primary text-xl">PRIVATE SYSTEM</h1>
        <p>
          Administrator sign-in required. Only the verified owner can
          inspect this dashboard.
        </p>
        <Link to="/auth" className="text-primary">
          Administrator sign-in
        </Link>
        <div>
          <Link to="/">← Oracle Terminal</Link>
        </div>
        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </main>
    );
  }

  const active = data.formulas.filter((f) => f.enabled).length;
  const result = evaluationMutation.data;

  return (
    <main className="p-4 md:p-8 max-w-7xl mx-auto font-mono space-y-6">
      <header className="flex flex-wrap justify-between gap-3">
        <div>
          <Link to="/" className="text-primary text-xs">
            ← Oracle Terminal
          </Link>
          <h1 className="text-xl text-primary tracking-widest mt-3">
            ORACLE SYSTEM
          </h1>
          <p className="text-xs text-muted-foreground">
            PRIVATE · INDEPENDENT COMPUTATIONAL INTELLIGENCE
          </p>
        </div>

        <Button variant="outline" onClick={signOut}>
          Sign out
        </Button>
      </header>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
        {[
          ["REGISTERED", data.formulas.length],
          ["ACTIVE", active],
          ["DISABLED", data.formulas.length - active],
          ["MODULES", data.modules.length],
        ].map(([k, v]) => (
          <div key={k} className="border border-border bg-card p-4">
            <p className="text-xs text-muted-foreground">{k}</p>
            <p className="text-2xl text-primary">{v}</p>
          </div>
        ))}
      </div>

      <section className="border border-border bg-card p-4 text-xs space-y-2">
        <h2 className="text-primary">DATA & COMPUTATION STATUS</h2>
        <p>{data.modules.join(" · ")}</p>
        <p>{data.state}</p>
        <p>{data.performance}</p>
        <p>
          Cache entries: {data.market.entries} · last successful retrieval:{" "}
          {data.market.lastUpdate ?? "No retrieval in this server instance"}
        </p>
        <p>
          Calculation execution time is returned with each terminal
          response; no historical timing is fabricated.
        </p>
        <p>
          Sources: Nasdaq, CNBC, Yahoo, StockAnalysis. Source outcomes are
          request-dependent; provider availability is not guaranteed.
        </p>
        <p>
          Missing external Oracle100 inputs are disclosed as neutral
          assumptions, not measured observations.
        </p>
      </section>

      <section className="border border-border bg-card p-4 space-y-4 text-xs">
        <div>
          <h2 className="text-primary text-sm tracking-widest">
            FORECAST EVALUATION
          </h2>
          <p className="text-muted-foreground mt-2">
            Evaluate matured forecasts against available historical market
            data. Each run processes up to 100 forecasts.
          </p>
        </div>

        <Button
          disabled={evaluationMutation.isPending}
          onClick={() => {
            evaluationMutation.mutate({});
          }}
        >
          {evaluationMutation.isPending
            ? "RUNNING EVALUATION..."
            : "RUN EVALUATION"}
        </Button>

        {evaluationMutation.isError && (
          <p role="alert" className="text-destructive">
            Evaluation failed. Check server logs and administrator
            authorization.
          </p>
        )}

        {result && (
          <div className="border border-border p-3 space-y-3">
            <h3 className="text-primary">LATEST EVALUATION RESULT</h3>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <p className="text-muted-foreground">EVALUATED</p>
                <p className="text-xl">{result.evaluated}</p>
              </div>
              <div>
                <p className="text-muted-foreground">SKIPPED</p>
                <p className="text-xl">{result.skipped}</p>
              </div>
              <div>
                <p className="text-muted-foreground">FAILED</p>
                <p className="text-xl">{result.failed}</p>
              </div>
            </div>

            <div className="border-t border-border pt-3 space-y-2">
              <h3 className="text-primary">HISTORICAL METRICS</h3>

              <p>
                Total recorded outcomes:{" "}
                {result.historical.totalEvaluatedForecasts}
              </p>

              <p>
                Brier score:{" "}
                {result.historical.brierScore === null
                  ? "Not available"
                  : result.historical.brierScore.toFixed(4)}
              </p>

              <p>
                Brier sample size:{" "}
                {result.historical.brierSampleSize}
              </p>

              <p>
                Expected-return MAE:{" "}
                {result.historical.expectedReturnMae === null
                  ? "Not available"
                  : result.historical.expectedReturnMae.toFixed(6)}
              </p>

              <p>
                Expected-return sample size:{" "}
                {result.historical.expectedReturnSampleSize}
              </p>

              <p>
                Interval coverage:{" "}
                {result.historical.intervalCoverage === null
                  ? "Not available"
                  : `${(
                      result.historical.intervalCoverage * 100
                    ).toFixed(2)}%`}
              </p>

              <p>
                Interval sample size:{" "}
                {result.historical.intervalCoverageSampleSize}
              </p>

              <p className="text-muted-foreground">
                Completed:{" "}
                {new Date(result.completedAt).toLocaleString()}
              </p>
            </div>
          </div>
        )}
      </section>

      <label className="block text-xs">
        Find a formula
        <input
          value={filter}
          onChange={(e) => setFilter(e.target.value)}
          className="mt-2 block w-full bg-background border border-border p-3"
          placeholder="H25, volatility, definition…"
        />
      </label>

      {mutation.error && (
        <p role="alert">Formula settings could not be saved.</p>
      )}

      <div className="space-y-3">
        {data.formulas
          .filter((f) =>
            `${f.key} ${f.definition}`
              .toLowerCase()
              .includes(filter.toLowerCase()),
          )
          .map((f) => (
            <article
              key={f.id}
              className="border border-border bg-card p-4 text-xs space-y-2"
            >
              <div className="flex justify-between gap-3">
                <h2 className="text-primary">
                  {f.key} · v{f.version}
                </h2>

                <Button
                  size="sm"
                  variant="outline"
                  disabled={mutation.isPending}
                  onClick={() =>
                    mutation.mutate({
                      data: {
                        id: f.id,
                        enabled: !f.enabled,
                      },
                    })
                  }
                >
                  {f.enabled ? "Disable" : "Enable"} {f.key}
                </Button>
              </div>

              <p className="break-words">{f.definition}</p>

              <p>
                Units: {f.units} · Range: {f.range} · Inputs:{" "}
                {f.inputs.join(", ") || "derived inputs"}
              </p>

              <p>
                Dependencies:{" "}
                {f.dependencies.join(", ") || "none"}
              </p>

              <p>Missing data: {f.missingData}</p>
              <p>
                {f.classification} · {f.validation}
              </p>
            </article>
          ))}
      </div>
    </main>
  );
}
