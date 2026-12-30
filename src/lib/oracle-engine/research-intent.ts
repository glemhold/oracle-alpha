
import {
  parseForecastHorizon,
  type ForecastHorizon,
} from "./temporal-intelligence";

export type ResearchIntent =
  | "turnaround_scan"
  | "upside_scan"
  | "downside_scan"
  | "sell_risk_scan"
  | "price_forecast"
  | "time_forecast"
  | "comparison"
  | "general_research";

export interface ResearchRequest {
  intent: ResearchIntent;
  horizon: ForecastHorizon;
  requestedLimit: number;
  symbols: string[];
  asksForProbability: boolean;
  asksForCurrentPrice: boolean;
  asksForExpectedPrice: boolean;
  asksForTiming: boolean;
  asksForReasons: boolean;
  asksForRisk: boolean;
  originalQuestion: string;
}

const SYMBOL_ALIASES: Record<string, string> = {
  APPLE: "AAPL",
  NVIDIA: "NVDA",
  TESLA: "TSLA",
  AMAZON: "AMZN",
  MICROSOFT: "MSFT",
  GOOGLE: "GOOGL",
  ALPHABET: "GOOGL",
  META: "META",
  FACEBOOK: "META",
  AMD: "AMD",
  INTEL: "INTC",
  PALANTIR: "PLTR",
  ORACLE: "ORCL",
  NETFLIX: "NFLX",
  COINBASE: "COIN",
  ROBINHOOD: "HOOD",
  SOFI: "SOFI",
  BROADCOM: "AVGO",
  TSMC: "TSM",
  QUALCOMM: "QCOM",
};

const KNOWN_SYMBOLS = new Set([
  "AAPL", "NVDA", "TSLA", "AMZN", "MSFT", "GOOGL", "GOOG",
  "META", "AMD", "INTC", "PLTR", "ORCL", "NFLX", "COIN",
  "HOOD", "SOFI", "AVGO", "TSM", "QCOM", "SPY", "QQQ",
  "DIA", "IWM", "JPM", "BAC", "GS", "XOM", "CVX", "WMT",
  "COST", "DIS", "NKE", "BA", "RIVN", "LCID", "UBER",
  "SHOP", "PYPL", "CRM", "ADBE", "SMCI", "ARM",
]);

const STOP_WORDS = new Set([
  "I", "A", "AN", "THE", "AND", "OR", "FOR", "TO", "OF",
  "IN", "ON", "AT", "BY", "IS", "IT", "BE", "AS", "IF",
  "MY", "ME", "WE", "YOU", "US", "OUR", "THEM", "THEIR",
  "WHAT", "WHEN", "WHERE", "WHY", "HOW", "WHICH", "WHO",
  "STOCK", "STOCKS", "COMPANY", "COMPANIES", "MARKET",
  "PRICE", "PRICES", "CURRENT", "EXPECTED", "EXPECT",
  "POTENTIAL", "GREATEST", "BIGGEST", "BEST", "TOP",
  "TODAY", "TONIGHT", "TOMORROW", "YESTERDAY",
  "SELL", "BUY", "HOLD", "RISK", "RETURN", "RETURNS",
  "UPSIDE", "DOWNSIDE", "TURNAROUND", "RECOVERY",
  "REBOUND", "COMEBACK", "PREDICT", "FORECAST",
  "PROBABILITY", "PERCENTAGE", "PERCENT", "TIME",
  "DATE", "IMMEDIATE", "IMMEDIATELY", "SHOULD",
  "COULD", "WOULD", "WILL", "CAN", "DO", "DOES",
  "SHOW", "FIND", "GIVE", "TELL", "COMPARE", "ANALYZE",
  "ANALYSE", "EXPLAIN", "RANK", "RANKED", "LIST",
  "WITH", "WITHOUT", "THAN", "THAT", "THIS", "THOSE",
  "THESE", "FROM", "THROUGH", "UNTIL", "BEFORE", "AFTER",
  "CLOSE", "OPEN", "HOUR", "HOURS", "DAY", "DAYS",
  "WEEK", "WEEKS", "MONTH", "MONTHS", "TRADING",
  "SESSION", "SESSIONS", "MARKET", "CLOSE",
]);

function extractSymbols(question: string): string[] {
  const found = new Set<string>();

  for (const match of question.matchAll(/\$([A-Za-z][A-Za-z0-9.-]{0,9})/g)) {
    found.add(match[1].toUpperCase());
  }

  for (const [name, symbol] of Object.entries(SYMBOL_ALIASES)) {
    if (new RegExp(`\\b${name}\\b`, "i").test(question)) {
      found.add(symbol);
    }
  }

  const tokens = question.match(/\b[A-Z][A-Z0-9.-]{0,9}\b/g) ?? [];

  for (const token of tokens) {
    if (KNOWN_SYMBOLS.has(token) && !STOP_WORDS.has(token)) {
      found.add(token);
    }
  }

  return [...found].slice(0, 12);
}

function extractLimit(question: string): number {
  const match =
    question.match(/\btop\s+(\d{1,2})\b/i) ??
    question.match(/\b(\d{1,2})\s+(?:best|top|leading)\s+stocks?\b/i) ??
    question.match(/\b(?:find|show|rank)\s+(\d{1,2})\s+stocks?\b/i);

  if (!match) return 10;

  return Math.max(1, Math.min(25, Number(match[1])));
}

export function interpretResearchQuestion(
  question: string
): ResearchRequest {
  const q = question.trim();
  const lower = q.toLowerCase();

  const turnaround =
    /\b(turnaround|turn\s+around|comeback|come\s+back|rebound|recover|recovery|bounce\s+back|reversal)\b/i.test(q);

  const upside =
    /\b(upside|greatest\s+gains?|biggest\s+gains?|potential\s+gains?|strongest\s+performers?|rise|rising|go\s+up|increase|breakout)\b/i.test(q);

  const downside =
    /\b(downside|fall|drop|decline|crash|plunge|weakening|deteriorat|negative\s+return)\b/i.test(q);

  const sellRisk =
    /\b(sell|selling|exit|exiting|dump|liquidat|immediate\s+sale|sell\s+now|should\s+i\s+sell)\b/i.test(q);

  const forecast =
    /\b(forecast|predict|prediction|expected\s+price|projected\s+price|target\s+price|where\s+will|what\s+price)\b/i.test(q);

  const time =
    /\b(when|what\s+time|what\s+date|how\s+long|by\s+tonight|by\s+tomorrow|by\s+friday|by\s+monday|market\s+close|time\s+horizon|deadline)\b/i.test(q);

  const comparison =
    /\b(compare|versus|vs\.?|better\s+than|rank|ranking)\b/i.test(q);

  let intent: ResearchIntent = "general_research";

  if (sellRisk) intent = "sell_risk_scan";
  else if (downside) intent = "downside_scan";
  else if (turnaround) intent = "turnaround_scan";
  else if (upside) intent = "upside_scan";
  else if (forecast) intent = "price_forecast";
  else if (time) intent = "time_forecast";
  else if (comparison) intent = "comparison";

  const asksForProbability =
    /\b(probability|probabilities|percentage|percent|chance|odds|likelihood|confidence)\b/i.test(q);

  const asksForCurrentPrice =
    /\b(current|currently|right\s+now|live|latest|trading\s+at)\b/i.test(q);

  const asksForExpectedPrice =
    /\b(expected|expect|projected|target|forecast|price\s+in|worth\s+in)\b/i.test(q);

  const asksForTiming =
    /\b(when|tonight|today|tomorrow|friday|monday|close|hour|hours|days|weeks|date|time)\b/i.test(q);

  const asksForReasons =
    /\b(why|reason|because|explain|evidence|signals|factors)\b/i.test(q);

  const asksForRisk =
    /\b(risk|downside|loss|fall|drop|sell|exit|weakening)\b/i.test(q);

  return {
    intent,
    horizon: parseForecastHorizon(q),
    requestedLimit: extractLimit(q),
    symbols: extractSymbols(q),
    asksForProbability,
    asksForCurrentPrice,
    asksForExpectedPrice,
    asksForTiming,
    asksForReasons,
    asksForRisk,
    originalQuestion: q,
  };
}
