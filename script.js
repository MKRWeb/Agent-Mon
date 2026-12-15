// ============================================================================
// AGENT MON — COGNITIVE ENGINE v6.5 (LIVE INFOBOX RAG + GEMINI-STYLE VOICE)
// Features:
// 1. Agentic Multilingual Search Planner + Live Wikipedia Infoboxes + News + Crypto + Weather
// 2. Gemini Live-Style Hands-Free Voice Mode (Orb, Live Captions, Barge-In, EN/BN Auto-TTS)
// 3. Inline Voice Dictation + Auto-Speak Toggle in Standard Chat
// 4. Persistent Multi-Turn Memory + Safe Rich-Text Rendering
// ============================================================================

// --- 1. VERIFIED MONAD KNOWLEDGE BASE ---
const MONAD_KNOWLEDGE_BASE = Object.freeze([
  {
    id: "core",
    triggers: ["what is monad", "about monad", "monad blockchain", "monad layer 1", "monad l1", "explain monad"],
    fact: "Monad is a high-performance, 100% EVM bytecode-compatible Layer 1 blockchain engineered for ~10,000 TPS, sub-second finality (~300ms–400ms block times), and near-zero gas fees. Mainnet launched on November 24, 2025 (Chain ID: 143, Public RPC: rpc.monad.xyz)."
  },
  {
    id: "tps",
    triggers: ["tps", "throughput", "speed", "latency", "block time", "finality"],
    fact: "Monad achieves 10,000+ TPS with sub-second block times and rapid finality via Optimistic Parallel Execution, Asynchronous Execution, MonadBFT, and MonadDB."
  },
  {
    id: "parallel_evm",
    triggers: ["parallel evm", "parallel execution", "optimistic execution"],
    fact: "Monad uses Optimistic Parallel Execution: independent transactions run concurrently across CPU cores, and conflicting transactions re-execute with updated state to preserve exact serial EVM equivalence."
  },
  {
    id: "async_execution",
    triggers: ["async", "asynchronous", "deferred execution", "pipelining"],
    fact: "Asynchronous Execution decouples consensus from execution: validators agree on transaction order via MonadBFT first, then execute blocks immediately afterward."
  },
  {
    id: "monadbft",
    triggers: ["monadbft", "consensus", "hotstuff", "validator", "bft"],
    fact: "MonadBFT is Monad's pipelined Byzantine Fault Tolerant consensus protocol (derived from HotStuff) with linear communication overhead and sub-second finality."
  },
  {
    id: "monaddb",
    triggers: ["monaddb", "database", "storage", "state", "ssd", "trie"],
    fact: "MonadDB is a custom asynchronous state database designed natively for Patricia Trie storage directly on SSDs."
  },
  {
    id: "founders",
    triggers: ["founder", "founders", "keone", "james", "eunice", "monad labs"],
    fact: "Monad was founded by Keone Hon (CEO), James Hunsaker (CTO), and Eunice Giarta (COO)."
  },
  {
    id: "token",
    triggers: ["token", "mon ", "monad token", "ticker", "gas", "staking"],
    fact: "MON is the native gas, staking, and governance token of the Monad network (100B initial supply)."
  },
  {
    id: "mainnet",
    triggers: ["mainnet", "testnet", "rpc", "chain id"],
    fact: "Monad Mainnet launched on November 24, 2025 (Chain ID: 143, RPC: rpc.monad.xyz)."
  }
]);

// --- 2. CONFIGURATION ---
const _0x1a = "c2tfZ3lKdTJIWjlpUjRLZlpYZTNJbjc1Z3M1ZmhHeTBPRjU=";
const _cg = "WU9VUl9DT0lOR0VDS09fQVBJX0tFWV9IRVJF";

const AI_CONFIG = Object.freeze({
  endpoint: "https://gen.pollinations.ai/v1/chat/completions",
  primaryModel: "openai",
  timeoutMs: 28000,
  plannerTimeoutMs: 8500,
  maxHistoryMessages: 20,
  maxHistoryChars: 14500
});

const STORAGE_KEYS = Object.freeze({
  messages: "agentMon_memory_v6",
  profile: "agentMon_profile_v6",
  summary: "agentMon_summary_v6",
  ttsEnabled: "agentMon_tts_enabled",
  voiceLang: "agentMon_voice_lang",
  legacyV5: "agentMon_memory_v5",
  legacyHtml: "monadChatHistory"
});

const DEFAULT_GREETING =
  "gmonad! 💜 Agent Mon v6.5 online. Type, tap the mic to dictate, or launch Live Voice Mode for a hands-free Gemini-style conversation.";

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
        localStorage.getItem(STORAGE_KEYS.legacyV5);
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
        "good", "fine", "great", "ready", "confused", "new", "building", "testing"
      ]);
      if (!stopWords.has(candidate.toLowerCase())) this.profile.name = candidate;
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
      localStorage.removeItem(STORAGE_KEYS.legacyV5);
      localStorage.removeItem(STORAGE_KEYS.legacyHtml);
    } catch (_) {}
  }
};

// --- 4. GEMINI-STYLE VOICE ENGINE (STT + NATURAL TTS + LIVE HANDS-FREE MODE) ---
const VoiceEngine = {
  recognition: null,
  supportedSTT: false,
  supportedTTS: "speechSynthesis" in window,
  isDictating: false,
  isLiveActive: false,
  isMuted: false,
  isSpeaking: false,
  autoSpeakChat: false,
  lang: "en-US", // Toggles between "en-US" and "bn-BD"
  voices: [],
  liveSilenceTimer: null,
  pendingTranscript: "",

  init() {
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    this.supportedSTT = Boolean(SpeechRec);

    try {
      this.autoSpeakChat = localStorage.getItem(STORAGE_KEYS.ttsEnabled) === "true";
      const savedLang = localStorage.getItem(STORAGE_KEYS.voiceLang);
      if (savedLang === "bn-BD" || savedLang === "en-US") this.lang = savedLang;
    } catch (_) {}

    if (this.supportedTTS) {
      const loadVoices = () => { this.voices = window.speechSynthesis.getVoices() || []; };
      loadVoices();
      window.speechSynthesis.onvoiceschanged = loadVoices;
    }

    this.syncUI();
  },

  // Primes mobile browser audio context on user gesture
  unlockAudio() {
    if (!this.supportedTTS) return;
    try {
      const silent = new SpeechSynthesisUtterance("");
      silent.volume = 0;
      window.speechSynthesis.speak(silent);
    } catch (_) {}
  },

  syncUI() {
    const ttsBtn = document.getElementById("voice-tts-toggle");
    if (ttsBtn) {
      ttsBtn.textContent = this.autoSpeakChat ? "🔊" : "🔇";
      ttsBtn.classList.toggle("active-tts", this.autoSpeakChat);
    }
    const langBtn = document.getElementById("voice-lang-btn");
    if (langBtn) {
      langBtn.textContent = this.lang === "bn-BD" ? "বাংলা (BN)" : "English (EN)";
    }
  },

  toggleAutoSpeak() {
    this.unlockAudio();
    this.autoSpeakChat = !this.autoSpeakChat;
    if (!this.autoSpeakChat) this.stopSpeaking();
    try { localStorage.setItem(STORAGE_KEYS.ttsEnabled, String(this.autoSpeakChat)); } catch (_) {}
    this.syncUI();
  },

  toggleLanguage() {
    this.lang = this.lang === "en-US" ? "bn-BD" : "en-US";
    try { localStorage.setItem(STORAGE_KEYS.voiceLang, this.lang); } catch (_) {}
    this.syncUI();
    if (this.isLiveActive && !this.isMuted && !this.isSpeaking) {
      this.stopRecognition();
      setTimeout(() => this.startLiveListening(), 200);
    }
  },

  setLiveVisual(state, statusText, captionText) {
    const orbWrap = document.getElementById("voice-orb-container");
    const statusEl = document.getElementById("voice-status-text");
    const captionEl = document.getElementById("voice-live-caption");

    if (orbWrap) {
      orbWrap.classList.remove("state-idle", "state-listening", "state-thinking", "state-speaking", "state-muted");
      orbWrap.classList.add(`state-${state}`);
    }
    if (statusEl && statusText !== undefined) statusEl.textContent = statusText;
    if (captionEl && captionText !== undefined) captionEl.textContent = captionText;
  },

  // Strips markdown/symbols so TTS sounds clean and conversational
  cleanForSpeech(text) {
    return text
      .replace(/```[\s\S]*?```/g, " code snippet ")
      .replace(/`([^`]+)`/g, "$1")
      .replace(/\*\*([^*]+)\*\*/g, "$1")
      .replace(/[*_~#>•]/g, " ")
      .replace(/https?:\/\/\S+/g, "")
      .replace(/[\u{1F300}-\u{1FAFF}]/gu, "")
      .replace(/\s+/g, " ")
      .trim();
  },

  // Selects best available neural/Google voice matching the reply's script (Bangla vs English)
  pickBestVoice(text) {
    if (!this.voices.length && this.supportedTTS) {
      this.voices = window.speechSynthesis.getVoices() || [];
    }
    const hasBangla = /[\u0980-\u09FF]/.test(text);
    const targetPrefix = hasBangla ? "bn" : "en";
    const matching = this.voices.filter((v) => v.lang && v.lang.toLowerCase().startsWith(targetPrefix));

    if (!matching.length) return null;
    return (
      matching.find((v) => /google|natural|neural|samantha|aria|jenny|guy/i.test(v.name)) ||
      matching[0]
    );
  },

  stopSpeaking() {
    if (!this.supportedTTS) return;
    try { window.speechSynthesis.cancel(); } catch (_) {}
    this.isSpeaking = false;
  },

  // Speaks response naturally in sentence chunks (prevents Chrome's 15-second TTS cutoff bug)
  speak(text, onDone) {
    if (!this.supportedTTS) {
      if (onDone) onDone();
      return;
    }

    const cleaned = this.cleanForSpeech(text);
    if (!cleaned) {
      if (onDone) onDone();
      return;
    }

    this.stopSpeaking();
    this.isSpeaking = true;

    // Split into natural sentence chunks <= 180 chars
    const rawChunks = cleaned.match(/[^.!?।\n]+[.!?।]?/g) || [cleaned];
    const chunks = [];
    for (const c of rawChunks) {
      const trimmed = c.trim();
      if (trimmed) chunks.push(trimmed);
    }

    const voice = this.pickBestVoice(cleaned);
    const isBangla = /[\u0980-\u09FF]/.test(cleaned);
    let idx = 0;

    const speakNext = () => {
      if (!this.isSpeaking || idx >= chunks.length) {
        this.isSpeaking = false;
        if (onDone) onDone();
        return;
      }

      const utter = new SpeechSynthesisUtterance(chunks[idx]);
      if (voice) utter.voice = voice;
      utter.lang = voice ? voice.lang : (isBangla ? "bn-BD" : "en-US");
      utter.rate = isBangla ? 1.0 : 1.04;
      utter.pitch = 1.0;

      utter.onend = () => {
        idx++;
        speakNext();
      };
      utter.onerror = () => {
        this.isSpeaking = false;
        if (onDone) onDone();
      };

      window.speechSynthesis.speak(utter);
    };

    speakNext();
  },

  stopRecognition() {
    clearTimeout(this.liveSilenceTimer);
    if (this.recognition) {
      try {
        this.recognition.onresult = null;
        this.recognition.onend = null;
        this.recognition.onerror = null;
        this.recognition.stop();
      } catch (_) {}
      this.recognition = null;
    }
    this.isDictating = false;
    const micBtn = document.getElementById("monad-mic-btn");
    if (micBtn) micBtn.classList.remove("recording");
  },

  // --- MODE A: INLINE DICTATION (Standard Chat Mic Button) ---
  toggleDictation() {
    if (!this.supportedSTT) {
      alert("Voice input requires Chrome, Edge, or Safari with Speech Recognition support.");
      return;
    }
    this.unlockAudio();

    if (this.isDictating) {
      this.stopRecognition();
      return;
    }

    this.stopSpeaking();
    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = this.lang;
    rec.interimResults = true;
    rec.continuous = false;

    const inputField = document.getElementById("monad-input-text");
    const micBtn = document.getElementById("monad-mic-btn");
    this.recognition = rec;
    this.isDictating = true;
    if (micBtn) micBtn.classList.add("recording");

    let finalStr = "";

    rec.onresult = (event) => {
      let interim = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const transcript = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalStr += transcript + " ";
        else interim += transcript;
      }
      if (inputField) inputField.value = (finalStr + interim).trim();
    };

    rec.onend = () => {
      this.stopRecognition();
      if (inputField && inputField.value.trim()) {
        handleChat({ fromVoice: true });
      }
    };

    rec.onerror = () => {
      this.stopRecognition();
    };

    try { rec.start(); } catch (_) { this.stopRecognition(); }
  },

  // --- MODE B: GEMINI LIVE HANDS-FREE OVERLAY ---
  openLiveMode() {
    if (!this.supportedSTT) {
      alert("Live Voice Mode requires a browser with Web Speech API support (Chrome / Edge / Safari).");
      return;
    }
    this.unlockAudio();
    this.stopRecognition();
    this.stopSpeaking();

    this.isLiveActive = true;
    this.isMuted = false;
    const overlay = document.getElementById("monad-voice-overlay");
    const muteBtn = document.getElementById("voice-mute-btn");
    if (overlay) {
      overlay.classList.remove("hidden-voice");
      overlay.classList.add("active-voice");
      overlay.setAttribute("aria-hidden", "false");
    }
    if (muteBtn) muteBtn.classList.remove("muted");

    this.startLiveListening();
  },

  closeLiveMode() {
    this.isLiveActive = false;
    this.isMuted = false;
    this.stopRecognition();
    this.stopSpeaking();

    const overlay = document.getElementById("monad-voice-overlay");
    if (overlay) {
      overlay.classList.remove("active-voice");
      overlay.classList.add("hidden-voice");
      overlay.setAttribute("aria-hidden", "true");
    }
  },

  toggleLiveMute() {
    if (!this.isLiveActive) return;
    this.isMuted = !this.isMuted;
    const muteBtn = document.getElementById("voice-mute-btn");
    if (muteBtn) muteBtn.classList.toggle("muted", this.isMuted);

    if (this.isMuted) {
      this.stopRecognition();
      this.stopSpeaking();
      this.setLiveVisual("muted", "Muted", "Tap the mic button to resume.");
    } else {
      this.startLiveListening();
    }
  },

  // Barge-in: tapping the orb while speaking immediately interrupts and listens
  handleOrbTap() {
    if (!this.isLiveActive) return;
    if (this.isMuted) {
      this.toggleLiveMute();
      return;
    }
    if (this.isSpeaking) {
      this.stopSpeaking();
      this.startLiveListening();
    } else if (!isTyping) {
      this.stopRecognition();
      this.startLiveListening();
    }
  },

  startLiveListening() {
    if (!this.isLiveActive || this.isMuted || isTyping) return;

    this.stopRecognition();
    this.pendingTranscript = "";
    this.setLiveVisual("listening", "Listening...", "Speak naturally — tap orb to interrupt.");

    const SpeechRec = window.SpeechRecognition || window.webkitSpeechRecognition;
    const rec = new SpeechRec();
    rec.lang = this.lang;
    rec.interimResults = true;
    rec.continuous = false;
    this.recognition = rec;

    rec.onresult = (event) => {
      let interim = "";
      let finalChunk = "";
      for (let i = event.resultIndex; i < event.results.length; i++) {
        const t = event.results[i][0].transcript;
        if (event.results[i].isFinal) finalChunk += t + " ";
        else interim += t;
      }
      if (finalChunk) this.pendingTranscript += finalChunk;
      const preview = (this.pendingTranscript + interim).trim();
      if (preview) this.setLiveVisual("listening", "Listening...", preview);
    };

    rec.onend = async () => {
      this.recognition = null;
      if (!this.isLiveActive || this.isMuted) return;

      const spoken = this.pendingTranscript.trim();
      if (spoken) {
        this.setLiveVisual("thinking", "Thinking...", spoken);
        const reply = await handleChat({ fromLive: true, overrideText: spoken });
        if (this.isLiveActive && !this.isMuted && reply) {
          this.setLiveVisual("speaking", "Speaking...", reply.slice(0, 220) + (reply.length > 220 ? "..." : ""));
          this.speak(reply, () => {
            if (this.isLiveActive && !this.isMuted) {
              setTimeout(() => this.startLiveListening(), 250);
            }
          });
        }
      } else {
        // Auto-restart listening smoothly if silence ended the session
        setTimeout(() => this.startLiveListening(), 300);
      }
    };

    rec.onerror = (e) => {
      this.recognition = null;
      if (!this.isLiveActive || this.isMuted) return;
      if (e.error === "not-allowed") {
        this.setLiveVisual("muted", "Mic Blocked", "Please allow microphone permission in your browser.");
        this.isMuted = true;
      } else {
        setTimeout(() => this.startLiveListening(), 500);
      }
    };

    try { rec.start(); } catch (_) {}
  }
};

// --- 5. STEP 1: AGENTIC MULTILINGUAL SEARCH PLANNER ---
function isPureCasualChitchat(text) {
  const clean = text.trim().toLowerCase();
  const words = clean.split(/\s+/).filter(Boolean).length;
  return (
    words <= 3 &&
    /^(gmonad|gm|hi|hello|hey|yo|sup|thanks|thank you|ok|okay|cool|nice|lol|haha|bye|gn|assalamu alaikum|salam|kemon acho|ki obostha)[!?.💜\s]*$/.test(clean)
  );
}

async function planSearchWithLLM(userQuery, recentMessages) {
  if (isPureCasualChitchat(userQuery)) {
    return { needsWeb: false, wikiQuery: "", newsQuery: "", cryptoId: null, city: null, isoDate: null, isFuture: false };
  }

  const today = new Date().toISOString().slice(0, 10);
  const historySnippet = recentMessages
    .slice(-4)
    .map((m) => `${m.role}: ${m.content.slice(0, 180)}`)
    .join("\n");

  const plannerPrompt = [
    `Today is ${today}. You are a precise search query planner.`,
    "Given the recent chat and the latest user message (which may be English, Bangla, Banglish, or a follow-up), output ONLY raw valid JSON:",
    `{"needsWeb": boolean, "wikiQuery": "exact English Wikipedia article title/topic (e.g. 'Prime Minister of Bangladesh', 'President of the United States', 'OpenAI')", "newsQuery": "short English news search keywords (max 6 words)", "cryptoId": "coingecko coin id like bitcoin/ethereum/solana/monad or null", "city": "city name if asking weather else null", "isoDate": "YYYY-MM-DD if asking about a specific past date else null", "isFuture": boolean}`,
    "Set needsWeb=true for ANY factual, political, leader/PM/president, news, sports, tech, company, historical, or prediction question.",
    "Output ONLY raw JSON. No markdown, no commentary."
  ].join("\n");

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_CONFIG.plannerTimeoutMs);

  try {
    const res = await fetch(AI_CONFIG.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + atob(_0x1a)
      },
      body: JSON.stringify({
        model: AI_CONFIG.primaryModel,
        temperature: 0,
        max_tokens: 180,
        messages: [
          { role: "system", content: plannerPrompt },
          { role: "user", content: `RECENT CHAT:\n${historySnippet}\n\nLATEST USER MESSAGE:\n${userQuery}` }
        ]
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      const raw = data?.choices?.[0]?.message?.content || "";
      const jsonMatch = raw.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        const parsed = JSON.parse(jsonMatch[0]);
        return {
          needsWeb: Boolean(parsed.needsWeb),
          wikiQuery: typeof parsed.wikiQuery === "string" ? parsed.wikiQuery.trim() : "",
          newsQuery: typeof parsed.newsQuery === "string" ? parsed.newsQuery.trim() : "",
          cryptoId: typeof parsed.cryptoId === "string" && parsed.cryptoId !== "null" ? parsed.cryptoId.toLowerCase() : null,
          city: typeof parsed.city === "string" && parsed.city !== "null" ? parsed.city.trim() : null,
          isoDate: typeof parsed.isoDate === "string" && /^\d{4}-\d{2}-\d{2}$/.test(parsed.isoDate) ? parsed.isoDate : null,
          isFuture: Boolean(parsed.isFuture)
        };
      }
    }
  } catch (_) {
    clearTimeout(timer);
  }

  return {
    needsWeb: true,
    wikiQuery: userQuery.slice(0, 70),
    newsQuery: userQuery.slice(0, 70),
    cryptoId: null,
    city: null,
    isoDate: null,
    isFuture: /\b(predict|forecast|future|upcoming|2027|2028|2029|2030)\b/i.test(userQuery)
  };
}

// --- 6. STEP 2: LIVE WIKIPEDIA INFOBOX + NEWS + CRYPTO + WEATHER EXTRACTORS ---
async function fetchJsonWithTimeout(url, options = {}, timeoutMs = 8000) {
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

function extractCleanInfobox(wikitext) {
  if (!wikitext || typeof wikitext !== "string") return "";
  const lines = wikitext.split("\n");
  const facts = [];

  const priorityKeyRegex = /^\|\s*(incumbent|incumbentsince|acting|leader_title\d*|leader_name\d*|head_of_government|prime_minister|president|chief_adviser|chancellor|monarch|officeholder|ceo|key_people|founder|founders|latest_release_version|latest_release_date|population_estimate|gdp_nominal|status|successor|predecessor|appointer|term_start)\s*=\s*(.+)$/i;

  for (const rawLine of lines) {
    const m = rawLine.match(priorityKeyRegex);
    if (!m) continue;
    const key = m[1].trim();
    let val = m[2].trim();

    val = val
      .replace(/<!--[\s\S]*?-->/g, "")
      .replace(/<ref[^>]*>[\s\S]*?<\/ref>/gi, "")
      .replace(/<ref[^/>]*\/>/gi, "")
      .replace(/<br\s*\/?>/gi, ", ")
      .replace(/<[^>]+>/g, "")
      .replace(/\[\[(?:[^|\]]*\|)?([^\]]+)\]\]/g, "$1")
      .replace(/\{\{(?:nowrap|small|plainlist|ubl|unbulleted list|hlist)\|([^}]+)\}\}/gi, "$1")
      .replace(/\{\{start date[^|]*\|(\d{4})\|(\d{1,2})\|(\d{1,2})[^}]*\}\}/gi, "$1-$2-$3")
      .replace(/\{\{[^}]+\}\}/g, "")
      .replace(/'{2,3}/g, "")
      .replace(/\s+/g, " ")
      .trim();

    if (val && val.length > 1 && val.length < 220) facts.push(`${key}: ${val}`);
    if (facts.length >= 14) break;
  }
  return facts.join(" | ");
}

async function fetchWikipediaWithInfobox(wikiQuery) {
  if (!wikiQuery || wikiQuery.length < 2) return null;

  const search = await fetchJsonWithTimeout(
    `https://en.wikipedia.org/w/api.php?action=query&list=search&srsearch=${encodeURIComponent(wikiQuery)}&srlimit=3&utf8=&format=json&origin=*`,
    {},
    6500
  );
  const hits = search?.query?.search;
  if (!Array.isArray(hits) || hits.length === 0) return null;

  const titles = hits.slice(0, 2).map((h) => h.title).join("|");
  const detail = await fetchJsonWithTimeout(
    `https://en.wikipedia.org/w/api.php?action=query&prop=revisions|extracts&rvprop=content&rvsection=0&rvslots=main&exintro=1&explaintext=1&redirects=1&titles=${encodeURIComponent(titles)}&format=json&origin=*`,
    {},
    7500
  );

  const pages = detail?.query?.pages ? Object.values(detail.query.pages) : [];
  const blocks = [];

  for (const page of pages) {
    if (!page || page.missing) continue;
    const wikitext = page?.revisions?.[0]?.slots?.main?.["*"] || page?.revisions?.[0]?.["*"] || "";
    const infobox = extractCleanInfobox(wikitext);
    const intro = (page.extract || "").slice(0, 600).trim();

    const parts = [`[WIKIPEDIA LIVE: ${page.title}]`];
    if (infobox) parts.push(`INFOBOX (LIVE GROUND TRUTH): ${infobox}`);
    if (intro) parts.push(`SUMMARY: ${intro}`);
    blocks.push(parts.join("\n"));
  }

  const snippetLines = hits
    .slice(0, 3)
    .map((h) => `• ${h.title}: ${(h.snippet || "").replace(/<[^>]+>/g, "")}`)
    .join("\n");
  if (snippetLines) blocks.push(`[WIKIPEDIA SEARCH SNIPPETS]\n${snippetLines}`);

  return blocks.length ? blocks.join("\n\n") : null;
}

async function fetchLiveNews(newsQuery) {
  if (!newsQuery || newsQuery.length < 2) return null;
  const [gdelt, hn] = await Promise.allSettled([
    fetchJsonWithTimeout(
      `https://api.gdeltproject.org/api/v2/doc/doc?query=${encodeURIComponent(newsQuery)}&mode=ArtList&maxrecords=5&sort=DateDesc&format=json`,
      {},
      6500
    ),
    fetchJsonWithTimeout(
      `https://hn.algolia.com/api/v1/search_by_date?query=${encodeURIComponent(newsQuery)}&tags=story&hitsPerPage=3`,
      {},
      5500
    )
  ]);

  const lines = [];
  if (gdelt.status === "fulfilled" && Array.isArray(gdelt.value?.articles)) {
    for (const art of gdelt.value.articles.slice(0, 5)) {
      if (art.title) {
        const d = art.seendate ? art.seendate.slice(0, 8).replace(/(\d{4})(\d{2})(\d{2})/, "$1-$2-$3") : "recent";
        lines.push(`• [News ${d} | ${art.domain || "web"}] ${art.title}`);
      }
    }
  }
  if (hn.status === "fulfilled" && Array.isArray(hn.value?.hits)) {
    for (const hit of hn.value.hits.slice(0, 3)) {
      if (hit.title) lines.push(`• [HN ${(hit.created_at || "").slice(0, 10)}] ${hit.title}`);
    }
  }
  return lines.length ? `[LIVE GLOBAL NEWS HEADLINES]\n${lines.join("\n")}` : null;
}

function formatUsd(num) {
  if (typeof num !== "number" || !isFinite(num)) return "N/A";
  return num < 1
    ? `$${num.toFixed(6).replace(/0+$/, "").replace(/\.$/, "")}`
    : `$${num.toLocaleString(undefined, { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;
}

function computeQuantitativeForecast(priceSeries) {
  if (!Array.isArray(priceSeries) || priceSeries.length < 7) return null;
  const prices = priceSeries.map((p) => p[1]).filter((v) => typeof v === "number" && v > 0);
  const n = prices.length;
  if (n < 7) return null;

  const current = prices[n - 1];
  const change30d = ((current - prices[0]) / prices[0]) * 100;
  const sma7 = prices.slice(-7).reduce((a, b) => a + b, 0) / 7;
  const sma30 = prices.reduce((a, b) => a + b, 0) / n;

  const returns = [];
  for (let i = 1; i < n; i++) returns.push((prices[i] - prices[i - 1]) / prices[i - 1]);
  const meanRet = returns.reduce((a, b) => a + b, 0) / returns.length;
  const dailyVol = Math.sqrt(returns.reduce((a, r) => a + Math.pow(r - meanRet, 2), 0) / returns.length);

  let sumX = 0, sumY = 0, sumXY = 0, sumXX = 0;
  for (let i = 0; i < n; i++) {
    sumX += i; sumY += prices[i]; sumXY += i * prices[i]; sumXX += i * i;
  }
  const slope = (n * sumXY - sumX * sumY) / (n * sumXX - sumX * sumX || 1);
  const mid7d = Math.max(current + slope * 7, current * 0.5);
  const band = current * dailyVol * Math.sqrt(7);

  return `30d Change: ${change30d >= 0 ? "+" : ""}${change30d.toFixed(2)}% | 7d SMA: ${formatUsd(sma7)} | 30d SMA: ${formatUsd(sma30)} | Daily Vol: ${(dailyVol * 100).toFixed(2)}% | 7d Statistical Band: ${formatUsd(Math.max(mid7d - band, 0))}–${formatUsd(mid7d + band)}`;
}

async function fetchCryptoData(coinId, isoDate, isFuture) {
  const headers = { accept: "application/json" };
  try {
    const decoded = atob(_cg);
    if (decoded && !decoded.includes("YOUR_COINGECKO_API_KEY")) headers["x-cg-demo-api-key"] = decoded;
  } catch (_) {}

  const blocks = [];
  const spotData = await fetchJsonWithTimeout(
    `https://api.coingecko.com/api/v3/simple/price?ids=${encodeURIComponent(coinId)}&vs_currencies=usd&include_market_cap=true&include_24hr_vol=true&include_24hr_change=true`,
    { headers }
  );
  const spot = spotData?.[coinId];
  if (spot && typeof spot.usd === "number") {
    const chg = typeof spot.usd_24h_change === "number" ? `${spot.usd_24h_change >= 0 ? "+" : ""}${spot.usd_24h_change.toFixed(2)}%` : "N/A";
    blocks.push(`[LIVE CRYPTO — CoinGecko] ${coinId.toUpperCase()}: ${formatUsd(spot.usd)} USD (24h: ${chg})`);
  }

  if (isoDate) {
    const [yyyy, mm, dd] = isoDate.split("-");
    const hist = await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/history?date=${dd}-${mm}-${yyyy}&localization=false`,
      { headers }
    );
    const histUsd = hist?.market_data?.current_price?.usd;
    if (typeof histUsd === "number") {
      blocks.push(`[HISTORICAL CRYPTO — CoinGecko] ${coinId.toUpperCase()} on ${isoDate}: ${formatUsd(histUsd)} USD`);
    }
  }

  if (isFuture) {
    const chart = await fetchJsonWithTimeout(
      `https://api.coingecko.com/api/v3/coins/${encodeURIComponent(coinId)}/market_chart?vs_currency=usd&days=30&interval=daily`,
      { headers }
    );
    const quant = computeQuantitativeForecast(chart?.prices);
    if (quant) blocks.push(`[QUANTITATIVE 30D MODEL] ${quant}`);
  }

  return blocks.length ? blocks.join("\n") : null;
}

async function fetchWeatherData(city, isoDate) {
  const geo = await fetchJsonWithTimeout(
    `https://geocoding-api.open-meteo.com/v1/search?name=${encodeURIComponent(city)}&count=1&language=en&format=json`
  );
  const place = geo?.results?.[0];
  if (!place) return null;

  const label = `${place.name}${place.country ? ", " + place.country : ""}`;
  if (isoDate && new Date(isoDate) < new Date(Date.now() - 86400000)) {
    const arch = await fetchJsonWithTimeout(
      `https://archive-api.open-meteo.com/v1/archive?latitude=${place.latitude}&longitude=${place.longitude}&start_date=${isoDate}&end_date=${isoDate}&daily=temperature_2m_max,temperature_2m_min,precipitation_sum&timezone=auto`
    );
    const d = arch?.daily;
    if (d?.temperature_2m_max?.[0] != null) {
      return `[HISTORICAL WEATHER — Open-Meteo] ${label} on ${isoDate}: High ${d.temperature_2m_max[0]}°C, Low ${d.temperature_2m_min[0]}°C, Rain ${d.precipitation_sum[0]} mm`;
    }
  }

  const wx = await fetchJsonWithTimeout(
    `https://api.open-meteo.com/v1/forecast?latitude=${place.latitude}&longitude=${place.longitude}&current=temperature_2m,relative_humidity_2m,apparent_temperature,wind_speed_10m&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max&timezone=auto&forecast_days=5`
  );
  if (!wx?.current) return null;
  const cur = wx.current;
  const days = (wx.daily?.time || []).map(
    (t, i) => `${t}: ${wx.daily.temperature_2m_min[i]}–${wx.daily.temperature_2m_max[i]}°C (${wx.daily.precipitation_probability_max[i]}% rain)`
  );
  return `[LIVE & 5-DAY WEATHER — Open-Meteo] ${label}: ${cur.temperature_2m}°C (feels ${cur.apparent_temperature}°C), Humidity ${cur.relative_humidity_2m}%, Wind ${cur.wind_speed_10m} km/h. Forecast: ${days.join(" | ")}`;
}

async function gatherOnlineIntelligence(plan, statusCallback) {
  const tasks = [];
  if (plan.cryptoId) tasks.push(fetchCryptoData(plan.cryptoId, plan.isoDate, plan.isFuture));
  if (plan.city) tasks.push(fetchWeatherData(plan.city, plan.isoDate));

  if (plan.needsWeb) {
    const wq = plan.wikiQuery || plan.newsQuery;
    const nq = plan.newsQuery || plan.wikiQuery;
    if (statusCallback && wq) statusCallback(`> verifying live data: "${wq}"...`);
    if (wq) tasks.push(fetchWikipediaWithInfobox(wq));
    if (nq) tasks.push(fetchLiveNews(nq));
  }

  if (tasks.length === 0) return [];
  const settled = await Promise.allSettled(tasks);
  return settled
    .filter((r) => r.status === "fulfilled" && typeof r.value === "string" && r.value.trim())
    .map((r) => r.value.trim());
}

function retrieveMonadContext(query) {
  const q = query.toLowerCase();
  const matched = [];
  for (const entry of MONAD_KNOWLEDGE_BASE) {
    if (entry.triggers.some((t) => q.includes(t))) matched.push(entry.fact);
  }
  return matched;
}

// --- 7. STEP 3: STRICTLY GROUNDED SYNTHESIS ENGINE ---
function buildFinalSystemPrompt(plan, ragFacts, liveDataBlocks, isLiveVoice) {
  const nowStr = new Date().toLocaleString("en-US", {
    weekday: "short", year: "numeric", month: "short", day: "numeric",
    hour: "2-digit", minute: "2-digit", timeZoneName: "short"
  });

  const voiceRule = isLiveVoice
    ? "- VOICE MODE ACTIVE: Reply in natural, spoken conversational sentences (2–4 concise sentences max). Avoid bullet lists, URLs, or markdown symbols so it sounds great when spoken aloud."
    : "- Be direct, concise, and natural. Use **bold** for key names/facts and `- ` for bullets. No `###` headers or raw HTML.";

  const sections = [
    "You are Agent Mon — a sharp, warm, and genuinely intelligent AI assistant native to the Monad ecosystem.",
    `CURRENT REAL-WORLD DATE & TIME: ${nowStr}.`,
    "CRITICAL GROUNDING RULES:",
    "- Reply in the SAME language/style the user used (Bangla, Banglish, or English).",
    "- ALWAYS trust the `INFOBOX (LIVE GROUND TRUTH)` and `LIVE ONLINE DATA` below over your own older training memory.",
    "- NEVER ask the user to clarify their timezone or what 'current' means.",
    "- If the user asks for a future prediction/forecast, ground it in the live data/trends below and present realistic Base, Upside, and Downside scenarios.",
    voiceRule
  ];

  if (MemoryEngine.profile.name) sections.push(`REMEMBERED USER NAME: ${MemoryEngine.profile.name}`);
  if (MemoryEngine.summary) sections.push("EARLIER CONVERSATION CONTEXT:\n" + MemoryEngine.summary);
  if (ragFacts.length) sections.push("VERIFIED MONAD KNOWLEDGE:\n- " + ragFacts.join("\n- "));
  if (liveDataBlocks.length) {
    sections.push(
      "LIVE ONLINE DATA EXTRACTED RIGHT NOW (OVERRIDES ALL OLD TRAINING MEMORY):\n\n" +
      liveDataBlocks.join("\n\n")
    );
  }

  return sections.join("\n\n");
}

async function queryFinalLLM(systemPrompt, conversationMessages, needsWeb) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), AI_CONFIG.timeoutMs);

  try {
    const response = await fetch(AI_CONFIG.endpoint, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": "Bearer " + atob(_0x1a)
      },
      body: JSON.stringify({
        model: AI_CONFIG.primaryModel,
        temperature: needsWeb ? 0.25 : 0.72,
        max_tokens: 900,
        messages: [
          { role: "system", content: systemPrompt },
          ...conversationMessages
        ]
      }),
      signal: controller.signal
    });
    clearTimeout(timer);

    if (response.ok) {
      const data = await response.json();
      const content = data?.choices?.[0]?.message?.content;
      if (content && content.trim()) return sanitizeModelText(content);
    }
    throw new Error(`HTTP ${response.status}`);
  } catch (err) {
    clearTimeout(timer);
    throw err;
  }
}

function sanitizeModelText(raw) {
  return raw
    .trim()
    .replace(/^#{1,6}\s+/gm, "")
    .replace(/^\s*[-*]\s+/gm, "• ")
    .replace(/\n{3,}/g, "\n\n");
}

// --- 8. SAFE RICH-TEXT RENDERER & UI ---
function scrollToBottom() {
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return;
  requestAnimationFrame(() => { chatBox.scrollTop = chatBox.scrollHeight; });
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
  if (formatRich && role === "assistant") renderRichText(bubble, text);
  else bubble.textContent = text;
  row.appendChild(bubble);
  chatBox.appendChild(row);
  return bubble;
}

function setInputLocked(locked) {
  const inputField = document.getElementById("monad-input-text");
  const sendBtn = document.getElementById("monad-send-btn");
  const micBtn = document.getElementById("monad-mic-btn");
  isTyping = locked;
  if (inputField) inputField.readOnly = locked;
  if (sendBtn) sendBtn.disabled = locked;
  if (micBtn) micBtn.disabled = locked;
}

function typeWriterEffect(element, text, index, callback) {
  if (document.hidden || VoiceEngine.isLiveActive) {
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
    typeWriterEffect(gBubble, DEFAULT_GREETING, 0, () => setInputLocked(false));
  }
}

function clearChat() {
  if (isTyping) return;
  VoiceEngine.stopSpeaking();
  MemoryEngine.clear();
  const chatBox = document.getElementById("monad-chat-box");
  chatBox.innerHTML = '<div class="monad-msg-row"><span class="monad-bot-bubble" id="cleared-bubble"></span></div>';
  setInputLocked(true);
  typeWriterEffect(
    document.getElementById("cleared-bubble"),
    "Memory cleared. Fresh slate—ask me anything!",
    0,
    () => setInputLocked(false)
  );
}

// --- 9. MAIN ORCHESTRATOR (UNIFIED FOR TEXT, DICTATION & LIVE VOICE) ---
async function handleChat(options = {}) {
  if (isTyping) return "";
  const inputField = document.getElementById("monad-input-text");
  const chatBox = document.getElementById("monad-chat-box");
  if (!chatBox) return "";

  const rawText = options.overrideText !== undefined
    ? options.overrideText
    : (inputField ? inputField.value : "");
  const userVal = rawText.trim().substring(0, 1800);
  if (!userVal) return "";

  if (!options.fromLive) VoiceEngine.stopSpeaking();

  appendBubble("user", userVal);
  const priorHistory = MemoryEngine.getContextWindow();
  MemoryEngine.addMessage("user", userVal);
  scrollToBottom();

  if (inputField && !options.fromLive) {
    inputField.value = "";
    inputField.blur();
  }
  setInputLocked(true);

  const typingDiv = document.createElement("div");
  typingDiv.className = "monad-msg-row";
  typingDiv.innerHTML = '<span class="monad-bot-bubble typing-indicator">> analyzing query...</span>';
  chatBox.appendChild(typingDiv);
  scrollToBottom();

  const setStatus = (msg) => {
    typingDiv.innerHTML = `<span class="monad-bot-bubble typing-indicator">${msg}</span>`;
    if (options.fromLive) {
      VoiceEngine.setLiveVisual("thinking", msg.replace(/^>\s*/, ""), undefined);
    }
  };

  // STEP 1: Agentic Multilingual Search Planner
  const plan = await planSearchWithLLM(userVal, priorHistory);

  // STEP 2: Extract Live Wikipedia Infobox + Global News + Crypto + Weather
  const ragFacts = retrieveMonadContext(userVal + " " + plan.wikiQuery);
  const liveDataBlocks = await gatherOnlineIntelligence(plan, setStatus);

  if (plan.needsWeb) {
    setStatus(liveDataBlocks.length > 0 ? "> synthesizing verified live data..." : "> thinking...");
  }

  // STEP 3: Grounded Final LLM Synthesis
  const systemPrompt = buildFinalSystemPrompt(plan, ragFacts, liveDataBlocks, Boolean(options.fromLive));
  const contextWindow = MemoryEngine.getContextWindow();

  let reply = "";
  try {
    reply = await queryFinalLLM(systemPrompt, contextWindow, plan.needsWeb);
  } catch (_) {
    reply = liveDataBlocks.length
      ? `Here's the live data I extracted directly:\n\n${liveDataBlocks.join("\n\n")}`
      : "Temporary network snag reaching the AI backend. Please retry in a moment.";
  }

  MemoryEngine.addMessage("assistant", reply);

  if (chatBox.contains(typingDiv)) chatBox.removeChild(typingDiv);
  const botBubble = appendBubble("assistant", "");

  await new Promise((resolve) => {
    typeWriterEffect(botBubble, reply, 0, () => {
      setInputLocked(false);
      if (!options.fromLive && window.innerWidth > 768 && inputField) inputField.focus();
      resolve();
    });
  });

  // In standard chat, speak aloud if Auto-Speak is enabled or user dictated via mic
  if (!options.fromLive && (VoiceEngine.autoSpeakChat || options.fromVoice)) {
    VoiceEngine.speak(reply);
  }

  return reply;
}

// --- 10. DOM READY & SPA ROUTING ---
document.addEventListener("DOMContentLoaded", () => {
  console.log(
    "%c AGENT MON · COGNITIVE ENGINE v6.5 (GEMINI LIVE VOICE + INFOBOX RAG) ",
    "background: #8D6BFF; color: white; font-size: 14px; font-weight: bold; border-radius: 4px; padding: 4px 8px;"
  );

  MemoryEngine.init();
  VoiceEngine.init();

  const splashScreen = document.getElementById("monad-splash-screen");
  const chatWindow = document.getElementById("monad-chat-window");
  const initiateBtn = document.getElementById("initiate-btn");
  const backBtn = document.getElementById("back-to-splash-btn");
  const inputField = document.getElementById("monad-input-text");
  const sendBtn = document.getElementById("monad-send-btn");
  const clearBtn = document.getElementById("clear-chat-btn");

  // Voice UI Controls
  const micBtn = document.getElementById("monad-mic-btn");
  const liveBtn = document.getElementById("monad-live-btn");
  const ttsToggleBtn = document.getElementById("voice-tts-toggle");
  const voiceEndBtn = document.getElementById("voice-end-btn");
  const voiceMuteBtn = document.getElementById("voice-mute-btn");
  const voiceLangBtn = document.getElementById("voice-lang-btn");
  const voiceOrbWrap = document.getElementById("voice-orb-container");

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
      if (window.innerWidth > 768 && inputField) inputField.focus();
    }, 350);
  }

  function closeChatUI() {
    VoiceEngine.closeLiveMode();
    VoiceEngine.stopSpeaking();
    chatWindow.classList.remove("active-chat");
    chatWindow.classList.add("hidden-chat");
    splashScreen.classList.remove("fade-out");
  }

  if (window.location.hash === "#chat") openChatUI();

  if (initiateBtn) {
    initiateBtn.addEventListener("click", (e) => {
      e.preventDefault();
      VoiceEngine.unlockAudio();
      if (window.location.hash !== "#chat") history.pushState({ page: "chat" }, "Chat", "#chat");
      openChatUI();
    });
  }

  if (backBtn) {
    backBtn.addEventListener("click", (e) => {
      e.preventDefault();
      if (window.history.length > 1) history.back();
      else {
        history.replaceState(null, "", window.location.pathname);
        closeChatUI();
      }
    });
  }

  window.addEventListener("popstate", () => {
    if (window.location.hash !== "#chat") closeChatUI();
    else openChatUI();
  });

  if (sendBtn) sendBtn.addEventListener("click", () => handleChat());
  if (inputField) {
    inputField.addEventListener("keydown", (e) => {
      if (e.key === "Enter" && !e.shiftKey) {
        e.preventDefault();
        handleChat();
      }
    });
  }
  if (clearBtn) clearBtn.addEventListener("click", clearChat);

  // Wire Gemini-style Voice Events
  if (micBtn) micBtn.addEventListener("click", () => VoiceEngine.toggleDictation());
  if (liveBtn) liveBtn.addEventListener("click", () => VoiceEngine.openLiveMode());
  if (ttsToggleBtn) ttsToggleBtn.addEventListener("click", () => VoiceEngine.toggleAutoSpeak());
  if (voiceEndBtn) voiceEndBtn.addEventListener("click", () => VoiceEngine.closeLiveMode());
  if (voiceMuteBtn) voiceMuteBtn.addEventListener("click", () => VoiceEngine.toggleLiveMute());
  if (voiceLangBtn) voiceLangBtn.addEventListener("click", () => VoiceEngine.toggleLanguage());
  if (voiceOrbWrap) voiceOrbWrap.addEventListener("click", () => VoiceEngine.handleOrbTap());
});

