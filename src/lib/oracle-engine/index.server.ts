
export async function runOracleQuery(query: string) {
  const started = performance.now();

  if (query.length > 4000) {
    return {
      text: "Please keep the command under 4,000 characters.",
      ui_action: null,
      ui_actions: [],
      engine: "deterministic",
    };
  }

  try {
    const { interpretResearchQuestion } = await import(
      "./research-intent"
    );

    const research = interpretResearchQuestion(query);

    const researchIntents = new Set([
      "turnaround_scan",
      "upside_scan",
      "downside_scan",
      "sell_risk_scan",
    ]);

    if (researchIntents.has(research.intent)) {
      const { runResearchDispatch } = await import(
        "./research-dispatch"
      );

      const text = await runResearchDispatch(query);

      return {
        text,
        ui_action: null,
        ui_actions: [],
        engine: "deterministic-research",
        execution_ms: Math.round(performance.now() - started),
      };
    }

    const shouldRunForecast =
      research.intent === "price_forecast" ||
      (research.intent === "time_forecast" &&
        research.symbols.length > 0);

    if (shouldRunForecast) {
      const { runForecastDispatch } = await import(
        "./forecast-dispatch"
      );

      const text = await runForecastDispatch(query);

      return {
        text,
        ui_action: null,
        ui_actions: [],
        engine: "deterministic-forecast",
        execution_ms: Math.round(performance.now() - started),
      };
    }
  } catch (error) {
    console.error("[ORACLE RESEARCH DISPATCH]", error);
  }

  const basic = localBasicAnswer(query);
  const intent = detectIntent(query);
  const text = basic ?? (await deterministicAnswer(query, intent));
  const acts = basic ? [] : intentToUIAction(intent);

  return {
    text,
    ui_action: acts[0] ?? null,
    ui_actions: acts,
    engine: "deterministic",
    execution_ms: Math.round(performance.now() - started),
  };
}
