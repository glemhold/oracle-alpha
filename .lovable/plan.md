# Oracle Alpha independent quantitative engine

## Objective
Transform the existing application incrementally into a deterministic quantitative intelligence platform. Supported terminal requests must require no external generative AI, while preserving the current interface and financial features. Computational independence does not guarantee live-data availability or unlimited hosting capacity.

## Initial repository audit
Confirmed from the current source:
- The app uses React, TypeScript, TanStack Start, and a Worker deployment. There is no connected backend or account system listed in the project setup.
- `src/routes/api/chat.ts` mixes intent recognition, deterministic analysis, website actions, model prompts, and a multi-model drafting/adjudication pipeline. General requests can still reach `generateText` through `src/lib/ai-gateway.ts`.
- Reusable calculations already exist in Oracle100, UVETA, Meta-State, indicators, behavioral analysis, and pure arithmetic/lognormal helpers.
- Oracle100 implements H1–H25, I26–I50, E51–E75, and S76–S100 inline. Its memory arrays initialize to zero per call; optional inputs include assumed defaults. There is no separate formula registry in the inspected module.
- The E75 aggregation uses 24 input terms with weights of 1/25. Formula review must determine the intended normalization before changing it. S85 and S100 are price-valued rather than bounded scores.
- Meta-State still exports a dispersion helper named `bayesianConfidence`, although its calculation is not Bayesian updating. UVETA accepts prior state but the terminal currently runs a single synthesis step without supplying durable prior state.
- Market data already prioritizes Nasdaq for eligible US stocks/funds with CNBC, Yahoo, and StockAnalysis fallbacks; history uses Yahoo with a daily-bar fallback. The cache is bounded and process-local, but expiry deletes entries before a later historical stale-cache fallback can reuse them. The Quote type does not carry an exchange observation timestamp or delay flag.
- Separate market routes and dashboard sections exist for Pulse, Movers, News, Global, Alerts, Watch, Private Equity, ticker details, and simulations. Existing terminal website actions use `ui_action` / `ui_actions` and `anomaly:ui-action` events.
- Watchlists and chat threads currently use browser storage. Preserve these existing features; this transformation does not automatically migrate user portfolios.
- Eight regression tests exist under `tests/analysis-math.test.ts`. An individual formula audit, complete system validation, and baseline workflow tests remain to be performed.

This is an initial architecture audit, not a claim that every source file or formula has been validated. Finish the detailed audit and baseline checks before altering formula behavior.

## Access decision
The System dashboard is restricted to the owner's explicitly authorized administrator account. Keep the rest of the application accessible as it is today; do not change whole-site publishing visibility. Use sign-in and server-enforced authorization for dashboard data and controls. Never grant administrator access automatically to the first person who signs up. Owner account identification must be confirmed before granting access.

The user-profile choice is awaiting your answer. With no extra profile data, use the sign-in account and a separate administrator permission record. With profiles, store names, avatars, and preferences in an owner-protected profile; keep administrator permissions separate. Hold authentication implementation until this choice is answered.

## Phase 1 — Complete the audit and establish baselines
1. Map every application-level AI import and invocation, mathematical module, market-data consumer, and terminal action.
2. Run existing regression tests and record baseline terminal and dashboard workflows.
3. Inventory all 100 formulas, their dependencies, defaults, output units, ranges, and suspected defects. Preserve behavior until a mathematical correction has a documented reason and failing test.
4. Maintain a concise phase checklist and write the audit findings as project documentation.
Acceptance: architecture inventory and baseline results recorded; failures explicitly identified, not called passing.

## Phase 2 — Independent computation core
1. Add `src/lib/oracle-engine/` with typed query parsing/routing, validation, computation orchestration, and deterministic explanation boundaries; reuse existing modules instead of duplicating them.
2. Support ANALYZE, DEEP ANALYSIS, COMPARE, RISK, VOLATILITY, MARKET REGIME/PULSE, FEAR GREED, MONTE CARLO, TOP FINDS, NEXT BIG, GLOBAL MARKET, formula/indicator explanations, arithmetic, and existing website actions.
3. Resolve aliases and explicit symbols conservatively. Unknown conversation must produce a clear supported-command response, not a bogus ticker or unrelated market answer.
4. Return structured evidence, assumptions, missing-data warnings, and compatible terminal action objects.
Acceptance: parser and orchestration tests demonstrate supported commands and safe unsupported/invalid-input handling.

## Phase 3 — Formula registry and Oracle100 audit
1. Separate pure Oracle100 computation from data retrieval while retaining the existing public wrapper and response compatibility.
2. Register every formula individually with ID, definition, units, inputs, dependencies, range, missing-data policy, classification, version, enabled status, and test status.
3. Document all 100 formulas individually. Test each against independent expected calculations, boundary cases, missing inputs, and extreme values.
4. Correct proven normalization, numerical, dependency, or missing-data defects. Flag correlated or repeated signals; do not claim scientific validation from software tests.
5. Propagate disabled dependencies explicitly; do not silently substitute zero for unavailable evidence.
Acceptance: all 100 registry entries have documentation and individual tests; enabled/disabled behavior and output compatibility pass.

## Phase 4 — Statistics, probabilities, and synthesis
1. Reuse existing indicators and add tested descriptive statistics, covariance, aligned correlation, rolling windows, regression, and sensitivity methods where needed.
2. Add explicit probability utilities, Bayesian updating with stated priors/likelihoods, confidence intervals, seeded Monte Carlo, and bootstrap resampling. Expose only methods with defined inputs and passing tests.
3. Align simulation drift conventions and horizon units across terminal and simulation drawer; distinguish observed history from the current spot anchor.
4. Integrate Oracle100, behavioral analysis, Meta-State, and UVETA through one evidence packet. Correct misleading confidence labels and exclude missing observations from synthesized evidence.
5. Keep UVETA reproducible and request-scoped initially; label this honestly. Do not invent prior prediction errors or claim adaptive learning from reset state.
6. Define reproducible historical model evaluation/calibration using time-ordered holdout data with no look-ahead. Display unavailable performance metrics until actually evaluated.
Acceptance: known-value statistical tests, probability normalization, seeded reproducibility, and historical-evaluation tests pass.

## Phase 5 — Replace required model execution
1. Make `/api/chat` a thin adapter to the independent engine; remove the ensemble and adjudication from execution.
2. Remove unused AI prompts/imports and unused model packages after checking every consumer. No silent model fallback. Optional AI experimentation is not needed for this release.
3. Preserve terminal actions including bulk watchlist changes, ticker opening, simulations, tab navigation, and existing tracking controls.
4. Update terminal wording to accurately describe supported deterministic intelligence, without redesigning it or claiming universal language understanding.
Acceptance: full terminal tests pass with gateway calls blocked and no AI key; no generative-model request is made.

## Phase 6 — Data reliability
1. Centralize quote/history ingestion behind typed provider adapters while keeping existing caller APIs compatible.
2. Add bounded request deduplication, configurable TTLs, source and observation/retrieval timestamps, delay flags, validated data, and stale warnings.
3. Add timeouts and bounded retry/backoff for temporary provider failures/rate limits; avoid multiplying requests across modules.
4. Retain bounded last-good historical observations separately from fresh expiry. Stale history may support clearly labeled analysis; never present stale values as live quotes.
5. Prevent price fields from different providers being silently combined under one attribution. Use the same session-aware price selection across chat, cards, alerts, and scenarios.
6. Check provider documentation/terms before asserting real-time availability or expanding access. No new paid data service without approval.
Acceptance: mocked provider failures, concurrent deduplication, expiration, stale-history fallback, session handling, and invalid-data tests pass.

## Phase 7 — System transparency dashboard
1. Add a dedicated System view matching the existing terminal design; preserve all existing navigation and sections.
2. Show registered/active/disabled counts, formula definitions and versions, test status, modules, data-source outcomes, last successful retrieval, cache diagnostics, execution time, and missing-data warnings.
3. Separate numerical test status from empirical model validation. Never fabricate performance metrics or historical execution records.
4. Enable Lovable Cloud for the owner-only dashboard, then implement sign-in and server-enforced administrator checks before exposing private diagnostics or controls. Provision only the confirmed owner; deny other signed-in accounts. Include sign-out and account recovery. Apply the confirmed profile choice and keep administrator permissions separate from editable profiles.
5. Runtime formula changes are administrative only; public viewers cannot change settings. Durable administrator configuration, if required, belongs in Lovable Cloud, not browser storage.
Acceptance: dashboard workflow tests and chosen access-policy tests pass; no secrets or private portfolio contents are returned.

## Phase 8 — Acceptance checks
1. Run all retained/new regression tests and resolve the latest platform typecheck errors.
2. Exercise terminal analysis, arithmetic, comparison, definitions, unsupported input, watchlist actions, and simulations in the running app with AI requests blocked.
3. Verify existing Pulse, Movers, News, Global, Alerts, Watch, and Private Equity remain usable; verify graceful missing-data behavior.
4. Review the transparency dashboard and formula statuses against actual test results.
5. Update documentation/checklist and commit verified changes. Mark no unimplemented or failing phase complete.

## Technical constraints and scope
- Keep pure browser-safe mathematics separate from provider/network orchestration; tests remain under `tests/` outside the application TypeScript graph.
- Preserve current routes and terminal response fields during the transition.
- Do not introduce timers, scheduled ingestion, or background jobs for this release; diagnostics and refresh remain request-driven.
- Process-local caches and diagnostics are bounded, best-effort, and reset with Worker lifecycle; they are not durable records.
- Durable UVETA learning state is deliberately not introduced in this release. An observation-backed, timestamped and versioned persistent design can be added separately if required.
- General-purpose conversation and guaranteed forecast accuracy are not acceptance criteria. Supported deterministic commands, mathematical correctness, evidence provenance, and honest uncertainty are.
