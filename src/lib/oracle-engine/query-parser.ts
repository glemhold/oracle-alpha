import { REGIONS, SECTORS } from "../universes";
const TAB_NAMES = ["ORACLE","PULSE","MOVERS","NEWS","GLOBAL","ALERTS","WATCH","PRIVATE"] as const;
type Tab = (typeof TAB_NAMES)[number];

const STOP = new Set([
  "THE","AND","FOR","WITH","FROM","INTO","WHAT","WHEN","WHERE","WHY","HOW",
  "BIG","TOP","HOT","NEW","NEXT","SHOW","TELL","GIVE","BAG","TAB","TABS",
  "ADD","PIN","RUN","ASK","RIGHT","NOW","AI","ETF","CEO","NYSE","NASDAQ",
  "USA","USD","EUR","GBP","JPY","CNY","API","UI","ATH","ATL","52W","52WK",
  "RSI","MACD","SMA","EMA","ATR","VIX","SPY","QQQ","DIA","IWM","DXY",
  "BUY","SELL","HOLD","LONG","SHORT","CALL","PUT","BULL","BEAR","DEEP",
  "FULL","BRIEF","REPORT","SYNTHESIS","MULTI","AGENT","BEHAVIORAL","ANALYSIS",
  "MARKET","STOCK","STOCKS","PRICE","TREND","VOLUME","NEWS","MACRO","SIM",
  "SIMULATE","SIMULATION","FEAR","GREED","REGIME","WATCH","PRIVATE","EQUITY",
  "EXPLAIN","LEADER","FINDS","MOVERS","REVIEW","DCA","ROI","PE","PEG","EPS",
  "LIVE","VERIFIED","CURRENT","STATUS","TICKER","EXCHANGE","YAHOO","FINANCE",
  "FEED","GROUND","TRUTH","CONTEXT","PACKET","END","CORE","OMEGA","THETA",
  "QUANT","TECH","MICROSTRUCTURE","BEHAVIOR","SCENARIOS","RISK","ASYMMETRY",
  "PRICELESS","PRICES","PENDING","INJECTION","ANALYZE","SIGNAL","TARGET",
  "MDD","ROC","ROC10","ROC30","ROC90","BOLLINGER","SHARPE","SORTINO","CALMAR",
  "LIVE VERIFIED","REGULAR","SESSION","LATEST","OFFICIAL","HISTORICAL","INDICATOR",
  "UNKNOWN","STABLE","FRAGILE","DIVERGING","CONVERGING","REFLEXIVE","MIXED",
]);

const VALID_SYMBOL = /^\$?\^?[A-Z0-9][A-Z0-9.\-=]{0,11}$/;

// Common company-name → ticker aliases. Prevents bogus "history AMAZON: 404"
// when users type the company name instead of the symbol.
const NAME_TO_TICKER: Record<string, string> = {
  AMAZON: "AMZN", APPLE: "AAPL", GOOGLE: "GOOGL", ALPHABET: "GOOGL",
  MICROSOFT: "MSFT", META: "META", FACEBOOK: "META", NVIDIA: "NVDA",
  TESLA: "TSLA", NETFLIX: "NFLX", DISNEY: "DIS", WALMART: "WMT",
  COSTCO: "COST", BOEING: "BA", INTEL: "INTC", AMD: "AMD",
  ORACLE: "ORCL", SALESFORCE: "CRM", ADOBE: "ADBE", PALANTIR: "PLTR",
  COINBASE: "COIN", ROBINHOOD: "HOOD", UBER: "UBER", LYFT: "LYFT",
  AIRBNB: "ABNB", SHOPIFY: "SHOP", SQUARE: "SQ", BLOCK: "SQ",
  PAYPAL: "PYPL", VISA: "V", MASTERCARD: "MA", JPMORGAN: "JPM",
  GOLDMAN: "GS", BERKSHIRE: "BRK-B", PFIZER: "PFE", MODERNA: "MRNA",
  EXXON: "XOM", CHEVRON: "CVX", FORD: "F", RIVIAN: "RIVN", LUCID: "LCID",
  STARBUCKS: "SBUX", MCDONALDS: "MCD", NIKE: "NKE", SOFI: "SOFI",
  NIKOLA: "NKLA", SONY: "SONY", TOYOTA: "TM", HONDA: "HMC",
  TENCENT: "TCEHY", ALIBABA: "BABA", TSMC: "TSM", BROADCOM: "AVGO",
  QUALCOMM: "QCOM", ARM: "ARM", SUPERMICRO: "SMCI", SUPERMICROCOMPUTER: "SMCI",
  BITCOIN: "BTC-USD", ETHEREUM: "ETH-USD", DOGECOIN: "DOGE-USD", SOLANA: "SOL-USD",
  GOLD: "GC=F", OIL: "CL=F", VIX: "^VIX",
};

const COMMON_TICKERS: Record<string, string> = {
  AAPL: "AAPL", MSFT: "MSFT", NVDA: "NVDA", AMZN: "AMZN", GOOGL: "GOOGL", GOOG: "GOOG",
  META: "META", TSLA: "TSLA", AMD: "AMD", INTC: "INTC", AVGO: "AVGO", QCOM: "QCOM",
  ARM: "ARM", SMCI: "SMCI", NFLX: "NFLX", DIS: "DIS", WMT: "WMT", COST: "COST",
  MCD: "MCD", NKE: "NKE", SBUX: "SBUX", JPM: "JPM", BAC: "BAC", GS: "GS",
  MS: "MS", V: "V", MA: "MA", PYPL: "PYPL", SQ: "SQ", COIN: "COIN", HOOD: "HOOD",
  PLTR: "PLTR", ORCL: "ORCL", CRM: "CRM", ADBE: "ADBE", NOW: "NOW", SHOP: "SHOP",
  UBER: "UBER", LYFT: "LYFT", ABNB: "ABNB", RIVN: "RIVN", LCID: "LCID", F: "F",
  GM: "GM", XOM: "XOM", CVX: "CVX", PFE: "PFE", MRNA: "MRNA", BA: "BA",
  SOFI: "SOFI", AI: "AI", SPY: "SPY", QQQ: "QQQ", DIA: "DIA", IWM: "IWM",
  BTC: "BTC-USD", ETH: "ETH-USD", DOGE: "DOGE-USD", SOL: "SOL-USD", VIX: "^VIX",
  DXY: "DX-Y.NYB", GOLD: "GC=F", OIL: "CL=F",
};

const AMBIGUOUS_LOWER_TICKERS = new Set([
  "AI", "F", "V", "MA", "ON", "NOW", "SHOP", "COST", "META", "ALL", "ARE", "CAN", "LIVE",
]);

const AMBIGUOUS_COMPANY_NAMES = new Set([
  "META", "ORACLE", "APPLE", "BLOCK", "SQUARE", "LIVE", "ARM", "NOW", "SHOP", "GOLD", "OIL",
]);

// Words that look like tickers but almost never are in casual chat.
const NAME_BLOCKLIST = new Set(Object.keys(NAME_TO_TICKER));

// Finance-context cue. If the message doesn't mention price / stock / ticker /
// chart / buy / sell / etc., we DO NOT scan random words as tickers — that
// was causing casual messages and non-English text to be parsed as symbols.
const FINANCE_CUE = /\b(stock|stocks|sticker|stickers|ticker|tickers|share|shares|equity|equities|price|prices|quote|quotes|chart|charts|trade|trades|trading|buy|sell|short|long|call|put|option|options|invest|investment|portfolio|earnings|dividend|valuation|market\s*cap|deep|analy[sz]e|analysis|forecast|predict|prediction|target|bull|bear|rally|dip|crash|hold|hodl|breakout|simulate|scenario|behavioral|oracle|reflex|rsi|macd|sma|ema|atr|vix|etf|fund|hedge|sector|index|indices|nasdaq|nyse|sp\s*500|s&p|dow|russell|precio|precios|acción|acciones|cotización|comprar|vender|mercado|bolsa|inversión|investir|ação|ações|preço|cours|action|actions|bourse|acheter|vendre|prix|aktie|aktien|kurs|börse|kaufen|verkaufen|prezzo|azioni|mercato|investire|株価|株式|价格|股票|股价|سهم|سعر|سوق)\b/i;

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

function extractSymbols(text: string): string[] {
  const out = new Set<string>();
  const hasFinanceCue = FINANCE_CUE.test(text) || /\$[A-Za-z]/.test(text);
  // If the whole message is shouted, ALL-CAPS carries no ticker signal.
  const letters = text.replace(/[^A-Za-z]/g, "");
  const shouted = letters.length > 0 && letters === letters.toUpperCase();
  // 1) Explicit $TICKER tokens — always honored.
  for (const m of text.matchAll(/\$([A-Za-z0-9^][A-Za-z0-9.\-=]{0,11})/g)) {
    const t = m[1].toUpperCase();
    if (!/[A-Z^]/.test(t)) continue; // dollar amounts are not tickers
    out.add(t);
  }
  // 2) Company-name aliases — case-insensitive whole-word match.
  for (const name of Object.keys(NAME_TO_TICKER)) {
    const re = new RegExp(`\\b${escapeRegex(name)}\\b`, "i");
    if (re.test(text) && (hasFinanceCue || !AMBIGUOUS_COMPANY_NAMES.has(name))) out.add(NAME_TO_TICKER[name]);
  }
  // 3) Bare tokens are ONLY read as tickers when the sentence is clearly about
  //    markets ($, finance cue) or the token is written in caps inside a normal
  //    sentence. Plain conversation never gets parsed into symbols.
  for (const raw of text.split(/[^A-Za-z0-9.\-$^=]+/)) {
    if (!raw) continue;
    const stripped = raw.replace(/^\$/, "");
    const t = stripped.toUpperCase();
    const sourceUpper = !shouted && stripped === stripped.toUpperCase() && /[A-Z]/.test(stripped);
    const explicit = raw.startsWith("$");
    const known = COMMON_TICKERS[t];
    if (known) {
      // Ambiguous English words (now, all, can, on, live…) only count as
      // tickers when written as one explicitly: "$NOW" or caps "NOW".
      const ambiguousWord = AMBIGUOUS_LOWER_TICKERS.has(t) && !explicit && !sourceUpper;
      if (!ambiguousWord && (explicit || hasFinanceCue || sourceUpper)) out.add(known);
      continue;
    }

    if (!hasFinanceCue || !sourceUpper) continue;
    if (stripped.length < 2 || stripped.length > 12) continue;
    if (!VALID_SYMBOL.test(t)) continue;
    if (STOP.has(t) || ["COMPARE", "MONTE", "CARLO", "VOLATILITY", "TO", "MY", "PLEASE", "ME"].includes(t)) continue;
    if (/^\d+$/.test(t)) continue;
    if (!/[A-Z]/.test(t)) continue;
    if (NAME_BLOCKLIST.has(t)) { out.add(NAME_TO_TICKER[t]); continue; }
    out.add(t);
  }
  return Array.from(out).slice(0, 6);
}


function extractKnownSymbols(text: string): string[] {
  const out = new Set<string>();
  for (const m of text.matchAll(/\$([A-Za-z0-9^][A-Za-z0-9.\-=]{0,11})/g)) {
    const t = m[1].toUpperCase();
    // "$1.2B", "$198.98" are dollar figures, not tickers.
    if (!/[A-Z^]/.test(t)) continue;
    out.add(t);
  }
  for (const name of Object.keys(NAME_TO_TICKER)) {
    if (new RegExp(`\\b${escapeRegex(name)}\\b`, "i").test(text) && !AMBIGUOUS_COMPANY_NAMES.has(name)) out.add(NAME_TO_TICKER[name]);
  }
  for (const raw of text.split(/[^A-Za-z0-9.\-$^=]+/)) {
    const dollar = raw.startsWith("$");
    const bare = raw.replace(/^\$/, "");
    const t = bare.toUpperCase();
    if (!COMMON_TICKERS[t]) continue;
    // "right now", "all", "can" etc. are English words, not tickers — only
    // accept ambiguous tokens when explicitly written as a ticker ($NOW / NOW).
    if (AMBIGUOUS_LOWER_TICKERS.has(t) && !dollar && bare !== t) continue;
    out.add(COMMON_TICKERS[t]);
  }

  return Array.from(out).slice(0, 8);
}


export type Intent =
  | { kind: "pulse" }
  | { kind: "fear_greed" }
  | { kind: "snapshot" }
  | { kind: "top_finds" }
  | { kind: "next_big" }
  | { kind: "news" }
  | { kind: "private_equity" }
  | { kind: "region_sector"; group: "region" | "sector"; key: string }
  | { kind: "search"; query: string }
  | { kind: "ticker"; symbols: string[]; deep: boolean }
  | { kind: "ui_add_bag"; symbol: string; symbols: string[] }
  | { kind: "ui_remove_bag"; symbol: string; symbols: string[] }
  | { kind: "ui_simulate"; symbol: string }
  | { kind: "ui_open"; symbol: string }
  | { kind: "ui_switch_tab"; tab: Tab }
  | { kind: "compare"; symbols: string[] }
  | { kind: "definition"; query: string }
  | { kind: "help" };

export function detectIntent(raw: string): Intent {
  const text = raw.trim();
  const lower = text.toLowerCase();
  if (/^(?:explain|define|what is|show formulas)/i.test(text) && /(?:oracle\s*100|uveta|rsi|macd|sharpe|sortino|calmar|atr|bollinger|volatility|formulas)/i.test(text)) return { kind: "definition", query: text };
  const command = /^(?:please\s+)?(?:deep\s+analysis|analy[sz]e|analysis|compare|risk|volatility|monte\s*carlo|simulate|add|remove|open|show)\b/i.test(text);
  const symbols = extractSymbols(text);
  if (command) {
    for (const token of text.split(/[^A-Za-z0-9.$^=\-]+/)) {
      const t = token.replace(/^\$/, "").toUpperCase();
      if (token && (token === t || COMMON_TICKERS[t]) && VALID_SYMBOL.test(t) && !STOP.has(t) && !["COMPARE", "MONTE", "CARLO", "VOLATILITY", "TO", "MY", "PLEASE", "ME"].includes(t) && /[A-Z]/.test(t) && !symbols.includes(t)) symbols.push(NAME_TO_TICKER[t] ?? t);
    }
  }
  const sym = symbols[0];

  if (/^compare\b/i.test(text) && symbols.length >= 2) return { kind: "compare", symbols: symbols.slice(0, 4) };
  if (/^monte\s*carlo\b/i.test(text) && sym) return { kind: "ui_simulate", symbol: sym };
  if (/^global\s+market\b/i.test(text)) return { kind: "snapshot" };
  // UI actions
  if (sym && /\b(add|pin|put|stick|throw|track|watch)\b[\s\S]*\b(bag|watch|watchlist|list)\b/.test(lower)) return { kind: "ui_add_bag", symbol: sym, symbols };
  if (sym && /\b(remove|unpin|drop|delete)\b[\s\S]*\b(bag|watch|watchlist)\b/.test(lower)) return { kind: "ui_remove_bag", symbol: sym, symbols };
  if (sym && /^(?:please\s+)?(?:simulate|run\s+(?:a\s+)?(?:simulation|monte\s*carlo)|open\s+(?:the\s+)?simulation)\b/.test(lower)) return { kind: "ui_simulate", symbol: sym };
  if (sym && /\b(open|show|drawer|details?)\b/.test(lower) && symbols.length === 1 && text.length < 40) return { kind: "ui_open", symbol: sym };

  // tab switch
  for (const tab of TAB_NAMES) {
    const re = new RegExp(`\\b(switch|go|open|show)\\b.*\\b${tab}\\b`, "i");
    if (re.test(text)) return { kind: "ui_switch_tab", tab };
  }

  // macro / regime
  if (/\b(pulse|macro|regime|big\s*picture|brief|overview|state\s+of\s+market)\b/.test(lower)) return { kind: "pulse" };
  if (/\b(fear|greed)\b/.test(lower) && !sym) return { kind: "fear_greed" };
  if (/\b(snapshot|indices|markets?\s+today|major\s+indices)\b/.test(lower) && !sym) return { kind: "snapshot" };

  // boards
  if (/\b(top\s*(10|finds|ideas|picks)|what'?s\s+hot|best\s+ideas|hidden\s+gems)\b/.test(lower)) return { kind: "top_finds" };
  if (/\b(next\s+big|movers|microcaps?|small\s*cap|breakouts?|anomal)/.test(lower)) return { kind: "next_big" };
  if (/\b(news|catalysts?|headlines?|geopolitics|earnings)\b/.test(lower)) return { kind: "news" };
  if (/\b(private\s+equity|bdc|alt\s+managers|private\s+credit)\b/.test(lower)) return { kind: "private_equity" };

  // region / sector
  for (const k of Object.keys(REGIONS)) if (new RegExp(`\\b${k}\\b`, "i").test(text)) return { kind: "region_sector", group: "region", key: k };
  for (const k of Object.keys(SECTORS)) if (new RegExp(`\\b${k.replace(/_/g, "\\s*")}\\b`, "i").test(text)) return { kind: "region_sector", group: "sector", key: k };

  // ticker(s)
  if (symbols.length > 0) {
    const deep = /\b(deep|full|behavioral|oracle\s*100|state\s*space|reflex)/.test(lower);
    return { kind: "ticker", symbols, deep };
  }

  // fuzzy name search
  if (/\b(find|search|look\s*up|who\s+is|what\s+is)\b/.test(lower)) {
    const q = text.replace(/.*?\b(find|search|look\s*up|who\s+is|what\s+is)\b/i, "").trim();
    if (q) return { kind: "search", query: q };
  }

  return { kind: "help" };
}

