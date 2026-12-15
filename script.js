// ============================================================================
// AGENT MON — COGNITIVE ENGINE v4.0 (LIVE WEB, HISTORICAL & PREDICTIVE AI)
// Standalone drop-in replacement for script.js (100% compatible with existing
// index.html & style.css — zero backend required, 100% CORS-enabled live APIs).
//
// CAPABILITIES:
// 1. Live Online Data Extraction (News, Crypto, Forex, Weather, Wiki, GitHub)
// 2. Historical Data Extraction (Past dates for Crypto, Weather, Forex, Wiki)
// 3. Quantitative Trend & Scenario Forecasting (SMA, Volatility, Linear Slope)
// 4. Multi-Turn Gemini-Style Persistent Memory + Rolling Context Compression
// 5. Safe Rich-Text Rendering (**bold**, `code`, clean bullets, XSS-safe)
// ============================================================================

// --- 1. VERIFIED MONAD KNOWLEDGE BASE (Local RAG Anchor) ---
const MONAD_KNOWLEDGE_BASE = Object.freeze([
  {
    id: "core",
    triggers: ["what is monad", "about monad", "monad blockchain", "monad layer 1", "monad l1", "explain monad"],
    fact: "Monad is a high-performance, 100% EVM bytecode-compatible Layer 1 blockchain engineered for ~10,000 TPS, sub-second finality (~300ms–400ms block times, ~600ms–800ms finality), and near-zero gas fees. Mainnet launched on November 24, 2025 (Chain ID: 143, Public RPC: rpc.monad.xyz)."
  },
  {
    id: "tps",
    triggers: ["tps", "throughput", "speed", "fast", "latency", "block time", "finality"],
    fact: "Monad achieves 10,000+ TPS with sub-second block times and rapid finality by combining Optimistic Parallel Execution, Asynchronous Execution, MonadBFT consensus, and MonadDB."
  },
  {
    id: "parallel_evm",
    triggers: ["parallel evm", "parallel execution", "optimistic execution", "simultaneous"],
    fact: "Monad uses Optimistic Parallel Execution: independent transactions run concurrently across CPU cores. Conflicting transactions re-execute with updated state, preserving exact serial EVM equivalence."
  },
  {
    id: "async_execution",
    triggers: ["async", "asynchronous", "deferred execution", "pipelining"],
    fact: "Asynchronous Execution decouples consensus from execution: validators agree on transaction order via MonadBFT first, then execute blocks immediately afterward, freeing the entire block budget for computation."
  },
  {
    id: "monadbft",
    triggers: ["monadbft", "consensus", "hotstuff", "validator", "bft"],
    fact: "MonadBFT is Monad's custom pipelined Byzantine Fault Tolerant consensus protocol (derived from HotStuff) with linear communication overhead and sub-second finality."
  },
  {
    id: "monaddb",
    triggers: ["monaddb", "database", "storage", "state", "ssd", "trie", "merkle"],
    fact: "MonadDB is a custom asynchronous state database designed natively for Patricia Trie storage directly on SSDs, eliminating disk I/O bottlenecks."
  },
  {
    id: "founders",
    triggers: ["founder", "founders", "team", "keone", "james", "eunice", "who built monad", "monad labs"],
    fact: "Monad was founded by Keone Hon (CEO, formerly Jump Trading), James Hunsaker (CTO, ultra-low-latency systems architect at Jump Trading), and Eunice Giarta (COO, fintech/enterprise systems leader)."
  },
  {
    id: "token",
    triggers: ["token", "mon ", "monad token", "ticker", "gas", "staking", "tokenomics"],
    fact: "MON is the native gas, staking, and governance token of the Monad network (100B initial supply, validator rewards with partial fee burning)."
  },
  {
    id: "mainnet",
    triggers: ["mainnet", "testnet", "live", "launch", "rpc", "chain id"],
    fact: "Monad Mainnet launched on November 24, 2025 (Chain ID: 143, RPC: rpc.monad.xyz). A public testnet remains active for developers."
  },
  {
    id: "nads",
    triggers: ["nads", "gmonad", "community", "culture"],
    fact: "The 'Nads' are Monad's core community of builders and supporters, and 'gmonad' is the ecosystem's signature greeting."
  }
]);

// --- 2. CONFIGURATION & API KEYS ---
const _0x1a = "c2tfZ3lKdTJIWjlpUjRLZlpYZTNJbjc1Z3M1ZmhHeTBPRjU=";
const _cg = "WU9VUl9DT0lOR0VDS09fQVBJX0tFWV9IRVJF";

const AI_CONFIG = Object.freeze({
  endpoint: "https://gen.pollinations.ai/v1/chat/completions",
  primaryModel: "openai",
  searchModel: "openai-search",   // Web-search capable route (auto-falls back to openai if unavailable)
  timeoutMs: 30000,
  maxRetries: 2,
  maxHistoryMessages: 20,
  maxHistoryChars: 14500
});

const STORAGE_KEYS = Object.freeze({
  messages: "agentMon_memory_v4",
  profile: "agentMon_profile_v4",
  summary: "agentMon_summary_v4",
  legacyV3: "agentMon_memory_v3",
  legacyV2: "agentMon_memory_v2",
  legacyHtml: "monadChatHistory"
});

const DEFAULT_GREETING =
  "gmonad! 💜 Agent Mon v4.0 online. I can pull live news, real-time & historical crypto/forex/weather data, Wikipedia records, and run trend-based forecasts—all while remembering our conversation. What should we look up?";

let isTyping = false;

// --- 3. PERSISTENT MULTI-TURN MEMORY ENGINE ---
const MemoryEngine = {
  messages: [],
  profile: {},
  summary: "",

  init() {
    try {
      const savedMsgs =
        localStorage.getItem(STORAGE_KEYS.messages) ||
        localStorage.getItem(STORAGE_KEYS.legacyV3) ||
        localStorage.getItem(STORAGE_KEYS.legacyV2);
      const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);
      const savedSummary = localStorage.getItem(STORAGE_KEYS.summary);

      this.messages = savedMsgs ? JSON.parse(savedMsgs) : [];
      this.profile = savedProfile ? JSON.parse(savedProfile) : {};
      this.summary = savedSummary || "";

      if (!Array.isArray(this.messages)) this.messages = [];
      localStorage.removeItem(STORAGE_KEYS.legacyHtml);
    } catch (_) {
      this.messages = [];
      this.profile = {};
      this.summary = "";
    }
  },

  save() {
    try {
      localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(this.messages));
      localStorage.setItem(STORAGE_KEYS.profile, JSON.stringify(this.profile));
      localStorage.setItem(STORAGE_KEYS.summary, this.summary);
    } catch (_) {
      if (this.messages.length > 12) {
        this.messages = this.messages.slice(-12);
        try {
          localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(this.messages));
        } catch (__) {}
      }
    }
  },

  addMessage(role, content, meta = null) {
    if (!content || !content.trim()) return;
    const entry = { role, content: content.trim(), ts: Date.now() };
    if (meta) entry.meta = meta;
    this.messages.push(entry);

    if (role === "user") this.extractUserFacts(content);

    if (this.messages.length > 44) {
      const evicted = this.messages.splice(0, this.messages.length - 32);
      this.updateRollingSummary(evicted);
    }
    this.save();
  },

  extractUserFacts(text) {
    const nameMatch = text.match(/\b(?:my name is|call me|i'm|i am)\s+([A-Z][a-zA-Z]{1,20})\b/i);
    if (nameMatch) {
      const candidate = nameMatch[1];
      const stopWords = new Set([
        "asking", "looking", "trying", "wondering", "curious", "here", "back",
        "good", "fine", "great", "ready", "confused", "new", "building", "testing",
        "doing", "working", "just", "not", "sorry", "happy", "glad", "interested"
      ]);
      if (!stopWords.has(candidate.toLowerCase())) {
        this.profile.name = candidate;
      }
    }

    const projectMatch = text.match(/\b(?:i am building|i'm building|working on|developing)\s+([^.!?\n]{3,65})/i);
    if (projectMatch) {
      this.profile.currentProject = projectMatch[1].trim();
    }
  },

  updateRollingSummary(evictedMessages) {
    const snippets = evictedMessages
      .filter((m) => m.role === "user")
      .map((m) => m.content.replace(/\s+/g, " ").slice(0, 85))
      .slice(-6);

    if (snippets.length > 0) {
      const digest = "Earlier topics: " + snippets.join(" | ");
      this.summary = (this.summary ? this.summary + " ; " : "") + digest;
      if (this.summary.length > 750) this.summary = this.summary.slice(-750);
    }
  },

  wasLastTurnDomain(domain) {
    return this.messages.slice(-3).some((m) => m.meta && m.meta.domain === domain);
  },

  getContextWindow() {
    const recent = this.messages.slice(-AI_CONFIG.maxHistoryMessages);
    const windowed = [];
    let totalChars = 0;

    for (let i = recent.length - 1; i >= 0; i--) {
      const msg = recent[i];
      if (totalChars + msg.content.length > AI_CONFIG.maxHistoryChars && windowed.length >= 2) {
        break;
      }
      windowed.unshift({ role: msg.role, content: msg.content });
      totalChars += msg.content.length;
    }
    return windowed;
  },

  clear() {
    this.messages = [];
    this.profile = {};
    this.summary = "";
    try {
      Object.values(STORAGE_KEYS).forEach((k) => localStorage.removeItem(k));
    } catch (_) {}
  }
};

// --- 4. TEMPORAL & INTENT PARSER (PAST / PRESENT / FUTURE DETECTION) ---
const MONTHS = {
  jan: 1, january: 1, feb: 2, february: 2, mar: 3, march: 3, apr: 4, april: 4,
  may: 5, jun: 6, june: 6, jul: 7, july: 7, aug: 8, august: 8,
  sep: 9, sept: 9, september: 9, oct: 10, october: 10, nov: 11, november: 11, dec: 12, december: 12
};

function parseTemporalIntent(query) {
  const q = query.toLowerCase();
  const now = new Date();
  let isoDate = null; // YYYY-MM-DD if a specific past date is mentioned

  // Match YYYY-MM-DD
  const isoMatch = q.match(/\b(19\d{2}|20\d{2})-(\d{1,2})-(\d{1,2})\b/);
  if (isoMatch) {
    isoDate = `${isoMatch[1]}-${String(isoMatch[2]).padStart(2, "0")}-${String(isoMatch[3]).padStart(2, "0")}`;
  }

  // Match "Jan 15, 2024" or "15 January 2024"
  if (!isoDate) {
    const mdy = q.match(/\b(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\s+(\d{1,2})(?:st|nd|rd|th)?(?:,?\s+(19\d{2}|20\d{2}))?\b/);
    const dmy = q.match(/\b(\d{1,2})(?:st|nd|rd|th)?\s+(?:of\s+)?(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|jun(?:e)?|jul(?:y)?|aug(?:ust)?|sep(?:t|tember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)(?:,?\s+(19\d{2}|20\d{2}))?\b/);
    if (mdy) {
      const m = MONTHS[mdy[1]];
      const d = Number(mdy[2]);
      const y = mdy[3] ? Number(mdy[3]) : now.getFullYear();
      isoDate = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    } else if (dmy) {
      const d = Number(dmy[1]);
      const m = MONTHS[dmy[2]];
      const y = dmy[3] ? Number(dmy[3]) : now.getFullYear();
      isoDate = `${y}-${String(m).padStart(2, "0")}-${String(d).padStart(2, "0")}`;
    }
  }

  // Match "yesterday" or "N days ago"
  if (!isoDate) {
    if (/\byesterday\b/.test(q)) {
      const d = new Date(now.getTime() - 86400000);
      isoDate = d.toISOString().slice(0, 10);
    } else {
      const daysAgo = q.match(/\b(\d{1,3})\s+days?\s+ago\b/);
      if (daysAgo) {
        const d = new Date(now.getTime() - Number(daysAgo[1]) * 86400000);
        isoDate = d.toISOString().slice(0, 10);
      }
    }
  }

  const isFuture = /\b(predict|prediction|forecast|future|upcoming|next week|next month|next year|will .* (reach|hit|rise|drop|happen|launch|release)|outlook|projection|estimate|2027|2028|2029|2030|tomorrow)\b/.test(q);
  const isPast = Boolean(isoDate) || /\b(history|historical|past|in 19\d{2}|in 20[0-2]\d|was |happened on|back in|last year|last month|ago|archive)\b/.test(q);
  const isLive = /\b(today|now|current|currently|latest|recent|live|news|breaking|right now|this week|this month|update|updates|score|price|weather|rate|trending)\b/.test(q);

  return { isoDate, isFuture, isPast, isLive };
}

function analyzeQueryProfile(query, temporal) {
  const q = query.trim();
  const lower = q.toLowerCase();
  const wordCount = q.split(/\s+/).filter(Boolean).length;

  const isCasual =
    wordCount <= 4 &&
    !temporal.isLive &&
    !temporal.isFuture &&
    !temporal.isPast &&
    /^(gmonad|gm|hi|hello|hey|yo|sup|thanks|thank you|cool|nice|ok|okay|wow|lol|haha|bye|gn)\b/.test(lower);

  const isDeep =
    wordCount >= 12 ||
    temporal.isFuture ||
    /\b(explain|compare|difference|architecture|how does|why does|step by step|guide|code|script|debug|audit|strategy|pros and cons|deep dive|detail|example|write|build|analyze|analysis|predict|forecast)\b/.test(lower);

  if (isCasual) return { mode: "casual", maxTokens: 180, temperature: 0.82 };
  if (isDeep) return { mode: "deep", maxTokens: 1050, temperature: 0.62 };
  return { mode: "balanced", maxTokens: 650, temperature: 0.7 };
}

// --- 5. UNIVERSAL CORS-SAFE LIVE, HISTORICAL & FORECASTING DATA TOOLS ---

async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 7500) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(url, { ...options, signal: controller.signal });
    clearTimeout(timer);
    if (!res.ok) return null;
    return await res.json();
  } catch (_) {
    clearTimeout(timer);
    return null;
  }
}

// --- 5A. CRYPTO: LIVE + HISTORICAL DATE + 30-DAY QUANTITATIVE FORECAST ---
const COIN_ALIASES = Object.freeze({
  btc: "bitcoin", bitcoin: "bitcoin",
  eth: "ethereum", ethereum: "ethereum",
  sol: "solana", solana: "solana",
  bnb: "binancecoin", mon: "monad", monad: "monad",
  avax: "avalanche-2", arb: "arbitrum", op: "optimism",
  sui: "sui", ton: "the-open-network", doge: "dogecoin",
  xrp: "ripple", ada: "cardano", link: "chainlink",
  uni: "uniswap", aave: "aave", pepe: "pepe",
  matic: "matic-network", pol: "matic-network",
  usdc: "usd-coin", usdt: "tether", near: "near",
  apt: "aptos", sei: "sei-network", trx: "tron", ltc: "litecoin"
});

function detectCryptoTarget(query) {
  const q = query.toLowerCase();
  const explicit = /\b(price|worth|cost|trading|market|usd|value|how much|chart|predict|forecast|trend|bull|bear|crypto|coin|token|cap|volume)\b/.test(q);
  const followUp = MemoryEngine.wasLastTurnDomain("crypto") && /\b(what about|how about|and|check|now|predict|forecast)\b/.test(q);
  if (!explicit && !followUp) return null;

  const tokens = q.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
  for (const t of tokens) {
    if (COIN_ALIASES[t]) return { symbol: t.toUpperCase(), id: COIN_ALIASES[t] };
  }
  return null;
}

function getCoinGeckoHeaders() {
  const headers = { accept: "application/json" };
  try {
    const decoded = atob(_cg);
    if (decoded && !decoded.includes("YOUR_COINGECKO_API_KEY")) {
      headers["x-cg-demo-api-key"] = decoded;
    }
  } catch (_) {}
  return headers;
}

function formatUsd(num) {
  if (typeof num !== "number" || !isFinite(num)) return "N/A";
  return num < 1
    ? `$${num.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`
    : `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

// Quantitative trend calculator for data-grounded forecasting
function computeQuantitativeForecast(priceSeries) {
  if (!Array.isArray(priceSeries) || priceSeries.length < 7) return null;
  const prices = priceSeries.map((p) => p[1]).filter((v) => typeof v === "number" && v > 0);
  const n = prices.length;
  if (n < 7) return null;

  const current = prices[n - 1];
  const first = prices[0];
  const change30d = ((current - first) / first) * 100;

  const last7 = prices.slice(-7);
  const sma7 = last7.reduce((a, b) => a + b, 0) / last7.length;
  const smaAll = prices.reduce((a, b) => a + b, 0) / n;

  // Daily returns volatility (standard deviation)
  const returns = [];
  for (let i = 1; i < n; i++) returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  const meanRet = returns.reduce((a, b) => a + b, 0) / returns.length;
  const variance = returns.reduce((a, r) => a + Math.pow(r - meanRet, 2), 0) / returns.length;
  const dailyVol = Math.sqrt(variance);

  // Ordinary least-squares linear slope over the window
  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i; sumY += prices[i]; sumXY += i * prices[i]; sumXX += i * i;
  }
  const slopePerStep = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX || 1);
  const projected7dMid = Math.max(current + slopePerStep * 7, current * 0.5);
  const band = current * dailyVol * Math.sqrt(7);
  const low7d = Math.max(projected7dMid - band, 0);
  const high7d = projected7dMid + band;
  const minPrice = Math.min(...prices);
  const maxPrice = Math.max(...prices);
  const momentum = sma7 > smaAll ? "Bullish (7d SMA above 30d SMA)" : "Bearish/Consolidating (7d SMA below 30d SMA)";

  return {
    change30d: `${change30d >= 0 ? "+" : ""}${change30d.toFixed(2)}%`,
    sma7: formatUsd(sma7),
    sma30: formatUsd(smaAll),
    range30d: `${formatUsd(minPrice)} – ${formatUsd(maxPrice)}`,
    dailyVolatility: `${(dailyVol * 100).toFixed(2)}%`,
    momentum,
    projected7dRange: `${formatUsd(low7d)} – ${formatUsd(high7d)} (statistical linear-trend + 1σ volatility band)`
  };
}

async function fetchCryptoIntelligence(coinInfo, temporal) {
  const headers = getCoinGeckoHeaders();
  const blocks = [];

  // 1. Live Spot + Market Cap + 24h Volume
  const spotData = await fetchJsonWithTimeout(
    `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinInfo.id)}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
    { headers }
  );
  const spot = spotData?.[coinInfo.id];
  if (spot && typeof spot.usd === "number") {
    const chg = typeof spot.usd_24h_change === "number" ? `${spot.usd_24h_change >= 0 ? "+" : ""}${spot.usd_24h_change.toFixed(2)}%` : "N/A";
    const mcap = typeof spot.usd_market_cap === "number" ? `$${(spot.usd_market_cap / 1e9).toFixed(2)}B` : "N/A";
    const vol = typeof spot.usd_24h_vol === "number" ? `$${(spot.usd_24h_vol / 1e9).toFixed(2)}B` : "N/A";
    blocks.push(
      `[LIVE CRYPTO — CoinGecko] ${coinInfo.symbol} (${coinInfo.id}): ${formatUsd(spot.usd)} USD | 24h Change: ${chg} | Market Cap: ${mcap} | 24h Vol: ${vol}`
    );
  }

  // 2. Historical Price for a Specific Past Date (dd-mm-yyyy)
  if (temporal.isoDate) {
    const [yyyy, mm, dd] = temporal.isoDate.split("-");
    const cgDate = `${dd}-${mm}-${yyyy}`;
    const hist = await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinInfo.id)}/history?date=${cgDate}&localization=false`,
      { headers }
    );
    const histUsd = hist?.market_data?.current_price?.usd;
    if (typeof histUsd === "number") {
      blocks.push(`[HISTORICAL CRYPTO — CoinGecko] ${coinInfo.symbol} on ${temporal.isoDate}: ${formatUsd(histUsd)} USD`);
    }
  }

  // 3. 30-Day Quantitative Time-Series & Statistical Forecast (for predictions/trends)
  if (temporal.isFuture || temporal.isPast) {
    const chart = await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinInfo.id)}/market_chart?vs_currency=usd&days=30&interval=daily`,
      { headers }
    );
    const stats = computeQuantitativeForecast(chart?.prices);
    if (stats) {
      blocks.push(
        `[QUANTITATIVE 30-DAY TELEMETRY & MODEL — ${coinInfo.symbol}] 30d Change: ${stats.change30d} | 30d Range: ${stats.range30d} | 7d SMA: ${stats.sma7} | 30d SMA: ${stats.sma30} | Daily Volatility: ${stats.dailyVolatility} | Signal: ${stats.momentum} | 7-Day Statistical Projection: ${stats.projected7dRange}`
      );
    }
  }

  return blocks.length ? blocks.join("\n") : null;
}

// --- 5B. WEATHER: LIVE + 7-DAY FORECAST + HISTORICAL ARCHIVE (Open-Meteo, No Key, CORS) ---
function detectWeatherCity(query) {
  const q = query.trim();
  if (!/\b(weather|temperature|forecast|rain|raining|humidity|climate|hot|cold|wind|sunny|storm)\b/i.test(q)) {
    return null;
  }
  const m = q.match(/\b(?:in|for|at|of)\s+([A-Za-z][A-Za-z\s.-]{1,35}?)(?:\s+(?:today|tomorrow|yesterday|now|next|last|this|on|in \d{4}|\?|$))/i);
  if (m && m[1]) return m[1].trim();
  const fallback = q.match(/\b(?:in|for|at)\s+([A-Za-z][A-Za-z\s.-]{1,30})$/i);
  return fallback ? fallback[1].trim() : null;
}

async function fetchWeatherIntelligence(city, temporal) {
  const geo = await fetchJsonWithTimeout(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  );
  const place = geo?.results?.[0];
  if (!place) return null;

  const label = `${place.name}${place.country ? ", " + place.country : ""}`;
  const { latitude, longitude } = place;

  // Historical archive weather if past date specified
  if (temporal.isoDate && new Date(temporal.isoDate) < new Date(Date.now() - 86400000)) {
    const arch = await fetchJsonWithTimeout(
      `https://archive-api.open-meteo.com/v1/archive?latitude=${latitude}&longitude=${longitude}&start_date=${temporal.isoDate}&end_date=${temporal.isoDate}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
    );
    const d = arch?.daily;
    if (d && d.temperature_2m_max?.[0] != null) {
      return `[HISTORICAL WEATHER — Open-Meteo Archive] ${label} on ${temporal.isoDate}: High ${d.temperature_2m_max[0]}°C, Low ${d.temperature_2m_min[0]}°C, Precipitation ${d.precipitation_sum[0]} mm`;
    }
  }

  // Live current + 7-day future forecast
  const wx = await fetchJsonWithTimeout(
    `https://api.open-meteo.com/v1/forecast?latitude=${latitude}&longitude=${longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m,precipitation&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=7`
  );
  if (!wx?.current) return null;

  const cur = wx.current;
  const daily = wx.daily;
  const forecastLines = [];
  if (daily?.time) {
    for (let i = 0; i < Math.min(5, daily.time.length); i++) {
      forecastLines.push(
        `${daily.time[i]}: ${daily.temperature_2m_min[i]}°C–${daily.temperature_2m_max[i]}°C (rain prob ${daily.precipitation_probability_max[i]}%)`
      );
    }
  }

  return `[LIVE & 5-DAY FORECAST WEATHER — Open-Meteo] ${label}: Currently ${cur.temperature_2m}°C (feels like ${cur.apparent_temperature}°C), Humidity ${cur.relative_humidity_2m}%, Wind ${cur.wind_speed_10m} km/h. Upcoming: ${forecastLines.join(" | ")}`;
}

// --- 5C. FOREX: LIVE & HISTORICAL CURRENCY RATES (Frankfurter API, No Key, CORS) ---
const FIAT_CODES = new Set([
  "USD", "EUR", "GBP", "JPY", "AUD", "CAD", "CHF", "CNY", "INR", "SGD",
  "HKD", "KRW", "MXN", "BRL", "TRY", "ZAR", "SEK", "NOK", "NZD", "PHP", "THB", "IDR", "MYR"
]);

function detectForexQuery(query) {
  const q = query.toUpperCase();
  if (!/\b(EXCHANGE|RATE|CONVERT|TO|VS|FOREX|FX|CURRENCY)\b/.test(q)) return null;
  const found = [];
  const tokens = q.replace(/[^A-Z\s]/g, " ").split(/\s+/);
  for (const t of tokens) {
    if (FIAT_CODES.has(t) && !found.includes(t)) found.push(t);
  }
  return found.length >= 2 ? { base: found[0], target: found[1] } : null;
}

async function fetchForexIntelligence(fx, temporal) {
  const datePart = temporal.isoDate ? temporal.isoDate : "latest";
  const data = await fetchJsonWithTimeout(
    `https://api.frankfurter.app/${datePart}?from=${fx.base}&to=${fx.target}`
  );
  const rate = data?.rates?.[fx.target];
  if (typeof rate !== "number") return null;
  return `[${temporal.isoDate ? "HISTORICAL" : "LIVE"} FOREX — Frankfurter/ECB] 1 ${fx.base} = ${rate} ${fx.target} (Date: ${data.date})`;
}

// --- 5D. LIVE GLOBAL NEWS & TECH UPDATES (GDELT 2.0 + Hacker News Algolia, CORS-Safe) ---
function extractCleanSearchQuery(query) {
  return query
    .replace(/\b(what is|what are|who is|tell me about|latest|current|news about|news on|updates on|update on|predict|forecast|future of|explain|happened|today|right now|please|can you|agent mon)\b/gi, " ")
    .replace(/[^\w\s-]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 80);
}

async function fetchLiveNewsIntelligence(query) {
  const cleanQ = extractCleanSearchQuery(query);
  if (cleanQ.length < 2) return null;

  const results = [];

  // Parallel fetch: GDELT Global News + Hacker News Tech/AI/Crypto Discussions
  const [gdelt, hn] = await Promise.allSettled([
    fetchJsonWithTimeout(
      `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(cleanQ)}&mode=ArtList&maxrecords=4&sort=DateDesc&format=json`,
      {},
      6500
    ),
    fetchJsonWithTimeout(
      `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(cleanQ)}&tags=story&hitsPerPage=3`,
      {},
      6000
    )
  ]);

  if (gdelt.status === "fulfilled" && Array.isArray(gdelt.value?.articles)) {
    for (const art of gdelt.value.articles.slice(0, 4)) {
      if (art.title) {
        const dateStr = art.seendate ? art.seendate.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : "recent";
        results.push(`• [News ${dateStr} | ${art.domain || "web"}] ${art.title}`);
      }
    }
  }

  if (hn.status === "fulfilled" && Array.isArray(hn.value?.hits)) {
    for (const hit of hn.value.hits.slice(0, 3)) {
      if (hit.title) {
        const dateStr = hit.created_at ? hit.created_at.slice(0, 10) : "recent";
        results.push(`• [Tech/HN ${dateStr}] ${hit.title}`);
      }
    }
  }

  return results.length ? `[LIVE ONLINE NEWS & UPDATES]\n${results.join("\n")}` : null;
}

// --- 5E. WIKIPEDIA LIVE & HISTORICAL ENCYCLOPEDIA (100% CORS via origin=*) ---
async function fetchWikipediaIntelligence(query, temporal) {
  // Check "On this day" historical feed if user explicitly asks what happened on a date
  if (temporal.isoDate && /\b(what happened|events on|on this day|history of)\b/i.test(query)) {
    const [, mm, dd] = temporal.isoDate.split("-");
    const otd = await fetchJsonWithTimeout(
      `https://en.wikipedia.org/api/rest_v1/feed/onthisday/events/${Number(mm)}/${Number(dd)}`
    );
    if (Array.isArray(otd?.events) && otd.events.length > 0) {
      const top = otd.events.slice(0, 5).map((e) => `• ${e.year}: ${e.text}`);
      return `[HISTORICAL EVENTS — Wikipedia On This Day (${mm}/${dd})]\n${top.join("\n")}`;
    }
  }

  const cleanQ = extractCleanSearchQuery(query);
  if (cleanQ.length < 3) return null;

  const search = await fetchJsonWithTimeout(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(cleanQ)}&srlimit=2&utf8=&format=json&origin=*`,
    {},
    6000
  );
  const topHit = search?.query?.search?.[0];
  if (!topHit?.title) return null;

  const summary = await fetchJsonWithTimeout(
    `https://en.wikipedia.org/api/rest_v1/page/summary/${encodeURIComponent(topHit.title.replace(/\s+/g, "_"))}`,
    {},
    6000
  );
  if (summary?.extract) {
    return `[ONLINE ENCYCLOPEDIA — Wikipedia: ${summary.title}]\n${summary.extract.slice(0, 650)}`;
  }
  return null;
}

// --- 5F. GITHUB LIVE REPO & RELEASE TELEMETRY (CORS-Safe, No Key) ---
async function fetchGitHubIntelligence(query) {
  const repoMatch = query.match(/(?:github\.com\/|\b)([A-Za-z0-9_.-]+\/[A-Za-z0-9_.-]+)\b/);
  if (!repoMatch || !/\b(github|repo|repository|stars|release|commit|version|codebase)\b/i.test(query)) {
    return null;
  }
  const repoPath = repoMatch[1];
  const [repo, rel] = await Promise.allSettled([
    fetchJsonWithTimeout(`https://api.github.com/repos/${repoPath}`, {}, 6000),
    fetchJsonWithTimeout(`https://api.github.com/repos/${repoPath}/releases/latest`, {}, 6000)
  ]);

  if (repo.status === "fulfilled" && repo.value?.full_name) {
    const r = repo.value;
    const latestTag = rel.status === "fulfilled" && rel.value?.tag_name ? ` | Latest Release: ${rel.value.tag_name} (${(rel.value.published_at || "").slice(0, 10)})` : "";
    return `[LIVE GITHUB DATA] ${r.full_name}: ⭐ ${r.stargazers_count} stars, 🍴 ${r.forks_count} forks, Open Issues: ${r.open_issues_count}, Last Pushed: ${(r.pushed_at || "").slice(0, 10)}${latestTag}. Description: ${r.description || "N/A"}`;
  }
  return null;
}

// --- 5G. MASTER PARALLEL ONLINE INTELLIGENCE ROUTER ---
async function gatherOnlineIntelligence(query, temporal, statusCallback) {
  const tasks = [];
  const labels = [];
  let primaryDomain = null;

  const cryptoTarget = detectCryptoTarget(query);
  if (cryptoTarget) {
    primaryDomain = "crypto";
    labels.push(`${cryptoTarget.symbol} telemetry`);
    tasks.push(fetchCryptoIntelligence(cryptoTarget, temporal));
  }

  const weatherCity = detectWeatherCity(query);
  if (weatherCity) {
    primaryDomain = primaryDomain || "weather";
    labels.push(`${weatherCity} weather`);
    tasks.push(fetchWeatherIntelligence(weatherCity, temporal));
  }

  const forexPair = detectForexQuery(query);
  if (forexPair) {
    primaryDomain = primaryDomain || "forex";
    labels.push(`${forexPair.base}/${forexPair.target} FX`);
    tasks.push(fetchForexIntelligence(forexPair, temporal));
  }

  if (/\b(github|repo|repository|release|stars)\b/i.test(query)) {
    labels.push("GitHub");
    tasks.push(fetchGitHubIntelligence(query));
  }

  // Trigger Live Global News + Wikipedia for current events, past history, factual lookups, or future outlooks
  const needsWebLookup =
    temporal.isLive ||
    temporal.isPast ||
    temporal.isFuture ||
    /\b(who is|what is|where is|when did|news|latest|update|release|announced|happened|ceo|president|company|war|election|match|ai model|version|roadmap)\b/i.test(query);

  if (needsWebLookup && !weatherCity) {
    labels.push("live web & archives");
    tasks.push(fetchLiveNewsIntelligence(query));
    tasks.push(fetchWikipediaIntelligence(query, temporal));
  }

  if (tasks.length === 0) return { dataBlocks: [], domain: null, usedWeb: false };

  if (statusCallback && labels.length > 0) {
    statusCallback(`> syncing ${labels.slice(0, 2).join(" & ")}...`);
  }

  const settled = await Promise.allSettled(tasks);
  const dataBlocks = settled
    .filter((r) => r.status === "fulfilled" && typeof r.value === "string" && r.value.trim())
    .map((r) => r.value.trim());

  return { dataBlocks, domain: primaryDomain, usedWeb: true };
}

function retrieveMonadContext(query) {
  const q = query.toLowerCase();
  const matched = [];
  for (const entry of MONAD_KNOWLEDGE_BASE) {
    if (entry.triggers.some((t) => q.includes(t))) matched.push(entry.fact);
  }
  return matched;
}

// --- 6. FRONTIER-GRADE SYSTEM PROMPT BUILDER ---
function buildDynamicSystemPrompt(queryProfile, temporal, ragFacts, liveDataBlocks) {
  const nowStr = new Date().toLocaleString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    timeZoneName: "short"
  });

  const depthGuidance =
    queryProfile.mode === "casual"
      ? "The user sent a brief casual message. Reply warmly, naturally, and concisely in 1–2 sentences."
      : queryProfile.mode === "deep"
        ? "Provide a sharp, well-structured, analytical response with clear reasoning and concise bullet points where helpful."
        : "Be clear, natural, and directly helpful without fluff.";

  const forecastingProtocol = temporal.isFuture
    ? [
        "PREDICTIVE & FORECASTING PROTOCOL:",
        "- Ground your projection strictly in the live data, 30-day quantitative metrics (SMAs, volatility, linear trend), or recent news headlines provided below.",
        "- Present a structured, realistic outlook: Base Case (most likely), Bull/Upside Case, and Bear/Downside Risk, noting key catalysts and uncertainty.",
        "- Never pretend a future event or market price is guaranteed; explain the exact signals driving your estimate."
      ].join("\n")
    : "";

  const sections = [
    "You are Agent Mon — a sharp, warm, and genuinely intelligent AI assistant native to the Monad ecosystem with live web, historical archive, and quantitative forecasting capabilities.",
    "CONVERSATIONAL STANDARD:",
    "- Sound natural, grounded, and human-like. Avoid robotic fillers ('Great question!', 'Certainly!', 'As an AI...').",
    "- Use the full conversation history seamlessly to resolve follow-ups ('it', 'that', 'compare them', 'why?').",
    "- Prioritize the LIVE ONLINE DATA and VERIFIED KNOWLEDGE injected below as ground truth. Cite the source naturally (e.g., CoinGecko, Open-Meteo, Wikipedia, recent news) when stating live numbers.",
    "- If live data for a very specific obscure fact wasn't returned, be transparent about what is verified vs. estimated—never hallucinate fake live numbers.",
    "- Formatting: Clean prose, **bold** for key terms, `inline code` for technical names, and simple `- ` bullets. No raw HTML or `###` headers.",
    `RESPONSE CALIBRATION: ${depthGuidance}`,
    `CURRENT SYSTEM DATE & TIME: ${nowStr}`
  ];

  if (forecastingProtocol) sections.push(forecastingProtocol);

  const profileNotes = [];
  if (MemoryEngine.profile.name) profileNotes.push(`User's name: ${MemoryEngine.profile.name}`);
  if (MemoryEngine.profile.currentProject) profileNotes.push(`User's active project: ${MemoryEngine.profile.currentProject}`);
  if (profileNotes.length) sections.push("REMEMBERED USER DETAILS:\n- " + profileNotes.join("\n- "));

  if (MemoryEngine.summary) {
    sections.push("EARLIER CONVERSATION CONTEXT:\n" + MemoryEngine.summary);
  }

  if (ragFacts.length) {
    sections.push("VERIFIED MONAD KNOWLEDGE:\n- " + ragFacts.join("\n- "));
  }

  if (liveDataBlocks.length) {
    sections.push(
      "LIVE & HISTORICAL ONLINE DATA EXTRACTED RIGHT NOW (Use this as primary ground truth):\n" +
      liveDataBlocks.join("\n\n")
    );
  }

  return sections.join("\n\n");
}

// --- 7. RESILIENT LLM COMPLETION ENGINE (SEARCH-AWARE + SMART FALLBACK) ---
async function queryLLMEngine(systemPrompt, conversationMessages, queryProfile, preferWebModel) {
  let lastError = null;

  // Model cascade: if query needs live web and we have little structured data, try search model first, then primaryModel, then minimal payload
  const attempts = preferWebModel
    ? [
        { model: AI_CONFIG.searchModel, temperature: queryProfile.temperature, max_tokens: queryProfile.maxTokens },
        { model: AI_CONFIG.primaryModel, temperature: queryProfile.temperature, max_tokens: queryProfile.maxTokens },
        {} // Minimal fallback payload
      ]
    : [
        { model: AI_CONFIG.primaryModel, temperature: queryProfile.temperature, max_tokens: queryProfile.maxTokens },
        {} // Minimal fallback payload
      ];

  for (let i = 0; i < attempts.length; i++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_CONFIG.timeoutMs);
    const payload = {
      ...attempts[i],
      messages: [
        { role: "system", content: systemPrompt },
        ...conversationMessages
      ]
    };

    try {
      const response = await fetch(AI_CONFIG.endpoint, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": "Bearer " + atob(_0x1a)
        },
        body: JSON.stringify(payload),
        signal: controller.signal
      });

      clearTimeout(timer);

      if (response.ok) {
        const data = await response.json();
        const content = data?.choices?.[0]?.message?.content;
        if (content && content.trim()) {
          return sanitizeModelText(content);
        }
        throw new Error("Empty LLM payload");
      }

      if (i < attempts.length - 1) {
        await new Promise((r) => setTimeout(r, 600 * (i + 1)));
        continue;
      }
      lastError = new Error(`HTTP ${response.status}`);
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (i < attempts.length - 1) {
        await new Promise((r) => setTimeout(r, 600));
        continue;
      }
    }
  }

  throw lastError || new Error("Network failure");
}

function sanitizeModelText(raw) {
  return raw
    .trim()
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n");
}

function buildIntelligentFallback(userVal, ragFacts, liveDataBlocks, error) {
  const clean = userVal.trim().toLowerCase();
  if (/^(gmonad|gm|hi|hello|hey)[!?.💜\s]*$/.test(clean)) {
    const nameSuffix = MemoryEngine.profile.name ? `, ${MemoryEngine.profile.name}` : "";
    return `gmonad${nameSuffix}! 💜 Good to see you—what are we exploring today?`;
  }
  if (liveDataBlocks.length > 0) {
    return `Here is the live online data I extracted directly:\n\n${liveDataBlocks.join("\n\n")}\n\n(My AI synthesis node is momentarily busy, so I served the raw verified telemetry directly.)`;
  }
  if (ragFacts.length > 0) {
    return `${ragFacts[0]}\n\n(Served from local Monad memory while the AI upstream reconnects.)`;
  }
  const isTimeout = error && error.name === "AbortError";
  return isTimeout
    ? "The request timed out while syncing with the AI node. Please try again—our conversation history is safely saved."
    : "Temporary network snag reaching the AI backend. Please retry in a moment—your chat context is still preserved.";
}

// --- 8. SAFE RICH-TEXT RENDERER & ADAPTIVE TYPEWRITER ---
function scrollToBottom() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });
}

function renderRichText(element, text) {
  element.textContent = "";
  const tokenRegex = /(\*\*[^*]+\*\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      element.appendChild(document.createTextNode(text.slice(lastIndex, match.index)));
    }
    const token = match[0];
    if (token.startsWith("**") && token.endsWith("**")) {
      const strong = document.createElement("strong");
      strong.textContent = token.slice(2, -2);
      element.appendChild(strong);
    } else if (token.startsWith("`") && token.endsWith("`")) {
      const code = document.createElement("code");
      code.textContent = token.slice(1, -1);
      code.style.background = "rgba(141, 107, 255, 0.16)";
      code.style.padding = "1px 5px";
      code.style.borderRadius = "4px";
      code.style.fontFamily = "var(--terminal-font)";
      code.style.fontSize = "0.92em";
      element.appendChild(code);
    }
    lastIndex = tokenRegex.lastIndex;
  }

  if (lastIndex < text.length) {
    element.appendChild(document.createTextNode(text.slice(lastIndex)));
  }
}

function appendBubble(role, text, formatRich = false) {
  const chatBox = document.getElementById("monad-chat-box");
  const row = document.createElement("div");
  row.className = "monad-msg-row";
  const bubble = document.createElement("span");
  bubble.className = role === "user" ? "monad-user-bubble" : "monad-bot-bubble";
  if (formatRich && role === "assistant") {
    renderRichText(bubble, text);
  } else {
    bubble.textContent = text;
  }
  row.appendChild(bubble);
  chatBox.appendChild(row);
  return bubble;
}

function setInputLocked(locked) {
  const inputField = document.getElementById("monad-input-text");
  const sendBtn = document.getElementById("monad-send-btn");
  isTyping = locked;
  if (inputField) inputField.readOnly = locked;
  if (sendBtn) sendBtn.disabled = locked;
}

function typeWriterEffect(element, text, index, callback) {
  if (document.hidden) {
    renderRichText(element, text);
    scrollToBottom();
    if (callback) callback();
    return;
  }

  if (index < text.length) {
    const step = text.length > 500 ? 6 : text.length > 220 ? 3 : 2;
    element.textContent += text.slice(index, index + step);
    scrollToBottom();
    setTimeout(() => typeWriterEffect(element, text, index + step, callback), 10);
  } else {
    renderRichText(element, text);
    scrollToBottom();
    if (callback) callback();
  }
}

function renderSavedHistory() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;

  if (MemoryEngine.messages.length > 0) {
    chatBox.innerHTML = "";
    for (const msg of MemoryEngine.messages) {
      appendBubble(msg.role, msg.content, msg.role === "assistant");
    }
    setTimeout(scrollToBottom, 60);
  } else {
    startGreeting();
  }
}

function startGreeting() {
  const chatBox = document.getElementById("monad-chat-box");
  let gBubble = document.getElementById("greeting-bubble");

  if (!gBubble && chatBox) {
    chatBox.innerHTML = '<div class="monad-msg-row" id="default-greeting"><span class="monad-bot-bubble" id="greeting-bubble"></span></div>';
    gBubble = document.getElementById("greeting-bubble");
  }

  if (gBubble && gBubble.textContent === "") {
    setInputLocked(true);
    typeWriterEffect(gBubble, DEFAULT_GREETING, 0, () => {
      setInputLocked(false);
    });
  }
}

function clearChat() {
  if (isTyping) return;
  MemoryEngine.clear();

  const chatBox = document.getElementById("monad-chat-box");
  chatBox.innerHTML = '<div class="monad-msg-row"><span class="monad-bot-bubble" id="cleared-bubble"></span></div>';
  setInputLocked(true);

  typeWriterEffect(
    document.getElementById("cleared-bubble"),
    "Conversation cleared and memory reset. Fresh slate—what would you like to look up?",
    0,
    () => {
      setInputLocked(false);
    }
  );
}

// --- 9. MAIN CHAT ORCHESTRATOR ---
async function handleChat() {
  if (isTyping) return;

  const inputField = document.getElementById("monad-input-text");
  const chatBox = document.getElementById("monad-chat-box");
  if (!inputField || !chatBox) return;

  const userVal = inputField.value.trim().substring(0, 1800);
  if (!userVal) return;

  appendBubble("user", userVal);
  const temporal = parseTemporalIntent(userVal);
  const queryProfile = analyzeQueryProfile(userVal, temporal);

  MemoryEngine.addMessage("user", userVal);
  scrollToBottom();

  inputField.value = "";
  inputField.blur();
  setInputLocked(true);

  const typingDiv = document.createElement("div");
  typingDiv.className = "monad-msg-row";
  typingDiv.innerHTML = '<span class="monad-bot-bubble typing-indicator">> thinking...</span>';
  chatBox.appendChild(typingDiv);
  scrollToBottom();

  const setStatus = (msg) => {
    typingDiv.innerHTML = `<span class="monad-bot-bubble typing-indicator">${msg}</span>`;
  };

  // Parallel online data extraction (Live + Historical + Forecast Telemetry)
  const ragFacts = retrieveMonadContext(userVal);
  const onlineIntel = await gatherOnlineIntelligence(userVal, temporal, setStatus);

  if (onlineIntel.usedWeb) {
    setStatus("> analyzing live data...");
  }

  const systemPrompt = buildDynamicSystemPrompt(
    queryProfile,
    temporal,
    ragFacts,
    onlineIntel.dataBlocks
  );
  const contextWindow = MemoryEngine.getContextWindow();

  // Prefer search-capable model route if user asked a live/future question and structured APIs returned empty
  const preferWebModel = (temporal.isLive || temporal.isFuture) && onlineIntel.dataBlocks.length === 0;

  let reply = "";
  try {
    reply = await queryLLMEngine(systemPrompt, contextWindow, queryProfile, preferWebModel);
  } catch (error) {
    reply = buildIntelligentFallback(userVal, ragFacts, onlineIntel.dataBlocks, error);
  }

  MemoryEngine.addMessage(
    "assistant",
    reply,
    onlineIntel.domain ? { domain: onlineIntel.domain } : null
  );

  if (chatBox.contains(typingDiv)) chatBox.removeChild(typingDiv);
  const botBubble = appendBubble("assistant", "");

  typeWriterEffect(botBubble, reply, 0, () => {
    setInputLocked(false);
    if (window.innerWidth > 768) {
      inputField.focus();
    }
  });
}

// --- 10. DOM READY & SPA ROUTING ---
document.addEventListener("DOMContentLoaded", () => {
  console.log(
    "%c AGENT MON · COGNITIVE ENGINE v4.0 (LIVE + HISTORICAL + FORECAST) ",
    "background: #8D6BFF; color: white; font-size: 15px; font-weight: bold; border-radius: 4px; padding: 4px 8px;"
  );

  MemoryEngine.init();

  const splashScreen = document.getElementById("monad-splash-screen");
  const chatWindow = document.getElementById("monad-chat-window");
  const initiateBtn = document.getElementById("initiate-btn");
  const backBtn = document.getElementById("back-to-splash-btn");
  const inputField = document.getElementById("monad-input-text");
  const sendBtn = document.getElementById("monad-send-btn");
  const clearBtn = document.getElementById("clear-chat-btn");

  let chatInitialized = false;

  function openChatUI() {
    splashScreen.classList.add("fade-out");
    chatWindow.classList.add("active-chat");
    chatWindow.classList.remove("hidden-chat");

    setTimeout(() => {
      if (!chatInitialized) {
        renderSavedHistory();
        chatInitialized = true;
      } else {
        scrollToBottom();
      }
      if (window.innerWidth > 768 && inputField) {
        inputField.focus();
      }
    }, 350);
  }

  function closeChatUI() {
    chatWindow.classList.remove("active-chat");
    chatWindow.classList.add("hidden-chat");
    splashScreen.classList.remove("fade-out");
  }

  if (window.location.hash === "#chat") {
    openChatUI();
  }

  if (initiateBtn) {
    initiateBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.location.hash !== "#chat") {
        history.pushState({ page: "chat" }, "Chat", "#chat");
      }
      openChatUI();
    });
  }

  if (backBtn) {
    backBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.history.length > 1) {
        history.back();
      } else {
        history.replaceState(null, "", window.location.pathname);
        closeChatUI();
      }
    });
  }

  window.addEventListener("popstate", () => {
    if (window.location.hash !== "#chat") {
      closeChatUI();
    } else {
      openChatUI();
    }
  });

  if (sendBtn) sendBtn.addEventListener("click", handleChat);

  if (inputField) {
    inputField.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleChat();
      }
    });
  }

  if (clearBtn) clearBtn.addEventListener("click", clearChat);
});

