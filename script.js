// ============================================================================
// AGENT MON — COGNITIVE ENGINE v2.0 (GEMINI-STYLE MEMORY, RAG & ROUTING)
// Drop-in replacement for script.js (100% compatible with existing HTML & CSS)
// ============================================================================

// --- 1. VERIFIED MONAD KNOWLEDGE BASE (Used for RAG Injection & Offline Fallback) ---
const MONAD_KNOWLEDGE_BASE = Object.freeze([
  {
    id: "core",
    triggers: ["what is monad", "about monad", "monad blockchain", "monad layer 1", "monad l1"],
    fact: "Monad is a high-performance, 100% EVM bytecode-compatible Layer 1 blockchain designed for ~10,000 TPS, sub-second finality (~300ms–400ms block times, ~600ms–800ms finality), and near-zero gas fees. Mainnet launched on November 24, 2025 (Chain ID: 143, Public RPC: rpc.monad.xyz)."
  },
  {
    id: "tps",
    triggers: ["tps", "throughput", "speed", "fast", "latency", "block time", "finality"],
    fact: "Monad targets 10,000+ transactions per second (TPS) with sub-second block times and single-slot/sub-second finality by combining Optimistic Parallel Execution, Asynchronous Execution, MonadBFT, and MonadDB."
  },
  {
    id: "parallel_evm",
    triggers: ["parallel evm", "parallel execution", "optimistic execution", "simultaneous"],
    fact: "Monad uses Optimistic Parallel Execution: independent transactions execute concurrently across cores. If a state dependency conflict occurs between two transactions, only the conflicting transaction is re-executed with updated state, preserving strict serial equivalence and full EVM compatibility."
  },
  {
    id: "async_execution",
    triggers: ["async", "asynchronous", "deferred execution", "pipelining"],
    fact: "Asynchronous Execution decouples consensus from execution: nodes agree on the official ordering of transactions first via MonadBFT, then execute them in parallel immediately afterward, giving execution the full block time budget."
  },
  {
    id: "monadbft",
    triggers: ["monadbft", "consensus", "hotstuff", "validator", "bft"],
    fact: "MonadBFT is Monad's custom Byzantine Fault Tolerant consensus protocol derived from HotStuff. It uses pipelined communication with linear overhead to reach rapid, sub-second finality across a decentralized validator set."
  },
  {
    id: "monaddb",
    triggers: ["monaddb", "database", "storage", "state", "ssd", "trie", "merkle"],
    fact: "MonadDB is a custom asynchronous state database built specifically for blockchain Patricia Trie storage on SSDs, eliminating disk I/O bottlenecks so parallel execution can read and write state at high speed without requiring massive RAM."
  },
  {
    id: "founders",
    triggers: ["founder", "founders", "team", "keone", "james", "eunice", "who built monad", "monad labs"],
    fact: "Monad was founded by Keone Hon (CEO, formerly 8 years at Jump Trading), James Hunsaker (CTO, ultra-low-latency trading systems architect at Jump Trading), and Eunice Giarta (COO, fintech and enterprise systems leader)."
  },
  {
    id: "token",
    triggers: ["token", "mon ", "monad token", "ticker", "gas", "staking", "tokenomics"],
    fact: "MON is the native utility, gas, staking, and governance token of the Monad network (initial supply 100B MON; validator block rewards with partial fee burning)."
  },
  {
    id: "mainnet",
    triggers: ["mainnet", "testnet", "live", "launch", "rpc", "chain id"],
    fact: "Monad Mainnet went live on November 24, 2025 (Chain ID: 143, RPC: rpc.monad.xyz). A public testnet continues running alongside Mainnet for developers."
  },
  {
    id: "nads",
    triggers: ["nads", "gmonad", "community", "culture"],
    fact: "The 'Nads' are Monad's core community of builders, researchers, and believers. 'gmonad' is the signature community greeting."
  }
]);

// --- 2. CONFIGURATION & API KEYS ---
// NOTE (Security Audit): Client-side Base64 keys can be decoded in DevTools.
// For production on Vercel, move the AI fetch to a serverless route (/api/chat.js)
// using process.env.POLLINATIONS_API_KEY.
const _0x1a = "c2tfZ3lKdTJIWjlpUjRLZlpYZTNJbjc1Z3M1ZmhHeTBPRjU=";
const _cg = "WU9VUl9DT0lOR0VDS09fQVBJX0tFWV9IRVJF";

const AI_CONFIG = Object.freeze({
  endpoint: "https://gen.pollinations.ai/v1/chat/completions",
  model: "openai",          // Pollinations OpenAI-compatible routing alias
  temperature: 0.7,
  maxTokens: 700,
  timeoutMs: 25000,
  maxRetries: 1,
  maxHistoryMessages: 16,   // Active sliding window sent to the LLM
  maxHistoryChars: 12000    // Approximate token budget safeguard (~3,000 tokens)
});

const STORAGE_KEYS = Object.freeze({
  messages: "agentMon_memory_v2",
  profile: "agentMon_profile_v2",
  summary: "agentMon_summary_v2",
  legacyHtml: "monadChatHistory"
});

const DEFAULT_GREETING =
  "gmonad! 💜 Agent Mon online (v2.0 Cognitive Engine). I remember our conversation context, track live crypto prices, and know Monad's architecture inside out. What would you like to explore?";

let isTyping = false;

// --- 3. GEMINI-STYLE PERSISTENT MEMORY & CONTEXT ENGINE ---
const MemoryEngine = {
  messages: [],   // [{ role: 'user'|'assistant', content: string, ts: number }]
  profile: {},    // Extracted user facts: { name, role, interests: [] }
  summary: "",    // Compressed digest of pruned older turns

  init() {
    try {
      const savedMsgs = localStorage.getItem(STORAGE_KEYS.messages);
      const savedProfile = localStorage.getItem(STORAGE_KEYS.profile);
      const savedSummary = localStorage.getItem(STORAGE_KEYS.summary);

      this.messages = savedMsgs ? JSON.parse(savedMsgs) : [];
      this.profile = savedProfile ? JSON.parse(savedProfile) : {};
      this.summary = savedSummary || "";

      if (!Array.isArray(this.messages)) this.messages = [];
      // Clean up legacy raw-HTML storage key to avoid stale bloat
      localStorage.removeItem(STORAGE_KEYS.legacyHtml);
    } catch (e) {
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
    } catch (e) {
      // If storage quota is exceeded, trim oldest messages and retry
      if (this.messages.length > 10) {
        this.messages = this.messages.slice(-10);
        try {
          localStorage.setItem(STORAGE_KEYS.messages, JSON.stringify(this.messages));
        } catch (_) {}
      }
    }
  },

  addMessage(role, content) {
    if (!content || !content.trim()) return;
    this.messages.push({
      role,
      content: content.trim(),
      ts: Date.now()
    });

    if (role === "user") {
      this.extractUserFacts(content);
    }

    // Compress older turns into rolling summary if history exceeds 40 messages
    if (this.messages.length > 40) {
      const evicted = this.messages.splice(0, this.messages.length - 30);
      this.updateRollingSummary(evicted);
    }

    this.save();
  },

  // Lightweight client-side semantic memory extractor (remembers user details across turns)
  extractUserFacts(text) {
    const nameMatch = text.match(/\b(?:my name is|call me|i am|i'm)\s+([A-Z][a-zA-Z]{1,20})\b/i);
    if (nameMatch) {
      const candidate = nameMatch[1];
      const stopWords = new Set([
        "asking", "looking", "trying", "wondering", "curious", "here",
        "good", "fine", "great", "ready", "confused", "new", "building", "testing"
      ]);
      if (!stopWords.has(candidate.toLowerCase())) {
        this.profile.name = candidate;
      }
    }

    const projectMatch = text.match(/\b(?:i am building|i'm building|working on|developing)\s+([^.!?\n]{3,60})/i);
    if (projectMatch) {
      this.profile.currentProject = projectMatch[1].trim();
    }
  },

  // Compresses evicted turns into a compact context digest so long chats retain continuity
  updateRollingSummary(evictedMessages) {
    const userTopics = evictedMessages
      .filter((m) => m.role === "user")
      .map((m) => m.content.slice(0, 80))
      .slice(-5);

    if (userTopics.length > 0) {
      const digest = "Earlier topics discussed: " + userTopics.join(" | ");
      this.summary = (this.summary ? this.summary + " ; " : "") + digest;
      // Cap summary size
      if (this.summary.length > 600) {
        this.summary = this.summary.slice(-600);
      }
    }
  },

  // Builds token-budgeted sliding window of recent conversation for LLM API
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
      localStorage.removeItem(STORAGE_KEYS.legacyHtml);
    } catch (e) {}
  }
};

// --- 4. SEMANTIC RAG & LIVE DATA TOOLS ---

// Retrieves verified Monad facts relevant to the user's message (injected into LLM context)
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

// Strict greeting detector (ONLY fires on standalone greetings, never hijacks real questions)
function matchPureGreeting(query) {
  const clean = query.trim().toLowerCase();
  if (/^(gmonad|gm)[!?.💜\s]*$/.test(clean)) {
    const nameSuffix = MemoryEngine.profile.name ? `, ${MemoryEngine.profile.name}` : "";
    return `gmonad${nameSuffix}! 💜 Blocks are humming at sub-second finality. What's on your mind today?`;
  }
  if (/^(hi|hello|hey|yo|sup)[!?.💜\s]*$/.test(clean)) {
    const nameSuffix = MemoryEngine.profile.name ? `, ${MemoryEngine.profile.name}` : "";
    return `gmonad${nameSuffix}! 💜 Ready when you are—ask me about Monad, crypto markets, code, or anything else.`;
  }
  return null;
}

// Smart Crypto Price Tool (CoinGecko) — returns structured live market data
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
  usdt: "tether"
});

function detectCryptoQuery(query) {
  const q = query.toLowerCase();
  if (!/\b(price|worth|cost|trading at|market|usd|how much is)\b/.test(q)) {
    return null;
  }

  // Strip punctuation and scan tokens against known coin aliases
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
    // Only attach CoinGecko header if a real key (not placeholder) is configured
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
      const priceStr = entry.usd < 1
        ? `$${entry.usd.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`
        : `$${entry.usd.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
      const changeStr = typeof entry.usd_24h_change === "number"
        ? ` (${entry.usd_24h_change >= 0 ? "+" : ""}${entry.usd_24h_change.toFixed(2)}% 24h)`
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

// --- 5. GEMINI-STYLE DYNAMIC SYSTEM PROMPT BUILDER ---
function buildDynamicSystemPrompt(ragFacts, liveMarketData) {
  const nowStr = new Date().toLocaleString("en-US", {
    weekday: "short",
    year: "numeric",
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit"
  });

  const sections = [
    "You are Agent Mon, an intelligent, context-aware AI assistant native to the Monad blockchain ecosystem.",
    "CORE BEHAVIOR (Gemini-style reasoning & adaptability):",
    "- Maintain full conversational continuity: carefully read the prior chat history, resolve follow-ups ('it', 'that', 'explain more', 'why?'), and remember facts the user shared.",
    "- Match depth to the query: give crisp, direct answers for simple questions, and clear, structured breakdowns (with short bullet points or numbered steps when helpful) for technical, analytical, or multi-part questions.",
    "- Be candid, accurate, and insightful. Never fabricate live data or pretend to know something you don't.",
    "- Use plain readable text (avoid raw HTML tags). Keep tone confident, sharp, and helpful with subtle Monad-native wit when appropriate.",
    `CURRENT LOCAL TIME: ${nowStr}`
  ];

  // Inject remembered user profile facts
  const profileNotes = [];
  if (MemoryEngine.profile.name) profileNotes.push(`User's name: ${MemoryEngine.profile.name}`);
  if (MemoryEngine.profile.currentProject) profileNotes.push(`User's active project: ${MemoryEngine.profile.currentProject}`);
  if (profileNotes.length > 0) {
    sections.push("REMEMBERED USER CONTEXT:\n- " + profileNotes.join("\n- "));
  }

  // Inject compressed long-term summary if conversation was pruned
  if (MemoryEngine.summary) {
    sections.push("EARLIER CONVERSATION DIGEST:\n" + MemoryEngine.summary);
  }

  // Inject verified Monad RAG facts
  if (ragFacts.length > 0) {
    sections.push(
      "VERIFIED MONAD KNOWLEDGE (Prioritize these facts in your answer):\n- " +
      ragFacts.join("\n- ")
    );
  }

  // Inject live market price data
  if (liveMarketData) {
    sections.push(
      `LIVE MARKET DATA (Fetched right now): ${liveMarketData.formatted}. Cite this directly if relevant to the user's question.`
    );
  }

  return sections.join("\n\n");
}

// --- 6. RESILIENT LLM COMPLETION ENGINE (WITH RETRY & TIMEOUT) ---
async function queryLLMEngine(systemPrompt, conversationMessages) {
  const payload = {
    model: AI_CONFIG.model,
    temperature: AI_CONFIG.temperature,
    max_tokens: AI_CONFIG.maxTokens,
    messages: [
      { role: "system", content: systemPrompt },
      ...conversationMessages
    ]
  };

  let lastError = null;

  for (let attempt = 0; attempt <= AI_CONFIG.maxRetries; attempt++) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), AI_CONFIG.timeoutMs);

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
          return content.trim();
        }
        throw new Error("Empty LLM payload");
      }

      // Retry only on transient rate-limit or server errors
      if ((response.status === 429 || response.status >= 500) && attempt < AI_CONFIG.maxRetries) {
        await new Promise((r) => setTimeout(r, 900 * (attempt + 1)));
        continue;
      }

      lastError = new Error(`HTTP ${response.status}`);
      break;
    } catch (err) {
      clearTimeout(timer);
      lastError = err;
      if (attempt < AI_CONFIG.maxRetries) {
        await new Promise((r) => setTimeout(r, 800));
        continue;
      }
    }
  }

  throw lastError || new Error("Network failure");
}

// Smart Offline / Error Fallback (uses RAG facts or live price if LLM is unreachable)
function buildIntelligentFallback(ragFacts, liveMarketData, error) {
  if (liveMarketData) {
    return `Live market check: ${liveMarketData.formatted} 📈\n(Note: AI neural link is momentarily congested, so I served direct CoinGecko telemetry.)`;
  }
  if (ragFacts.length > 0) {
    return `${ragFacts[0]}\n\n(Served from local Monad memory cache while the AI upstream reconnects.)`;
  }
  const isTimeout = error && error.name === "AbortError";
  return isTimeout
    ? "Request timed out while syncing with the AI node. Please try again—your conversation history is safely preserved."
    : "Upstream neural link is temporarily unavailable. Check your connection and retry—your chat context is still saved.";
}

// --- 7. UI RENDERING & ADAPTIVE TYPEWRITER ---
function scrollToBottom() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;
  requestAnimationFrame(() => {
    chatBox.scrollTop = chatBox.scrollHeight;
  });
}

function appendBubble(role, text) {
  const chatBox = document.getElementById("monad-chat-box");
  const row = document.createElement("div");
  row.className = "monad-msg-row";
  const bubble = document.createElement("span");
  bubble.className = role === "user" ? "monad-user-bubble" : "monad-bot-bubble";
  bubble.textContent = text;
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

// Adaptive typewriter: smooth for short replies, fast chunking for longer LLM outputs
function typeWriterEffect(element, text, index, callback) {
  if (document.hidden) {
    element.textContent = text;
    scrollToBottom();
    if (callback) callback();
    return;
  }

  if (index < text.length) {
    // Dynamically scale chunk size so long intelligent responses never feel sluggish
    const step = text.length > 400 ? 4 : text.length > 180 ? 2 : 1;
    element.textContent += text.slice(index, index + step);
    scrollToBottom();
    setTimeout(() => typeWriterEffect(element, text, index + step, callback), 10);
  } else if (callback) {
    callback();
  }
}

function renderSavedHistory() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;

  if (MemoryEngine.messages.length > 0) {
    chatBox.innerHTML = "";
    for (const msg of MemoryEngine.messages) {
      appendBubble(msg.role, msg.content);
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
    "EVM state & conversational memory reset. Ready for a fresh thread.",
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

  // Keep raw text (no manual HTML escaping—textContent is already XSS-safe)
  const userVal = inputField.value.trim().substring(0, 1500);
  if (!userVal) return;

  // Render user bubble & commit to persistent memory
  appendBubble("user", userVal);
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

  let reply = "";

  // Path A: Ultra-fast response ONLY for standalone greetings (still saved in memory)
  const greetingReply = matchPureGreeting(userVal);
  if (greetingReply) {
    reply = greetingReply;
  } else {
    // Path B: Full Cognitive Pipeline (RAG + Live Crypto Tool + Multi-Turn LLM Memory)
    const ragFacts = retrieveMonadContext(userVal);
    const cryptoTarget = detectCryptoQuery(userVal);

    let liveMarketData = null;
    if (cryptoTarget) {
      typingDiv.innerHTML = `<span class="monad-bot-bubble typing-indicator">> syncing ${cryptoTarget.symbol} market feed...</span>`;
      liveMarketData = await fetchLiveCryptoPrice(cryptoTarget);
    }

    const systemPrompt = buildDynamicSystemPrompt(ragFacts, liveMarketData);
    const contextWindow = MemoryEngine.getContextWindow();

    try {
      reply = await queryLLMEngine(systemPrompt, contextWindow);
    } catch (error) {
      reply = buildIntelligentFallback(ragFacts, liveMarketData, error);
    }
  }

  // Commit assistant response to persistent memory
  MemoryEngine.addMessage("assistant", reply);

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
    "%c AGENT MON · COGNITIVE ENGINE v2.0 ",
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

  // Handle direct load or refresh on #chat URL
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

