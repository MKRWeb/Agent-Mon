// ============================================================================
// AGENT MON — COGNITIVE ENGINE v3.0 (FRONTIER LLM CONVERSATIONAL ARCHITECTURE)
// Standalone drop-in replacement for script.js (100% compatible with existing
// index.html & style.css — no backend setup required).
// ============================================================================

// --- 1. VERIFIED MONAD KNOWLEDGE BASE (Injected via RAG, Never Robotically Dumped) ---
const MONAD_KNOWLEDGE_BASE = Object.freeze([
  {
    id: "core",
    triggers: ["what is monad", "about monad", "monad blockchain", "monad layer 1", "monad l1", "explain monad"],
    fact: "Monad is a high-performance, 100% EVM bytecode-compatible Layer 1 blockchain engineered for ~10,000 TPS, sub-second finality (~300ms–400ms block times, ~600ms–800ms finality), and near-zero gas fees. Mainnet launched on November 24, 2025 (Chain ID: 143, Public RPC: rpc.monad.xyz)."
  },
  {
    id: "tps",
    triggers: ["tps", "throughput", "speed", "fast", "latency", "block time", "finality"],
    fact: "Monad achieves 10,000+ TPS with sub-second block times and rapid finality by combining four core innovations: Optimistic Parallel Execution, Asynchronous Execution, MonadBFT consensus, and MonadDB."
  },
  {
    id: "parallel_evm",
    triggers: ["parallel evm", "parallel execution", "optimistic execution", "simultaneous"],
    fact: "Monad uses Optimistic Parallel Execution: independent transactions run concurrently across CPU cores. If two transactions touch conflicting state, only the conflicting one re-executes with updated inputs—guaranteeing exact serial EVM equivalence."
  },
  {
    id: "async_execution",
    triggers: ["async", "asynchronous", "deferred execution", "pipelining"],
    fact: "Asynchronous Execution separates consensus from execution: validators agree on transaction order first via MonadBFT, then execute the block immediately afterward, freeing the entire block-time budget for computation."
  },
  {
    id: "monadbft",
    triggers: ["monadbft", "consensus", "hotstuff", "validator", "bft"],
    fact: "MonadBFT is Monad's custom pipelined Byzantine Fault Tolerant consensus protocol (evolved from HotStuff) with linear communication overhead, enabling sub-second finality across a decentralized validator set."
  },
  {
    id: "monaddb",
    triggers: ["monaddb", "database", "storage", "state", "ssd", "trie", "merkle"],
    fact: "MonadDB is a custom asynchronous state database designed natively for Patricia Trie storage directly on SSDs, removing disk I/O bottlenecks so nodes don't need massive RAM to keep up with 10,000 TPS."
  },
  {
    id: "founders",
    triggers: ["founder", "founders", "team", "keone", "james", "eunice", "who built monad", "monad labs"],
    fact: "Monad was founded by Keone Hon (CEO, 8 years at Jump Trading), James Hunsaker (CTO, ultra-low-latency trading systems architect at Jump Trading), and Eunice Giarta (COO, fintech and enterprise systems leader)."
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

// --- 2. CONFIGURATION & API KEYS (Standalone Frontend Mode) ---
const _0x1a = "c2tfZ3lKdTJIWjlpUjRLZlpYZTNJbjc1Z3M1ZmhHeTBPRjU=";
const _cg = "WU9VUl9DT0lOR0VDS09fQVBJX0tFWV9IRVJF";

const AI_CONFIG = Object.freeze({
  endpoint: "https://gen.pollinations.ai/v1/chat/completions",
  primaryModel: "openai",
  timeoutMs: 28000,
  maxRetries: 2,
  maxHistoryMessages: 20,   // Rich multi-turn memory window
  maxHistoryChars: 14000    // Token budget safeguard (~3,500 tokens)
});

const STORAGE_KEYS = Object.freeze({
  messages: "agentMon_memory_v3",
  profile: "agentMon_profile_v3",
  summary: "agentMon_summary_v3",
  legacyHtml: "monadChatHistory",
  legacyV2: "agentMon_memory_v2"
});

const DEFAULT_GREETING =
  "gmonad! 💜 I'm Agent Mon. Ask me anything—from Monad's Parallel EVM and live crypto prices to code, ideas, or everyday questions. I'll remember our conversation as we go.";

let isTyping = false;

// --- 3. PERSISTENT MULTI-TURN MEMORY & SEMANTIC PROFILE ENGINE ---
const MemoryEngine = {
  messages: [],   // [{ role: 'user'|'assistant', content: string, ts: number, meta?: object }]
  profile: {},    // { name, currentProject, tonePreference }
  summary: "",    // Rolling digest of earlier turns beyond the active window

  init() {
    try {
      const savedMsgs =
        localStorage.getItem(STORAGE_KEYS.messages) ||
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
      // Gracefully trim oldest messages if localStorage quota is full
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

    if (role === "user") {
      this.extractUserFacts(content);
    }

    // Compress older turns into a rolling summary once history grows past 44 turns
    if (this.messages.length > 44) {
      const evicted = this.messages.splice(0, this.messages.length - 32);
      this.updateRollingSummary(evicted);
    }

    this.save();
  },

  extractUserFacts(text) {
    // Capture user's name naturally without false positives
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

    // Capture active project or focus area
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
      const digest = "Earlier user topics: " + snippets.join(" | ");
      this.summary = (this.summary ? this.summary + " ; " : "") + digest;
      if (this.summary.length > 750) {
        this.summary = this.summary.slice(-750);
      }
    }
  },

  wasLastTurnCrypto() {
    const recent = this.messages.slice(-3);
    return recent.some((m) => m.meta && m.meta.hadCryptoData);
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
      localStorage.removeItem(STORAGE_KEYS.messages);
      localStorage.removeItem(STORAGE_KEYS.profile);
      localStorage.removeItem(STORAGE_KEYS.summary);
      localStorage.removeItem(STORAGE_KEYS.legacyV2);
      localStorage.removeItem(STORAGE_KEYS.legacyHtml);
    } catch (_) {}
  }
};

// --- 4. INTENT ANALYZER, SEMANTIC RAG & LIVE MARKET TOOL ---

// Classifies query complexity to tune response depth & token budget dynamically
function analyzeQueryProfile(query) {
  const q = query.trim();
  const lower = q.toLowerCase();
  const wordCount = q.split(/\s+/).filter(Boolean).length;

  const isGreetingOrShortBanter =
    wordCount <= 4 &&
    /^(gmonad|gm|hi|hello|hey|yo|sup|thanks|thank you|cool|nice|ok|okay|wow|lol|haha|bye|gn)\b/.test(lower);

  const isDeepOrTechnical =
    wordCount >= 14 ||
    /\b(explain|compare|difference|architecture|how does|why does|step by step|guide|code|script|debug|audit|strategy|pros and cons|deep dive|detail|example|write|build)\b/.test(lower);

  if (isGreetingOrShortBanter) {
    return { mode: "casual", maxTokens: 180, temperature: 0.85 };
  }
  if (isDeepOrTechnical) {
    return { mode: "deep", maxTokens: 950, temperature: 0.65 };
  }
  return { mode: "balanced", maxTokens: 550, temperature: 0.72 };
}

function retrieveMonadContext(query) {
  const q = query.toLowerCase();
  const matchedFacts = [];

  for (const entry of MONAD_KNOWLEDGE_BASE) {
    if (entry.triggers.some((t) => q.includes(t))) {
      matchedFacts.push(entry.fact);
    }
  }
  return matchedFacts;
}

const COIN_ALIASES = Object.freeze({
  btc: "bitcoin",
  bitcoin: "bitcoin",
  eth: "ethereum",
  ethereum: "ethereum",
  sol: "solana",
  solana: "solana",
  bnb: "binancecoin",
  mon: "monad",
  monad: "monad",
  avax: "avalanche-2",
  arb: "arbitrum",
  op: "optimism",
  sui: "sui",
  ton: "the-open-network",
  doge: "dogecoin",
  xrp: "ripple",
  ada: "cardano",
  link: "chainlink",
  uni: "uniswap",
  aave: "aave",
  pepe: "pepe",
  matic: "matic-network",
  pol: "matic-network",
  usdc: "usd-coin",
  usdt: "tether",
  near: "near",
  apt: "aptos",
  sei: "sei-network"
});

// Detects direct crypto price queries AND contextual follow-ups ("what about eth?", "and sol?")
function detectCryptoQuery(query) {
  const q = query.toLowerCase();
  const explicitPriceIntent = /\b(price|worth|cost|trading at|market|usd|value|how much is|rate)\b/.test(q);
  const followUpIntent =
    MemoryEngine.wasLastTurnCrypto() &&
    /\b(what about|how about|and|check|now)\b/.test(q);

  if (!explicitPriceIntent && !followUpIntent) {
    return null;
  }

  const tokens = q.replace(/[^a-z0-9\s-]/g, " ").split(/\s+/).filter(Boolean);
  for (const token of tokens) {
    if (COIN_ALIASES[token]) {
      return { symbol: token.toUpperCase(), id: COIN_ALIASES[token] };
    }
  }
  return null;
}

async function fetchLiveCryptoPrice(coinInfo) {
  if (!coinInfo || !coinInfo.id) return null;

  try {
    const headers = { accept: "application/json" };
    const decodedCg = atob(_cg);
    if (decodedCg && !decodedCg.includes("YOUR_COINGECKO_API_KEY")) {
      headers["x-cg-demo-api-key"] = decodedCg;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 7000);

    const res = await fetch(
      `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinInfo.id)}&vs_currencies=usd&include_24hr_change=true`,
      { method: "GET", headers, signal: controller.signal }
    );
    clearTimeout(timer);

    if (!res.ok) return null;
    const data = await res.json();
    const entry = data[coinInfo.id];

    if (entry && typeof entry.usd === "number") {
      const priceStr =
        entry.usd < 1
          ? `$${entry.usd.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`
          : `$${entry.usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      const changeStr =
        typeof entry.usd_24h_change === "number"
          ? ` (${entry.usd_24h_change >= 0 ? "+" : ""}${entry.usd_24h_change.toFixed(2)}% in 24h)`
          : "";
      return {
        coin: coinInfo.symbol,
        id: coinInfo.id,
        formatted: `${coinInfo.symbol} (${coinInfo.id}): ${priceStr} USD${changeStr} via CoinGecko`
      };
    }
    return null;
  } catch (_) {
    return null;
  }
}

// --- 5. FRONTIER-GRADE SYSTEM PROMPT BUILDER ---
function buildDynamicSystemPrompt(queryProfile, ragFacts, liveMarketData) {
  const nowStr = new Date().toLocaleString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const depthGuidance =
    queryProfile.mode === "casual"
      ? "The user sent a brief or casual message. Reply warmly, naturally, and concisely in 1–2 sentences without over-explaining."
      : queryProfile.mode === "deep"
        ? "The user asked a substantive or technical question. Provide a clear, well-reasoned, thorough answer with logical structure and short bullet points where helpful."
        : "Match the user's energy and scope—clear, natural, and directly helpful without fluff.";

  const sections = [
    "You are Agent Mon — a sharp, warm, and genuinely intelligent AI collaborator native to the Monad ecosystem.",
    "CONVERSATIONAL STYLE (Top-Tier AI Standard):",
    "- Sound natural, grounded, and human-like. Never use robotic openers like 'Great question!', 'Certainly!', 'As an AI language model...', or fake sci-fi terminal jargon unless the user plays along.",
    "- Maintain seamless multi-turn memory: actively use the prior chat history to resolve pronouns ('it', 'that', 'why?', 'compare them') and remember details the user shared earlier.",
    "- Be candid and insightful. If you don't know a live fact and no live data was provided, say so plainly instead of guessing.",
    "- Formatting: Write clean, easy-to-read prose. Use **bold** sparingly for key terms, `inline code` for technical identifiers, and simple bullet points (- ) for lists. Avoid heavy markdown headings (#, ##, ###) or raw HTML tags.",
    `RESPONSE CALIBRATION: ${depthGuidance}`,
    `CURRENT LOCAL TIME: ${nowStr}`
  ];

  const profileNotes = [];
  if (MemoryEngine.profile.name) profileNotes.push(`User's name: ${MemoryEngine.profile.name}`);
  if (MemoryEngine.profile.currentProject) profileNotes.push(`User's current project: ${MemoryEngine.profile.currentProject}`);
  if (profileNotes.length > 0) {
    sections.push("REMEMBERED USER DETAILS:\n- " + profileNotes.join("\n- "));
  }

  if (MemoryEngine.summary) {
    sections.push("EARLIER CONVERSATION CONTEXT:\n" + MemoryEngine.summary);
  }

  if (ragFacts.length > 0) {
    sections.push(
      "VERIFIED MONAD KNOWLEDGE (Weave these accurate facts naturally into your response—do not copy-paste robotically):\n- " +
      ragFacts.join("\n- ")
    );
  }

  if (liveMarketData) {
    sections.push(
      `LIVE MARKET TELEMETRY (Fetched just now): ${liveMarketData.formatted}. Present this naturally and accurately.`
    );
  }

  return sections.join("\n\n");
}

// --- 6. RESILIENT LLM COMPLETION ENGINE (WITH SMART RETRY & MODEL FALLBACK) ---
async function queryLLMEngine(systemPrompt, conversationMessages, queryProfile) {
  let lastError = null;

  for (let attempt = 0; attempt <= AI_CONFIG.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_CONFIG.timeoutMs);

    // Attempt 0: primary model with tuned params. Final retry: minimal payload for max compatibility.
    const payload =
      attempt < AI_CONFIG.maxRetries
        ? {
            model: AI_CONFIG.primaryModel,
            temperature: queryProfile.temperature,
            max_tokens: queryProfile.maxTokens,
            messages: [
              { role: "system", content: systemPrompt },
              ...conversationMessages
            ]
          }
        : {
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

      if ((response.status === 429 || response.status >= 500 || response.status === 400) && attempt < AI_CONFIG.maxRetries) {
        await new Promise((r) => setTimeout(r, 800 * (attempt + 1)));
        continue;
      }

      lastError = new Error(`HTTP ${response.status}`);
      break;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < AI_CONFIG.maxRetries) {
        await new Promise((r) => setTimeout(r, 750));
        continue;
      }
    }
  }

  throw lastError || new Error("Network failure");
}

// Cleans up raw markdown artifacts (like ### headings) so replies read cleanly in chat bubbles
function sanitizeModelText(raw) {
  return raw
    .trim()
    .replace(/^#{1,6}\s+/gm, "")         // Remove raw ### markdown headers
    .replace(/^\s*[-*]\s+/gm, "• ")      // Convert markdown bullets into clean Unicode bullets
    .replace(/\n{3,}/g, "\n\n");         // Collapse excessive blank lines
}

// Graceful offline/error fallback so the bot stays helpful even if the API hiccups
function buildIntelligentFallback(userVal, ragFacts, liveMarketData, error) {
  const clean = userVal.trim().toLowerCase();
  if (/^(gmonad|gm|hi|hello|hey)[!?.💜\s]*$/.test(clean)) {
    const nameSuffix = MemoryEngine.profile.name ? `, ${MemoryEngine.profile.name}` : "";
    return `gmonad${nameSuffix}! 💜 Good to see you—what are we diving into today?`;
  }
  if (liveMarketData) {
    return `Here's the latest live price: ${liveMarketData.formatted} 📈\n(My AI upstream is momentarily busy, so I pulled that straight from CoinGecko.)`;
  }
  if (ragFacts.length > 0) {
    return `${ragFacts[0]}\n\n(Served from my local Monad knowledge base while the AI connection recovers.)`;
  }
  const isTimeout = error && error.name === "AbortError";
  return isTimeout
    ? "That took a bit too long to reach the AI server. Try sending it again—I've kept our conversation history intact."
    : "I hit a temporary network snag reaching the AI backend. Please retry in a moment—your chat context is safely saved.";
}

// --- 7. SAFE RICH-TEXT RENDERER & ADAPTIVE TYPEWRITER ---
function scrollToBottom() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });
}

// Safely renders **bold** and `inline code` using DOM nodes (100% XSS-safe, no innerHTML)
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

// Smooth adaptive typewriter that upgrades to formatted bold/code upon completion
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
    "Conversation cleared and memory reset. Fresh slate—what's on your mind?",
    0,
    () => {
      setInputLocked(false);
    }
  );
}

// --- 8. MAIN CHAT ORCHESTRATOR ---
async function handleChat() {
  if (isTyping) return;

  const inputField = document.getElementById("monad-input-text");
  const chatBox = document.getElementById("monad-chat-box");
  if (!inputField || !chatBox) return;

  const userVal = inputField.value.trim().substring(0, 1800);
  if (!userVal) return;

  // Render user bubble & commit immediately to persistent memory
  appendBubble("user", userVal);
  const cryptoTarget = detectCryptoQuery(userVal);
  MemoryEngine.addMessage("user", userVal, cryptoTarget ? { hadCryptoData: true } : null);
  scrollToBottom();

  inputField.value = "";
  inputField.blur();
  setInputLocked(true);

  const typingDiv = document.createElement("div");
  typingDiv.className = "monad-msg-row";
  typingDiv.innerHTML = '<span class="monad-bot-bubble typing-indicator">> thinking...</span>';
  chatBox.appendChild(typingDiv);
  scrollToBottom();

  // Full Cognitive Pipeline: Intent Calibration + Semantic RAG + Live Market Tool + Multi-Turn LLM
  const queryProfile = analyzeQueryProfile(userVal);
  const ragFacts = retrieveMonadContext(userVal);

  let liveMarketData = null;
  if (cryptoTarget) {
    typingDiv.innerHTML = `<span class="monad-bot-bubble typing-indicator">> fetching live ${cryptoTarget.symbol} price...</span>`;
    liveMarketData = await fetchLiveCryptoPrice(cryptoTarget);
  }

  const systemPrompt = buildDynamicSystemPrompt(queryProfile, ragFacts, liveMarketData);
  const contextWindow = MemoryEngine.getContextWindow();

  let reply = "";
  try {
    reply = await queryLLMEngine(systemPrompt, contextWindow, queryProfile);
  } catch (error) {
    reply = buildIntelligentFallback(userVal, ragFacts, liveMarketData, error);
  }

  MemoryEngine.addMessage("assistant", reply, liveMarketData ? { hadCryptoData: true } : null);

  if (chatBox.contains(typingDiv)) chatBox.removeChild(typingDiv);
  const botBubble = appendBubble("assistant", "");

  typeWriterEffect(botBubble, reply, 0, () => {
    setInputLocked(false);
    if (window.innerWidth > 768) {
      inputField.focus();
    }
  });
}

// --- 9. DOM READY & SPA ROUTING ---
document.addEventListener("DOMContentLoaded", () => {
  console.log(
    "%c AGENT MON · COGNITIVE ENGINE v3.0 ",
    "background: #8D6BFF; color: white; font-size: 16px; font-weight: bold; border-radius: 4px; padding: 4px 8px;"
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

