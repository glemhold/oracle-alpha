import { FORMULAS } from "./formula-registry";
const definitions: Record<string, string> = {
  rsi: "RSI uses Wilder-smoothed average gains and losses over 14 return intervals: 100 − 100/(1 + average gain/average loss). Range 0–100; a flat series is 50. Overbought/oversold thresholds are heuristics, not predictions.",
  macd: "MACD = EMA12 − EMA26; signal = EMA9 of MACD; histogram = MACD − signal. Units are the quote currency. It is a trend/momentum indicator, not a calibrated probability.",
  sharpe: "Sharpe = mean excess daily log return / sample standard deviation × √252. Annual risk-free assumption is 4.3% unless specified. Zero variance produces unavailable, not infinity.",
  sortino: "Sortino divides mean excess daily log return by downside deviation using all observed periods, then multiplies by √252. Zero downside deviation is unavailable.",
  calmar: "Calmar = annualized compound growth / absolute maximum drawdown. Annualization uses return intervals, not the number of prices.",
  atr: "ATR measures true range: max(high−low, |high−previous close|, |low−previous close|), then applies 14-period Wilder smoothing. Units are quote currency; missing OHLC observations are excluded.",
  bollinger: "Bollinger bands = 20-period mean ± 2 population standard deviations. %B = (last−lower)/(upper−lower); a flat series gives 0.5. Bands are descriptive, not guaranteed coverage.",
  volatility: "Historical annualized volatility = sample standard deviation of daily log returns × √252. It assumes comparable daily intervals; it is not future certainty.",
  uveta: "UVETA combines bounded trend, momentum, psychology, flow, risk, Oracle100, behavior and Meta-State perspectives using softmax attention. It reports synthesis, contradiction and coherence heuristics. The current engine is request-scoped: no durable learning or verified prior forecast error is claimed.",
  oracle100: "Oracle100 contains 100 custom H/I/E/S formulas: psychology, information, execution and reflexivity. Its scores are uncalibrated heuristics; optional social, news and microstructure inputs use disclosed defaults when not supplied. H memory initializes per request. S85/S100 are price-valued, not bounded scores. EXPLAIN UVETA describes the synthesis layer.",
};
export function explainDefinition(query: string): string {
  if (/show\s+formulas/i.test(query)) return `## FORMULA REGISTRY\n${FORMULAS.length} registered custom formulas; numerical regression testing is not scientific validation.\n\n` + FORMULAS.map(f => `**${f.key}** (${f.units}, v${f.version}): \`${f.definition}\``).join("\n\n");
  const key = Object.keys(definitions).find(k => query.toLowerCase().replace(/\s/g, "").includes(k));
  return key ? `## ${key.toUpperCase()}\n\n${definitions[key]}` : "That indicator explanation is not supported yet.";
}
