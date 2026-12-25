import { useState, useRef, useEffect, useLayoutEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Bot,
  Send,
  Square,
  ShieldCheck,
  RotateCcw,
  ExternalLink,
  AlertTriangle,
  Lock,
  BookOpen,
  Database,
  ArrowDown,
  Cloud,
  Copy,
  ChevronRight,
  Brain,
  Check,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import { accountDb } from "@/data/db/accountDb";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import {
  aiService,
  DEFAULT_PROVIDER_PRESETS,
  type AIConfig,
  type ChatMessage,
} from "@/services/aiService";
import { retrieveKnowledgeContext } from "@/services/rag/ragRetriever";
import { prydwenService } from "@/services/prydwenService";
import kuroGuides from "@/data/seed/kuro-resonator-guides.json";
import { m } from "motion/react";
import { cn } from "@/lib/cn";
import { TRANSITION, fadeUp, stagger } from "@/lib/motion";
import { useChatStore, chatAbort, notifyChatFinished } from "@/stores/assistantChat";
import { decorateMentions, getMention } from "./entityMentions";
import { ProviderSettingsModal } from "./ProviderSettingsModal";
import type { ResonatorInstance, CharacterCatalogItem, UserProfile } from "@/domain/types";

// Quick prompts are built from the Resonators the user really owns (see `suggestedPrompts` in the component),
// so they never mention a character that is not on the account.
// Labels line up with those prompts by index.
const PROMPT_LABELS = ["READINESS", "WEAPON", "TEAM", "ECHOES"];

const FOLLOWUP_MARKER = "[[FOLLOWUPS]]";
// Models vary the casing/spacing (e.g. "[[FOLLOWUPs]]"), so match loosely.
const FOLLOWUP_MARKER_RE = /\[\[\s*follow-?ups?\s*\]\]/i;

// Safety net: small models still phrase chips as "Do you want...?" (the AI asking Rover).
// Rewrite those into what Rover would actually type.
function toUserVoice(s: string): string {
  const out = s
    .replace(/^(apakah\s+)?(kamu|anda)\s+(mau|ingin)\s+(tahu\s+|lihat\s+|aku\s+)?/i, "")
    .replace(/^(do you want|would you like|want me to|shall i)\s+(to\s+)?(know\s+|see\s+|me\s+to\s+)?/i, "")
    .replace(/\byang\s+kamu\s+(miliki|punya)\b/gi, "yang aku $1")
    .replace(/\bmilikmu\b/gi, "milikku")
    .replace(/\byour\b/gi, "my")
    .replace(/\?$/, "")
    .trim();
  return out ? out.charAt(0).toUpperCase() + out.slice(1) : s;
}

// Splits the model's raw output into the visible answer and its suggested next questions.
// Also hides a half-streamed marker so "[[FOLL" never flashes in the answer.
function splitFollowUps(raw: string): { text: string; followUps: string[] } {
  const markerMatch = FOLLOWUP_MARKER_RE.exec(raw);
  const idx = markerMatch ? markerMatch.index : -1;
  if (idx === -1) {
    for (let n = FOLLOWUP_MARKER.length - 1; n > 0; n--) {
      if (raw.toLowerCase().endsWith(FOLLOWUP_MARKER.slice(0, n).toLowerCase())) {
        return { text: raw.slice(0, raw.length - n).trimEnd(), followUps: [] };
      }
    }
    return { text: raw, followUps: [] };
  }
  const followUps = raw
    .slice(idx + (markerMatch ? markerMatch[0].length : 0))
    .split("|")
    .map((s) => s.trim().replace(/^[-*•\s"“]+|["”]+$/g, "").trim())
    .map(toUserVoice)
    .filter((s) => s.length >= 5 && s.length <= 120)
    .slice(0, 3);
  // Small models sometimes also write the questions as a closing line of the answer: drop that duplicate.
  const lines = raw.slice(0, idx).trimEnd().split("\n");
  const lastLine = lines[lines.length - 1] ?? "";
  if (followUps.length > 0 && followUps.some((f) => lastLine.toLowerCase().includes(f.toLowerCase()))) lines.pop();
  return { text: lines.join("\n").trimEnd(), followUps };
}

// Fallback follow-up chips (used when the model did not suggest any) are built in the component too.

const CHAT_STORAGE_KEY = "wuwa_assistant_chat_history_v1";
const THINKING_STORAGE_KEY = "wuwa_assistant_thinking_v1";

// Status line shown while Sola is working, built from the knowledge sources RAG actually picked.
function buildThinkingLabel(sources?: string[]): string {
  if (!sources || sources.length === 0) return "Sola is reading your account data...";
  const rest = sources.length - 1;
  return rest > 0
    ? `Sola is checking ${sources[0]} and ${rest} more source${rest > 1 ? "s" : ""} against your account...`
    : `Sola is checking ${sources[0]} against your account...`;
}

// Thinking panel that follows new text, pauses when the user scrolls up, resumes at the bottom.
function ReasoningPanel({ text, open }: { text: string; open: boolean }) {
  const ref = useRef<HTMLDivElement>(null);
  const stickRef = useRef(true);
  const draggingRef = useRef(false);

  // Follow new text before paint. Auto-follow is only ever turned OFF by the user's own input
  // (wheel up, touch, scrollbar drag). Scroll events alone must not turn it off: they arrive a frame
  // late, after more text has streamed in, and would look like "not at the bottom".
  useLayoutEffect(() => {
    const el = ref.current;
    if (open && el && stickRef.current) el.scrollTop = el.scrollHeight;
  }, [text, open]);

  useEffect(() => {
    const stop = () => {
      draggingRef.current = false;
    };
    window.addEventListener("pointerup", stop);
    return () => window.removeEventListener("pointerup", stop);
  }, []);

  // Split the streamed text into per-update segments so each new piece can fade in on its own.
  // Old segments are folded into a plain "base" string, which looks identical and keeps the DOM small.
  const segRef = useRef({ prev: "", base: "", recent: [] as { id: number; text: string }[], nextId: 0 });
  const seg = segRef.current;
  if (text !== seg.prev) {
    if (text.startsWith(seg.prev)) {
      const delta = text.slice(seg.prev.length);
      if (delta) seg.recent = [...seg.recent, { id: seg.nextId++, text: delta }];
    } else {
      seg.base = text;
      seg.recent = [];
    }
    seg.prev = text;
    while (seg.recent.length > 40) {
      seg.base += seg.recent[0].text;
      seg.recent = seg.recent.slice(1);
    }
  }

  if (!open) return null;
  return (
    <div
      ref={ref}
      onScroll={(e) => {
        const el = e.currentTarget;
        const atBottom = el.scrollHeight - el.scrollTop - el.clientHeight <= 24;
        if (atBottom) stickRef.current = true;
        else if (draggingRef.current) stickRef.current = false;
      }}
      onPointerDown={(e) => {
        // Pressing on the element itself (not its text) means the scrollbar.
        if (e.target === e.currentTarget) draggingRef.current = true;
      }}
      onTouchMove={(e) => {
        const el = e.currentTarget;
        if (el.scrollHeight - el.scrollTop - el.clientHeight > 24) stickRef.current = false;
      }}
      onWheel={(e) => {
        // Keep scrolling inside the panel from pausing the main chat auto-scroll.
        e.stopPropagation();
        if (e.deltaY < 0 && e.currentTarget.scrollHeight > e.currentTarget.clientHeight) stickRef.current = false;
      }}
      className="mt-2 max-h-60 w-full basis-full overflow-y-auto whitespace-pre-wrap break-words border-l-2 border-[#ddbf61]/40 py-1 pl-3 pr-1 font-mono text-[11px] leading-relaxed text-[var(--text-muted)] [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden [mask-image:linear-gradient(to_bottom,transparent,black_20px)]"
    >
      {seg.base}
      {seg.recent.map((s) => (
        <span key={s.id} className="wuwa-fade-in">
          {s.text}
        </span>
      ))}
    </div>
  );
}

function maskUid(uid: string): string {
  return uid.length > 4 ? `${uid[0]}${"•".repeat(Math.max(uid.length - 3, 3))}${uid.slice(-2)}` : uid;
}

export function AssistantPage() {
  // The chat lives in a global store (not in this component), so a reply that is still being written keeps
  // arriving while you look at another page, and is all here when you come back.
  const messages = useChatStore((s) => s.messages);
  const setMessages = useChatStore((s) => s.setMessages);
  const loading = useChatStore((s) => s.loading);
  const setLoading = useChatStore((s) => s.setLoading);
  const errorMsg = useChatStore((s) => s.errorMsg);
  const setErrorMsg = useChatStore((s) => s.setErrorMsg);
  const lastPrompt = useChatStore((s) => s.lastPrompt);
  const setLastPrompt = useChatStore((s) => s.setLastPrompt);
  const thinkingLabel = useChatStore((s) => s.thinkingLabel);
  const setThinkingLabel = useChatStore((s) => s.setThinkingLabel);

  const [input, setInput] = useState("");
  const [contextOpen, setContextOpen] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  // Manual open/close of a thinking panel. Tied to a phase so it only applies to the phase the user
  // toggled it in: while thinking the panel auto-opens, once the answer starts it auto-closes.
  const [openReasoning, setOpenReasoning] = useState<Record<string, { open: boolean; phase: "thinking" | "done" }>>({});
  const [thinkingEnabled, setThinkingEnabled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(THINKING_STORAGE_KEY) !== "off";
    } catch {
      return true;
    }
  });

  // Settings Modal State
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kuroSyncOpen, setKuroSyncOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => aiService.getConfig());

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const chatContentRef = useRef<HTMLDivElement>(null);
  const chatDraggingRef = useRef(false);
  const userScrolledUpRef = useRef(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  // Message rail (left side): which of the user's messages is in view, and which tick is hovered.
  const [activeNavId, setActiveNavId] = useState<string | null>(null);
  const [hoverNavId, setHoverNavId] = useState<string | null>(null);
  // Drives the background glow: the glow follows the chat box while the user is typing.
  const [composerFocused, setComposerFocused] = useState(false);
  // The composer floats over the bottom of the chat; its height keeps the last message clear of it.
  const composerRef = useRef<HTMLDivElement>(null);
  const [composerHeight, setComposerHeight] = useState(200);
  const abortControllerRef = chatAbort;

  // Account Data Queries
  const profile = useLiveQuery<UserProfile | undefined>(() => accountDb.profile.get("me"), []);
  const resonators = useLiveQuery<ResonatorInstance[]>(() => resonatorsRepo.getAll(), []);
  const catalog = useLiveQuery<CharacterCatalogItem[]>(() => catalogRepo.getCharacters(), []);

  const hasSyncedAccount = Boolean(profile?.uid?.trim());

  // Detect user intentionally scrolling UP with wheel or touch
  function handleWheel(e: React.WheelEvent) {
    if (e.deltaY < 0) {
      userScrolledUpRef.current = true;
      setShowJumpToLatest(true);
    }
  }

  function handleTouchMove() {
    if (chatScrollRef.current) {
      const { scrollTop, scrollHeight, clientHeight } = chatScrollRef.current;
      if (scrollHeight - scrollTop - clientHeight > 30) {
        userScrolledUpRef.current = true;
        setShowJumpToLatest(true);
      }
    }
  }

  // Mark the last user message that has reached the upper part of the viewport as "current".
  function updateActiveNav() {
    const scroller = chatScrollRef.current;
    if (!scroller) return;
    const top = scroller.getBoundingClientRect().top;
    const limit = scroller.clientHeight * 0.4;
    const nodes = Array.from(scroller.querySelectorAll<HTMLElement>("[data-user-msg]"));
    let current: string | null = null;
    for (let i = 0; i < nodes.length; i++) {
      if (i === 0 || nodes[i].getBoundingClientRect().top - top <= limit) {
        current = nodes[i].dataset.userMsg ?? null;
      }
    }
    // At the very bottom the newest messages can never climb into the upper part of the viewport,
    // so the last one is the current one.
    const atBottom = scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= 40;
    if (atBottom && nodes.length > 0) current = nodes[nodes.length - 1].dataset.userMsg ?? current;
    setActiveNavId(current);
  }

  // Jump to one of the user's earlier messages from the rail. Pauses auto-follow like a manual scroll.
  function scrollToMessage(id: string) {
    const scroller = chatScrollRef.current;
    const el = scroller?.querySelector<HTMLElement>(`[data-user-msg="${id}"]`);
    if (!scroller || !el) return;
    userScrolledUpRef.current = true;
    setShowJumpToLatest(true);
    const target = el.getBoundingClientRect().top - scroller.getBoundingClientRect().top + scroller.scrollTop - 16;
    scroller.scrollTo({ top: Math.max(0, target), behavior: "smooth" });
  }

  // Monitor user scrolling inside chat container
  function handleChatScroll() {
    updateActiveNav();
    if (!chatScrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatScrollRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    // If user scrolled back down within 30px of bottom, resume auto-scroll
    if (distanceFromBottom <= 30) {
      userScrolledUpRef.current = false;
      setShowJumpToLatest(false);
    } else if (userScrolledUpRef.current || chatDraggingRef.current) {
      // Only treat "not at bottom" as the user scrolling away when the user caused it.
      // Content growing while streaming also makes the distance large, and that is not the user.
      userScrolledUpRef.current = true;
      setShowJumpToLatest(true);
    }
  }

  // Jump to the latest message (smooth scroll + resume auto-scroll)
  function scrollToLatest() {
    userScrolledUpRef.current = false;
    setShowJumpToLatest(false);
    if (chatScrollRef.current) {
      chatScrollRef.current.scrollTo({
        top: chatScrollRef.current.scrollHeight,
        behavior: "smooth",
      });
    }
  }

  // Auto-scroll ONLY when user has not intentionally scrolled up to read history
  useEffect(() => {
    if (chatScrollRef.current && !userScrolledUpRef.current) {
      chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
    }
  }, [messages, loading]);

  // Keep the chat pinned to the bottom when its content grows for any reason (streamed text, images
  // finishing loading, art banners appearing, thinking panel opening), unless the user scrolled away.
  useEffect(() => {
    const content = chatContentRef.current;
    const scroller = chatScrollRef.current;
    if (!content || !scroller || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => {
      if (!userScrolledUpRef.current) scroller.scrollTop = scroller.scrollHeight;
    });
    observer.observe(content);
    const stopDrag = () => {
      chatDraggingRef.current = false;
    };
    window.addEventListener("pointerup", stopDrag);
    return () => {
      observer.disconnect();
      window.removeEventListener("pointerup", stopDrag);
    };
  }, []);

  // Track the floating composer's height (it grows when follow-up chips wrap or the textarea changes).
  useEffect(() => {
    const el = composerRef.current;
    if (!el || typeof ResizeObserver === "undefined") return;
    const observer = new ResizeObserver(() => setComposerHeight(el.offsetHeight));
    observer.observe(el);
    setComposerHeight(el.offsetHeight);
    return () => observer.disconnect();
  }, []);

  // Refresh the rail highlight when messages are added or removed.
  useEffect(() => {
    const id = requestAnimationFrame(updateActiveNav);
    return () => cancelAnimationFrame(id);
  }, [messages.length]);

  // (Saving the chat history to localStorage is done by the store, so it also happens while this page is closed.)

  // Stop ongoing streaming generation
  function handleStopGeneration() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
  }

  // Send Message with real-time SSE streaming
  // isRetry: re-run the last prompt in place. The failed answer is dropped and the existing user
  // message is reused, so nothing is duplicated and the new answer simply takes the error's place.
  async function handleSendMessage(textToSend?: string, isRetry = false) {
    if (!hasSyncedAccount) {
      setErrorMsg("Sync your Kuro account before using Sola.");
      setKuroSyncOpen(true);
      return;
    }

    const prompt = (textToSend || input).trim();
    if (!prompt || loading) return;

    setLastPrompt(prompt);
    if (!isRetry) setInput("");
    setComposerFocused(false);
    setErrorMsg(null);

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };

    // On retry, cut the failed assistant turn(s) that follow the last user message.
    let baseMessages = messages;
    if (isRetry) {
      let end = messages.length;
      while (end > 0 && messages[end - 1].role === "assistant") end--;
      baseMessages = messages.slice(0, end);
    }
    const reuseUser =
      isRetry &&
      baseMessages.length > 0 &&
      baseMessages[baseMessages.length - 1].role === "user" &&
      baseMessages[baseMessages.length - 1].content === prompt;
    // Earlier turns only (without the prompt being answered now).
    const earlierMessages = reuseUser ? baseMessages.slice(0, -1) : baseMessages;

    // 1. Run RAG retrieval over the bundled wuwa-knowledge KB, Banner Schedule, and Account Telemetry
    const ragResult = retrieveKnowledgeContext(prompt, {
      profile,
      resonators,
      catalog,
      recentUserMessages: earlierMessages.filter((m) => m.role === "user").map((m) => m.content),
    });

    const assistantMsgId = `ast-${Date.now()}`;
    const placeholderAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      sources: ragResult.sources,
    };

    const newMessages = reuseUser ? baseMessages : [...baseMessages, userMsg];
    setThinkingLabel(buildThinkingLabel(ragResult.sources));
    setMessages([...newMessages, placeholderAssistantMsg]);
    setLoading(true);

    userScrolledUpRef.current = false;
    setShowJumpToLatest(false);
    setTimeout(() => {
      if (chatScrollRef.current) {
        chatScrollRef.current.scrollTop = chatScrollRef.current.scrollHeight;
      }
    }, 50);

    const abortController = new AbortController();
    abortControllerRef.current = abortController;

    const currentConfig =
      aiConfig.provider === "custom" || aiConfig.provider === "ollama" || aiConfig.apiKey
        ? aiConfig
        : aiService.getConfig();

    try {
      // Build dynamic system prompt with fresh RAG retrieved context
      const systemPrompt = aiService.buildSystemPrompt({
        profile,
        resonators,
        catalog,
        retrievedContext: ragResult.contextText,
        userMessage: prompt,
      });

      // Prepare payload for OpenAI format
      // Filter out UI greetings and error messages so conversation starts with a user turn
      // Keep only the last 12 turns: old turns cost tokens and can anchor the
      // model on earlier mistakes (the system prompt re-grounds every turn).
      const conversationHistory = newMessages
        .filter(
          (m) =>
            m.id !== "welcome-msg" &&
            !m.id.startsWith("welcome-") &&
            !m.id.startsWith("err-") &&
            !m.content.startsWith("**⚠️ Transmission Interrupted")
        )
        .slice(-12)
        .map((m) => ({
          role: m.role,
          content: m.content,
        }));
      // Providers (Gemini especially) require the conversation to open with a user turn.
      while (conversationHistory.length > 1 && conversationHistory[0].role !== "user") {
        conversationHistory.shift();
      }

      const payloadMessages = [
        { role: "system" as const, content: systemPrompt },
        ...conversationHistory,
      ];

      let streamedAccumulated = "";
      let reasoningAccumulated = "";

      await aiService.sendMessageStream(
        payloadMessages,
        { ...currentConfig, thinking: thinkingEnabled },
        (chunk) => {
          streamedAccumulated += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: splitFollowUps(streamedAccumulated).text, sources: ragResult.sources }
                : m
            )
          );
        },
        abortController.signal,
        0,
        (reasoningChunk) => {
          reasoningAccumulated += reasoningChunk;
          setMessages((prev) =>
            prev.map((m) => (m.id === assistantMsgId ? { ...m, reasoning: reasoningAccumulated } : m))
          );
        }
      );

      const { followUps: suggestedFollowUps } = splitFollowUps(streamedAccumulated);
      if (suggestedFollowUps.length > 0) {
        setMessages((prev) =>
          prev.map((m) => (m.id === assistantMsgId ? { ...m, followUps: suggestedFollowUps } : m))
        );
      }

      // If empty content arrived
      if (!streamedAccumulated.trim()) {
        setMessages((prev) =>
          prev.map((m) =>
            m.id === assistantMsgId
              ? {
                  ...m,
                  content: "No response text received from provider. Please check model and settings.",
                  sources: ragResult.sources,
                }
              : m
          )
        );
      }

      // Only pops a toast when you are on another page.
      notifyChatFinished("done");
    } catch (err: any) {
      if (err?.message === "Generation stopped.") {
        // User clicked stop - keep whatever was streamed
        return;
      }

      const errMsg = err?.message || "An unexpected error occurred while communicating with the AI.";
      console.error("[Sola Error]:", err);
      setErrorMsg(errMsg);

      const providerLabel = currentConfig.provider === "custom"
        ? `Custom Endpoint (${currentConfig.model})`
        : DEFAULT_PROVIDER_PRESETS[currentConfig.provider]?.name || currentConfig.provider;

      setMessages((prev) =>
        prev.map((m) =>
          m.id === assistantMsgId
            ? {
                ...m,
                content: `**⚠️ Transmission Interrupted: ${errMsg}**\n\nError from **${providerLabel}**. Please verify your endpoint URL, model ID, and API key in **Settings**, or click **Retry Prompt**.`,
              }
            : m
        )
      );
      notifyChatFinished("error");
    } finally {
      setLoading(false);
      abortControllerRef.current = null;
    }
  }

  function handleResetChat() {
    const resetMsg: ChatMessage = {
      id: `welcome-${Date.now()}`,
      role: "assistant",
      content: `**Solaris-3 Tactical Terminal Reset.**\n\nContext cleared. Account telemetry for Rover **${profile?.nickname || "Rover"}** remains loaded. What would you like to analyze next?`,
      timestamp: Date.now(),
    };
    setMessages([resetMsg]);
    try {
      localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify([resetMsg]));
    } catch {
      // Ignore
    }
    setErrorMsg(null);
  }

  const ownedCount = useMemo(() => resonators?.filter((r) => r.owned).length ?? 0, [resonators]);

  // Names of the Resonators on this account, best builds first. Quick prompts only ever mention these.
  const ownedNames = useMemo(() => {
    if (!resonators || !catalog) return [] as string[];
    const byId = new Map(catalog.map((c) => [c.id, c.name]));
    const rank = (s?: string) => (s === "Optimized" ? 0 : s === "Recommended" ? 1 : 2);
    return resonators
      .filter((r) => r.owned)
      .sort((a, b) => rank(a.buildStatus) - rank(b.buildStatus))
      .map((r) => byId.get(r.characterId))
      .filter((n): n is string => Boolean(n));
  }, [resonators, catalog]);

  const suggestedPrompts = useMemo(() => {
    const first = ownedNames[0];
    const second = ownedNames[1] ?? first;
    return [
      "Analyze my account's combat readiness and top build priorities.",
      first
        ? `Evaluate my ${first}'s equipped weapon and combat stats against Kuro benchmarks.`
        : "Which weapons should I prioritize for the Resonators I own?",
      ownedNames.length >= 3
        ? "Which 3-character team should I build using my current roster?"
        : "Which Resonators should I pull for next to build a strong team?",
      second
        ? `What Echo stats and Forte skills should I prioritize for ${second}?`
        : "What Echo stats and Forte skills should I prioritize for my main DPS?",
    ];
  }, [ownedNames]);

  const followUpFallback = useMemo(() => {
    const first = ownedNames[0];
    return [
      first ? `Which Echoes should I farm for ${first}?` : "Which Echoes should I farm first?",
      "What should I upgrade first with my current resources?",
      ownedNames.length > 1 ? "Compare this with another Resonator on my roster." : "Which Resonator should I build next?",
    ];
  }, [ownedNames]);

  const nickname = profile?.nickname || "Rover";
  const unionLevel = profile?.unionLevel;

  // Greeting/reset messages are replaced by the welcome hero, so they are not rendered as chat turns.
  const visibleMessages = useMemo(() => messages.filter((m) => !m.id.startsWith("welcome")), [messages]);
  const hasUserMessages = visibleMessages.some((m) => m.role === "user");
  // Rail entries: each user message with a short preview of Sola's reply. Capped so the rail stays compact.
  const navItems = visibleMessages
    .flatMap((m, i) => {
      if (m.role !== "user") return [];
      const reply = visibleMessages[i + 1];
      const summary =
        reply?.role === "assistant"
          ? reply.content.replace(/[*#`>|_\[\]]/g, "").replace(/\s+/g, " ").trim().slice(0, 140)
          : "";
      return [{ id: m.id, title: m.content, summary }];
    })
    .slice(-30);
  const lastVisible = visibleMessages[visibleMessages.length - 1];
  // Thinking phase: request sent, no answer text yet. Aurora is on, the idle glow is off.
  const thinkingPhase = loading && !(lastVisible?.role === "assistant" && lastVisible.content?.trim());
  // Once a chat has started the idle breathing glow goes away. "thinking" is the mode with the glow faded out
  // (the aurora takes over), so it doubles as the "hidden" state. The typing glow near the composer still shows.
  const isTyping = composerFocused || Boolean(input.trim());
  const glowMode: "idle" | "typing" | "thinking" = thinkingPhase
    ? "thinking"
    : isTyping
      ? "typing"
      : hasUserMessages
        ? "thinking"
        : "idle";
  // Chat text fades out toward the composer by masking the scroller itself. There is no solid overlay, so the
  // glow and the aurora stay fully visible behind the chips and the input.
  const chatFadeMask = `linear-gradient(to bottom, #000 0, #000 calc(100% - ${Math.max(composerHeight - 44, 0)}px), transparent calc(100% - ${Math.round(composerHeight * 0.35)}px))`;
  const chatFadeStyle = { maskImage: chatFadeMask, WebkitMaskImage: chatFadeMask };
  const responseComplete =
    hasUserMessages &&
    !loading &&
    !errorMsg &&
    lastVisible?.role === "assistant" &&
    Boolean(lastVisible.content?.trim());

  function handleComposerKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      handleSendMessage();
    }
  }

  function toggleThinking() {
    setThinkingEnabled((prev) => {
      const next = !prev;
      try {
        localStorage.setItem(THINKING_STORAGE_KEY, next ? "on" : "off");
      } catch {
        // Ignore storage errors
      }
      return next;
    });
  }

  function reasoningOpen(msg: ChatMessage, thinking: boolean): boolean {
    const override = openReasoning[msg.id];
    if (override && override.phase === (thinking ? "thinking" : "done")) return override.open;
    return thinking;
  }

  function toggleReasoning(msg: ChatMessage, thinking: boolean) {
    const next = !reasoningOpen(msg, thinking);
    setOpenReasoning((prev) => ({ ...prev, [msg.id]: { open: next, phase: thinking ? "thinking" : "done" } }));
  }

  async function handleCopy(msg: ChatMessage) {
    try {
      await navigator.clipboard.writeText(msg.content);
      setCopiedId(msg.id);
      setTimeout(() => setCopiedId((cur) => (cur === msg.id ? null : cur)), 1500);
    } catch {
      // Clipboard may be unavailable; ignore.
    }
  }

  return (
    <>
      <div className="-mb-12">
        {/* FOCUS STAGE */}
        <div className="relative isolate flex h-screen min-h-[620px] flex-col overflow-hidden bg-[var(--bg)]">
          {/* Ambient layers */}
          <div aria-hidden="true" data-mode={glowMode} className="wuwa-glow -z-10" />
          <div className="pointer-events-none absolute inset-0 -z-10 bg-[linear-gradient(rgba(252,238,227,0.022)_1px,transparent_1px)] bg-[length:100%_48px]" />
          {/* Aurora: only alive while Sola is thinking (request sent, no answer text yet). */}
          <div
            aria-hidden="true"
            className={cn(
              "pointer-events-none absolute inset-0 -z-10 overflow-hidden transition-opacity duration-1000",
              thinkingPhase ? "opacity-100" : "opacity-0"
            )}
          >
            <div className="wuwa-aurora-sweep" />
            <div className="wuwa-aurora wuwa-aurora-a" />
            <div className="wuwa-aurora wuwa-aurora-b" />
            <div className="wuwa-aurora wuwa-aurora-c" />
            <div className="wuwa-aurora wuwa-aurora-d" />
            <div className="wuwa-aurora-floor" />
          </div>

          {!hasSyncedAccount && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0f0f0e] p-6">
              <div className="w-full max-w-md space-y-4 border border-[#ddbf61]/30 bg-[var(--surface)] p-6 text-center shadow-2xl">
                <div className="mx-auto flex h-12 w-12 items-center justify-center border border-[#ddbf61]/30 bg-[#ddbf61]/10">
                  <Lock className="h-5 w-5 text-[#ddbf61]" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-semibold text-[var(--text-primary)]">Kuro Sync Required</h3>
                  <p className="text-sm leading-relaxed text-[var(--text-secondary)]">
                    Sync your Wuthering Waves account before using Sola. Sola is locked until verified account data is available.
                  </p>
                </div>
                <Button onClick={() => setKuroSyncOpen(true)} className="gap-2">
                  <Cloud className="h-4 w-4" />
                  <span>Sync Kuro Account</span>
                </Button>
              </div>
            </div>
          )}

          {/* Top bar */}
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-2 px-4 pb-3 pt-4 sm:px-6">
            <div className="flex items-center gap-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">
              <Bot className="h-3.5 w-3.5 text-[#ddbf61]" />
              <span className="text-[#ddbf61]" title="Solaris Operations & Liaison Assistant">
                Sola
              </span>
              <span>/ Tactical Intelligence</span>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex h-[30px] items-center gap-2 border border-[var(--border)] bg-[#1b1b19]/85 px-3 text-[11px] text-[var(--text-secondary)]">
                <span className="block h-1.5 w-1.5 bg-[#70c99b]" />
                <span>
                  {nickname}
                  {profile?.uid ? ` · UID ${maskUid(profile.uid)}` : ""}
                </span>
              </div>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="h-[30px] cursor-pointer border border-[var(--border)] bg-[#1b1b19]/85 px-3 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[#ddbf61]/50 hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                title="AI provider settings"
              >
                {aiConfig.model} ▾
              </button>
              <button
                type="button"
                onClick={handleResetChat}
                className="h-[30px] cursor-pointer border border-[var(--border)] bg-[#1b1b19]/85 px-3 text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[var(--danger)]/50 hover:text-[var(--danger)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                title="Clear conversation history"
              >
                New chat
              </button>
              <button
                type="button"
                onClick={() => setContextOpen((v) => !v)}
                aria-expanded={contextOpen}
                className="h-[30px] cursor-pointer border border-[#ddbf61]/40 bg-[#ddbf61]/10 px-3 text-[11px] text-[#ddbf61] transition-colors hover:bg-[#ddbf61]/20 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
              >
                Context ▸
              </button>
            </div>
          </div>

          {/* Jump to Latest Button (visible only when scrolled up) */}
          {showJumpToLatest && (
            <button
              type="button"
              onClick={scrollToLatest}
              style={{ bottom: composerHeight + 12 }}
              className="absolute left-1/2 z-20 flex h-9 w-9 -translate-x-1/2 items-center justify-center rounded-full border border-[#ddbf61]/50 bg-[#242421] text-[#ddbf61] shadow-lg shadow-black/30 transition-colors hover:bg-[#ddbf61]/15 hover:border-[#ddbf61] cursor-pointer"
              title="Jump to the latest message"
              aria-label="Jump to the latest message"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}

          {/* Message rail: one tick per message you sent. Hover for a preview, click to jump. */}
          {navItems.length > 1 && (
            <nav
              aria-label="Your messages"
              className="absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col lg:flex"
            >
              {navItems.map((item) => {
                const active = item.id === activeNavId;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => scrollToMessage(item.id)}
                    onMouseEnter={() => setHoverNavId(item.id)}
                    onMouseLeave={() => setHoverNavId((cur) => (cur === item.id ? null : cur))}
                    onFocus={() => setHoverNavId(item.id)}
                    onBlur={() => setHoverNavId((cur) => (cur === item.id ? null : cur))}
                    aria-label={`Go to message: ${item.title.slice(0, 60)}`}
                    aria-current={active ? "true" : undefined}
                    className="group relative flex h-[10px] w-8 cursor-pointer items-center focus-visible:outline-none"
                  >
                    <span
                      className={cn(
                        "block h-px transition-all duration-200",
                        active
                          ? "w-6 bg-[#ddbf61]"
                          : "w-3 bg-[#929290]/60 group-hover:w-5 group-hover:bg-[#c1b9ae] group-focus-visible:w-5 group-focus-visible:bg-[#ddbf61]"
                      )}
                    />
                    {hoverNavId === item.id && (
                      <div className="pointer-events-none absolute left-full top-1/2 ml-3 w-[280px] -translate-y-1/2 border border-[var(--border)] bg-[#1b1b19] p-3 text-left shadow-xl shadow-black/40">
                        <div className="truncate text-xs font-semibold text-[var(--text-primary)]">{item.title}</div>
                        {item.summary && (
                          <div className="mt-1.5 line-clamp-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                            {item.summary}
                          </div>
                        )}
                      </div>
                    )}
                  </button>
                );
              })}
            </nav>
          )}

          {/* Conversation (scrolls) */}
          <div
            ref={chatScrollRef}
            onScroll={handleChatScroll}
            onWheel={handleWheel}
            onTouchMove={handleTouchMove}
            onPointerDown={(e) => {
              if (e.target === e.currentTarget) chatDraggingRef.current = true;
            }}
            style={chatFadeStyle}
            className="min-h-0 flex-1 overflow-y-auto px-4 sm:px-6"
          >
            <div
              ref={chatContentRef}
              style={{ paddingBottom: Math.max(composerHeight - 40, 64) }}
              className="mx-auto flex w-full max-w-[760px] flex-col gap-6 pt-4"
            >
            {/* Welcome hero (before the first message) */}
            {!hasUserMessages && (
              <m.div
                variants={stagger(0.07)}
                initial="hidden"
                animate="show"
                className="flex flex-col items-center pt-6 sm:pt-14"
              >
                <m.div
                  variants={fadeUp}
                  className="flex h-14 w-14 items-center justify-center border border-[#ddbf61] bg-[#ddbf61]/10"
                >
                  <Bot className="h-[26px] w-[26px] text-[#ddbf61]" />
                </m.div>
                <m.h1
                  variants={fadeUp}
                  className="mt-5 text-center text-4xl font-semibold tracking-[-0.05em] text-[var(--text-primary)] sm:text-[44px]"
                >
                  Welcome, <span className="text-[#ddbf61]">{nickname}.</span>
                </m.h1>
                <m.p
                  variants={fadeUp}
                  className="mt-3 max-w-[460px] text-center text-[13px] leading-relaxed text-[var(--text-secondary)]"
                >
                  Hey, it's me, it's Sola, ask me anything. Builds, Echo tuning, team planning or progression.
                </m.p>
                <m.div variants={stagger(0.06)} className="mt-8 grid w-full grid-cols-1 gap-2.5 sm:grid-cols-2">
                  {suggestedPrompts.map((prompt, idx) => (
                    <m.div key={idx} variants={fadeUp}>
                    <button
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      disabled={!hasSyncedAccount || loading}
                      className="h-full w-full cursor-pointer border border-[var(--border)] bg-[#1b1b19]/90 p-4 text-left text-[var(--text-primary)] transition-colors hover:border-[#ddbf61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      <div className="font-mono text-[9px] uppercase tracking-[0.18em] text-[#ddbf61]">
                        {PROMPT_LABELS[idx]}
                      </div>
                      <div className="mt-2 text-[13px] font-semibold leading-snug">{prompt}</div>
                    </button>
                    </m.div>
                  ))}
                </m.div>
              </m.div>
            )}

            {hasUserMessages &&
              visibleMessages.map((msg) => {
                const isLast = msg.id === lastVisible?.id;

                if (msg.role === "user") {
                  return (
                    <m.div
                      key={msg.id}
                      data-user-msg={msg.id}
                      initial={{ opacity: 0, y: 8 }}
                      animate={{ opacity: 1, y: 0 }}
                      transition={TRANSITION.base}
                      className="ml-auto flex max-w-[88%] gap-3.5"
                    >
                      <div className="flex min-w-0 flex-col items-end">
                        <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[var(--text-secondary)]">
                          {nickname}
                          {unionLevel ? (
                            <span className="text-[var(--text-muted)]"> · Union Lv. {unionLevel}</span>
                          ) : null}
                        </div>
                        <div className="whitespace-pre-wrap break-words border border-[#ddbf61]/30 bg-[#29271f] px-4 py-3 text-sm leading-relaxed text-[var(--text-primary)]">
                          {msg.content}
                        </div>
                      </div>
                      <div
                        aria-hidden="true"
                        className="mt-px flex h-[30px] w-[30px] shrink-0 items-center justify-center border border-[#ddbf61]/50 bg-gradient-to-br from-[#3a3526] to-[#242421] text-[13px] font-bold text-[#ddbf61]"
                      >
                        {nickname.charAt(0).toUpperCase()}
                      </div>
                    </m.div>
                  );
                }

                const generating = loading && isLast;

                return (
                  <m.div
                    key={msg.id}
                    initial={{ opacity: 0, y: 8 }}
                    animate={{ opacity: 1, y: 0 }}
                    transition={TRANSITION.base}
                    className="flex gap-3.5"
                  >
                    <div className="mt-px flex h-[30px] w-[30px] shrink-0 items-center justify-center border border-[#ddbf61]/45 bg-[#ddbf61]/10 text-[#ddbf61]">
                      <Bot className="h-[15px] w-[15px]" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#ddbf61]">Sola</div>
                      {!msg.content && generating ? (
                        <div className="flex flex-wrap items-start gap-2.5 py-0.5 text-[13px] text-[#ddbf61]">
                          <span className="relative mt-[5px] flex h-2 w-2 shrink-0">
                            <span className="absolute inset-0 animate-ping bg-[#ddbf61]/40" />
                            <span className="relative block h-2 w-2 bg-[#ddbf61]" />
                          </span>
                          {msg.reasoning ? (
                            <button
                              type="button"
                              onClick={() => toggleReasoning(msg, true)}
                              aria-expanded={reasoningOpen(msg, true)}
                              className="inline-flex min-w-0 flex-1 cursor-pointer items-start gap-1.5 text-left hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                            >
                              <span className="wuwa-think-pulse">{thinkingLabel || "Sola is reading your account data..."}</span>
                              <ChevronRight
                                className={cn("mt-0.5 h-3.5 w-3.5 shrink-0 transition-transform", reasoningOpen(msg, true) && "rotate-90")}
                              />
                            </button>
                          ) : (
                            <span className="wuwa-think-pulse min-w-0 flex-1">{thinkingLabel || "Sola is reading your account data..."}</span>
                          )}
                          {msg.reasoning && <ReasoningPanel text={msg.reasoning} open={reasoningOpen(msg, true)} />}
                        </div>
                      ) : (
                        <>
                          {msg.reasoning && (
                            <div className="mb-3 flex flex-wrap items-center">
                              <button
                                type="button"
                                onClick={() => toggleReasoning(msg, false)}
                                aria-expanded={reasoningOpen(msg, false)}
                                className="inline-flex cursor-pointer items-center gap-1.5 font-mono text-[10px] uppercase tracking-wider text-[#929290] transition-colors hover:text-[#ddbf61] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                              >
                                <ChevronRight
                                  className={cn("h-3 w-3 transition-transform", reasoningOpen(msg, false) && "rotate-90")}
                                />
                                <span>{generating ? "Thinking" : "Thought process"}</span>
                              </button>
                              <ReasoningPanel text={msg.reasoning} open={reasoningOpen(msg, false)} />
                            </div>
                          )}
                          <div className="text-sm leading-relaxed text-[var(--text-secondary)]">
                            <MarkdownRenderer content={msg.content} />
                            {generating && (
                              <span className="ml-1 inline-block h-3.5 w-1.5 animate-pulse bg-[#ddbf61] align-middle" />
                            )}
                          </div>
                          {!generating && (
                            <div className="mt-3.5 flex items-center justify-between gap-3 border-t border-[#383832]/70 pt-2.5">
                              <div className="flex flex-wrap items-center gap-1.5">
                                {msg.sources && msg.sources.length > 0 && (
                                  <>
                                    <span className="mr-1 flex items-center gap-1 font-mono text-[10px] uppercase tracking-wider text-[#929290]">
                                      <BookOpen className="h-3 w-3 text-[#ddbf61]" /> Grounded in
                                    </span>
                                    {msg.sources.map((src, idx) => (
                                      <span
                                        key={idx}
                                        className="inline-flex items-center gap-1 border border-[#ddbf61]/30 bg-[#1b1b19] px-2 py-0.5 text-[10px] text-[#c1b9ae]"
                                      >
                                        <ShieldCheck className="h-2.5 w-2.5 text-[#ddbf61]" />
                                        <span>{src}</span>
                                      </span>
                                    ))}
                                  </>
                                )}
                              </div>
                              <button
                                type="button"
                                onClick={() => handleCopy(msg)}
                                aria-label="Copy answer"
                                title="Copy answer"
                                className="flex h-7 w-[30px] shrink-0 cursor-pointer items-center justify-center text-[#929290] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                              >
                                {copiedId === msg.id ? (
                                  <Check className="h-3.5 w-3.5 text-[#70c99b]" />
                                ) : (
                                  <Copy className="h-3.5 w-3.5" />
                                )}
                              </button>
                            </div>
                          )}
                        </>
                      )}
                    </div>
                  </m.div>
                );
              })}

            {/* Error Message */}
            {errorMsg && (
              <div className="rounded-[6px] border border-[#E47777]/50 bg-[#E47777]/10 p-3 text-xs text-[#E47777] flex items-start gap-2.5">
                <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5" />
                <div className="space-y-1.5 flex-1 min-w-0">
                  <div className="font-bold flex items-center justify-between">
                    <span>Transmission Interrupted</span>
                    {lastPrompt && (
                      <button
                        type="button"
                        onClick={() => handleSendMessage(lastPrompt, true)}
                        className="px-2.5 py-1 rounded bg-[#E47777]/20 border border-[#E47777]/40 text-[#fceee3] hover:bg-[#E47777]/30 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>Retry Prompt</span>
                      </button>
                    )}
                  </div>
                  <div className="text-[11px] leading-relaxed break-words">{errorMsg}</div>
                  <button
                    type="button"
                    onClick={() => setSettingsOpen(true)}
                    className="text-[11px] underline font-bold mt-1 inline-block cursor-pointer text-[#ddbf61]"
                  >
                    Configure Model or API Settings →
                  </button>
                </div>
              </div>
            )}
            </div>
          </div>

          {/* Composer */}
          {/* The composer floats over the bottom of the chat. The chat scrolls underneath it and fades out via a mask
              on the scroller (see chatFadeStyle), so this wrapper needs no background of its own. */}
          <div
            ref={composerRef}
            className="pointer-events-none absolute inset-x-0 bottom-0 z-10 px-4 pb-5 pt-14 sm:px-6"
          >
            <div className="pointer-events-auto mx-auto flex w-full max-w-[760px] flex-col gap-2.5">
              {/* Follow-up suggestions: only once the response has fully completed */}
              {responseComplete && (
                <m.div
                  variants={stagger(0.05)}
                  initial="hidden"
                  animate="show"
                  className="flex flex-wrap gap-1.5"
                >
                  {(lastVisible?.followUps?.length ? lastVisible.followUps : followUpFallback).map((prompt) => (
                    <m.div key={prompt} variants={fadeUp}>
                    <button
                      type="button"
                      onClick={() => handleSendMessage(prompt)}
                      disabled={!hasSyncedAccount}
                      className="cursor-pointer border border-[var(--border)] bg-[#1b1b19] px-2.5 py-1.5 text-left text-[11px] text-[var(--text-secondary)] transition-colors hover:border-[#ddbf61] hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] disabled:cursor-not-allowed disabled:opacity-50"
                    >
                      {prompt}
                    </button>
                    </m.div>
                  ))}
                </m.div>
              )}

              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  handleSendMessage();
                }}
                className="border border-[var(--border)] bg-[var(--surface)]"
              >
                <label htmlFor="assistant-input" className="sr-only">
                  Message Sola
                </label>
                <textarea
                  id="assistant-input"
                  rows={2}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  onKeyDown={handleComposerKeyDown}
                  onFocus={() => setComposerFocused(true)}
                  onBlur={() => setComposerFocused(false)}
                  placeholder={
                    !hasSyncedAccount
                      ? "Sync your Kuro account to unlock Sola..."
                      : loading
                        ? "Sola is transmitting a response..."
                        : "Ask about builds, rotations, Echo sets, or teams..."
                  }
                  disabled={loading || !hasSyncedAccount}
                  className="block w-full resize-none border-0 bg-transparent px-[18px] pb-1.5 pt-4 text-sm leading-normal text-[var(--text-primary)] outline-none placeholder:text-[var(--text-muted)] disabled:cursor-not-allowed disabled:opacity-60"
                />
                <div className="flex items-center justify-between py-2 pl-[18px] pr-2.5">
                  <div className="flex flex-wrap items-center gap-3">
                    <div className="flex items-center gap-1.5 font-mono text-[10px] uppercase tracking-[0.1em] text-[var(--text-muted)]">
                      <Database className="h-[13px] w-[13px] text-[#ddbf61]" />
                      <span>RAG on · 59 guides</span>
                    </div>
                    <button
                      type="button"
                      onClick={toggleThinking}
                      aria-pressed={thinkingEnabled}
                      title={
                        thinkingEnabled
                          ? "Thinking on: reasoning models may think before answering"
                          : "Thinking off: asks local servers (custom/Ollama) to skip reasoning. Experimental."
                      }
                      className={cn(
                        "flex h-7 cursor-pointer items-center gap-1.5 border px-2 font-mono text-[10px] uppercase tracking-[0.1em] transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]",
                        thinkingEnabled
                          ? "border-[#ddbf61]/40 bg-[#ddbf61]/10 text-[#ddbf61]"
                          : "border-[var(--border)] text-[var(--text-muted)] hover:text-[var(--text-primary)]"
                      )}
                    >
                      <Brain className="h-[13px] w-[13px]" />
                      <span>Thinking {thinkingEnabled ? "on" : "off"}</span>
                    </button>
                  </div>
                  {loading ? (
                    <button
                      type="button"
                      onClick={handleStopGeneration}
                      className="flex h-9 cursor-pointer items-center gap-2 border border-[#E47777]/45 bg-[#E47777]/12 px-3.5 text-xs font-bold text-[#E47777] transition-colors hover:bg-[#E47777]/25 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#E47777]"
                      title="Stop generating"
                      aria-label="Stop generating"
                    >
                      <Square className="h-3 w-3 fill-current" />
                    </button>
                  ) : (
                    <button
                      type="submit"
                      disabled={!input.trim() || !hasSyncedAccount}
                      aria-label="Send message"
                      className="flex h-9 w-10 cursor-pointer items-center justify-center bg-[#ddbf61] text-[#0f0f0e] transition-colors hover:bg-[#c7a94f] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b19] disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <Send className="h-[17px] w-[17px]" />
                    </button>
                  )}
                </div>
              </form>
              <p className="text-center text-[11px] text-[var(--text-muted)]">
                Your API key stays in this browser. AI answers can be wrong, so check key stats in-game.
              </p>
            </div>
          </div>

          {/* CONTEXT DRAWER */}
          {contextOpen && (
            <aside className="absolute inset-y-0 right-0 z-20 flex w-[320px] max-w-full flex-col border-l border-[var(--border)] bg-[var(--surface)] shadow-2xl shadow-black/40">
              <div className="flex h-12 shrink-0 items-center justify-between border-b border-[var(--border)] px-4">
                <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[var(--text-muted)]">Context</span>
                <button
                  type="button"
                  onClick={() => setContextOpen(false)}
                  aria-label="Close context panel"
                  className="flex h-8 w-8 cursor-pointer items-center justify-center text-[#929290] transition-colors hover:text-[var(--text-primary)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="flex-1 space-y-3 overflow-y-auto p-3">
          {/* Account Context Status Card */}
          <div className="space-y-3 border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <ShieldCheck className="h-4 w-4 text-[#ddbf61]" />
                <span>Live Account Context</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-[#70C99B]/15 text-[#70C99B] border border-[#70C99B]/30">
                ACTIVE
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Rover Call-sign</span>
                <span className="font-bold text-[#fceee3]">{profile?.nickname || "Rover"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Player UID</span>
                <span className="font-mono text-[#ddbf61]">{profile?.uid || "Not Synced"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Union Level</span>
                <span className="font-mono text-[#fceee3]">{profile?.unionLevel || "—"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Synced Resonators</span>
                <span className="font-mono font-bold text-[#ddbf61]">{ownedCount} Acquired</span>
              </div>
            </div>

            <Link to="/resonators" className="block w-full">
              <Button variant="secondary" size="sm" className="w-full text-xs">
                <span>View Synced Roster</span>
                <ExternalLink className="h-3 w-3 ml-1" />
              </Button>
            </Link>
          </div>

          {/* RAG Knowledge Engine Status Card */}
          <div className="space-y-3 border border-[var(--border)] bg-[var(--surface)] p-4">
            <div className="flex items-center justify-between border-b border-[var(--border)] pb-2.5">
              <span className="flex items-center gap-1.5 text-xs font-semibold text-[var(--text-primary)]">
                <Database className="h-4 w-4 text-[#ddbf61]" />
                <span>RAG Knowledge Engine</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-[#ddbf61]/15 text-[#ddbf61] border border-[#ddbf61]/30">
                ENABLED
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-0.5 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Official Kuro Guides</span>
                <span className="font-mono text-[#fceee3]">{Object.keys(kuroGuides).length} Resonators Indexed</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-[#383832]/30">
                <span className="text-[#c1b9ae]">Live Banner Schedule</span>
                <span className="font-mono text-[#fceee3]">Version {prydwenService.getBanners().version} (Phase 1 & 2)</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[#c1b9ae]">Context Optimization</span>
                <span className="font-mono text-[#70C99B] font-bold">~80% Token Reduction</span>
              </div>
            </div>
          </div>

          {/* Config Quick Card */}
          <div className="flex flex-col justify-between space-y-2.5 border border-[var(--border)] bg-[#0f0f0e] p-4">
            <div className="flex items-center justify-between">
              <span className="text-[9px] font-semibold uppercase tracking-[0.16em] text-[var(--text-muted)]">
                Provider Configuration
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-[11px] font-semibold text-[#ddbf61] hover:underline focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
              >
                Change →
              </button>
            </div>
            <div className="text-xs space-y-1">
              <div className="flex justify-between text-[#c1b9ae]">
                <span>Provider:</span>
                <span className="font-semibold text-[#fceee3] uppercase">{aiConfig.provider}</span>
              </div>
              <div className="flex justify-between text-[#c1b9ae]">
                <span>Model:</span>
                <span className="font-mono text-[#ddbf61]">{aiConfig.model}</span>
              </div>
              <div className="flex justify-between text-[#c1b9ae]">
                <span>API Key:</span>
                <span className="font-mono text-[10px] text-[#929290]">
                  {aiConfig.apiKey ? "••••••••••••" : "Not set"}
                </span>
              </div>
            </div>
          </div>
              </div>
            </aside>
          )}
        </div>

      <KuroSyncModal open={kuroSyncOpen} onOpenChange={setKuroSyncOpen} />

      {/* PROVIDER SETTINGS MODAL */}
      <ProviderSettingsModal
        open={settingsOpen}
        onOpenChange={setSettingsOpen}
        config={aiConfig}
        onSaved={setAiConfig}
      />
      </div>
    </>
  );
}

const ALLOWED_CHAT_IMAGE_HOSTS = new Set([
  "api-v2.encore.moe",
  "api.encore.moe",
  "guide-res.aki-game.net",
  "cdn.prydwen.gg", // upcoming/leak banner artwork (CSP img-src already allows https:)
]);

function isAllowedChatImageUrl(raw: string): boolean {
  try {
    const url = new URL(raw);
    return url.protocol === "https:" && ALLOWED_CHAT_IMAGE_HOSTS.has(url.hostname);
  } catch {
    return false;
  }
}

function isSafeHttpsLink(raw: string): boolean {
  try {
    return new URL(raw).protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * Lightweight, safe in-browser Markdown renderer for assistant messages
 */
function MarkdownRenderer({ content }: { content: string }) {
  const containerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const onError = (event: Event) => {
      const target = event.target;
      if (!(target instanceof HTMLImageElement)) return;
      if (!el.contains(target)) return;
      const card = target.closest(".ai-img-card");
      if (card instanceof HTMLElement) card.style.display = "none";
    };
    el.addEventListener("error", onError, true);
    return () => el.removeEventListener("error", onError, true);
  }, [content]);

  const formattedHtml = useMemo(() => {
    const lines = content.split("\n");
    let inList = false;

    const htmlLines: string[] = [];

    for (let i = 0; i < lines.length; i++) {
      let line = lines[i];

      // Horizontal separator
      if (/^(\-{3,}|\={3,}|\*{3,})$/.test(line.trim())) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push('<hr class="border-[#383832] my-2" />');
        continue;
      }

      // Headings (H1 to H5)
      if (line.startsWith("##### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h6 class="font-bold text-[#ddbf61] text-xs mt-2 mb-1">${parseInlineMarkdown(line.slice(6))}</h6>`);
        continue;
      }
      if (line.startsWith("#### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h5 class="font-bold text-[#ddbf61] text-xs sm:text-[13px] mt-2.5 mb-1 flex items-center gap-1.5">${parseInlineMarkdown(line.slice(5))}</h5>`);
        continue;
      }
      if (line.startsWith("### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h4 class="font-bold text-[#fceee3] text-sm mt-3 mb-1.5">${parseInlineMarkdown(line.slice(4))}</h4>`);
        continue;
      }
      if (line.startsWith("## ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h3 class="font-bold text-[#ddbf61] text-sm md:text-base mt-3.5 mb-1.5">${parseInlineMarkdown(line.slice(3))}</h3>`);
        continue;
      }
      if (line.startsWith("# ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h2 class="font-extrabold text-[#fceee3] text-base md:text-lg mt-4 mb-2">${parseInlineMarkdown(line.slice(2))}</h2>`);
        continue;
      }

      // Blockquote
      if (line.startsWith("> ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<blockquote class="border-l-2 border-[#ddbf61] pl-3 py-1 my-2 bg-[#242421]/40 rounded-r text-[#c1b9ae] text-xs italic">${parseInlineMarkdown(line.slice(2))}</blockquote>`);
        continue;
      }

      // Markdown Table: Detect row and separator (|---|---|)
      const isTableRow = (str: string) => {
        const trimmed = str.trim();
        return trimmed.includes("|") && !trimmed.startsWith("#") && !trimmed.startsWith("```");
      };

      const isTableSeparator = (str: string) => {
        const trimmed = str.trim();
        return /^\|?\s*:?-+:?\s*(\s*\|\s*:?-+:?\s*)+\|?$/.test(trimmed);
      };

      if (isTableRow(line) && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }

        const headerRow = line;
        i++; // skip header row, now at separator line
        const separatorRow = lines[i];
        i++; // skip separator line, now at first data row

        const dataRows: string[] = [];
        while (i < lines.length && isTableRow(lines[i])) {
          if (!isTableSeparator(lines[i])) {
            dataRows.push(lines[i]);
          }
          i++;
        }
        i--; // compensate for loop step

        const splitCells = (rowStr: string) => {
          let trimmed = rowStr.trim();
          if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
          if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
          return trimmed.split("|").map((c) => c.trim());
        };

        const rawHeaders = splitCells(headerRow);
        // Move the artwork column (cells containing a markdown image) to the far left.
        const imgCol = rawHeaders.findIndex((_, ci) =>
          dataRows.some((r) => /!\[.*?\]\(.*?\)/.test(splitCells(r)[ci] ?? ""))
        );
        const order = rawHeaders.map((_, ci) => ci);
        if (imgCol > 0) {
          order.splice(imgCol, 1);
          order.unshift(imgCol);
        }
        const headers = order.map((ci) => rawHeaders[ci]);
        const sepCellsRaw = splitCells(separatorRow);
        const sepCells = order.map((ci) => sepCellsRaw[ci] ?? "");
        const alignments = sepCells.map((c) => {
          const left = c.startsWith(":");
          const right = c.endsWith(":");
          if (left && right) return "text-center";
          if (right) return "text-right";
          return "text-left";
        });

        let tableHtml = '<div class="my-3 overflow-x-auto rounded-[8px] border border-[#383832] bg-[#0f0f0e] shadow-md">';
        tableHtml += '<table class="w-full text-left text-xs border-collapse">';
        tableHtml += '<thead class="bg-[#242421] text-[#ddbf61] font-bold border-b border-[#383832] font-mono text-[11px] uppercase tracking-wider">';
        tableHtml += '<tr>';
        for (let c = 0; c < headers.length; c++) {
          const align = alignments[c] || "text-left";
          tableHtml += `<th class="py-2.5 px-3.5 border-r border-[#383832]/50 last:border-r-0 whitespace-nowrap ${align}">${parseInlineMarkdown(headers[c])}</th>`;
        }
        tableHtml += '</tr></thead>';

        tableHtml += '<tbody class="divide-y divide-[#383832]/40 text-[#c1b9ae]">';
        for (const dr of dataRows) {
          const rawCells = splitCells(dr);
          const cells = order.map((ci) => rawCells[ci] ?? "");
          tableHtml += '<tr class="hover:bg-[#1b1b19]/80 transition-colors">';
          for (let c = 0; c < headers.length; c++) {
            const align = alignments[c] || "text-left";
            const cellVal = cells[c] ?? "";
            let formattedCell = parseInlineMarkdown(cellVal, true);

            // Grade pill decoration (SS, S, S+, A, A+, B, C, D)
            if (/^(SS|S\+?|A\+?|B\+?|C|D)$/i.test(cellVal.trim())) {
              const grade = cellVal.trim().toUpperCase();
              const gradeColor =
                grade === "SS" || grade.startsWith("S")
                  ? "text-[#ddbf61] bg-[#ddbf61]/15 border-[#ddbf61]/30"
                  : grade.startsWith("A")
                  ? "text-[#ddbf61] bg-[#ddbf61]/15 border-[#ddbf61]/30"
                  : grade.startsWith("B")
                  ? "text-[#70C99B] bg-[#70C99B]/15 border-[#70C99B]/30"
                  : "text-[#c1b9ae] bg-[#383832]/40 border-[#383832]";
              formattedCell = `<span class="inline-block px-2.5 py-0.5 rounded font-mono font-bold text-xs border ${gradeColor}">${grade}</span>`;
            }
            tableHtml += `<td class="py-2.5 px-3.5 border-r border-[#383832]/30 last:border-r-0 leading-relaxed ${align}">${formattedCell}</td>`;
          }
          tableHtml += '</tr>';
        }
        tableHtml += '</tbody></table></div>';

        htmlLines.push(tableHtml);
        continue;
      }

      // Bullet points
      if (/^[\*\-]\s+/.test(line)) {
        if (!inList) {
          htmlLines.push('<ul class="list-disc list-inside space-y-1 my-1.5 text-[#c1b9ae]">');
          inList = true;
        }
        const bulletContent = line.replace(/^[\*\-]\s+/, "");
        htmlLines.push(`<li>${parseInlineMarkdown(bulletContent)}</li>`);
        continue;
      } else if (inList) {
        htmlLines.push("</ul>");
        inList = false;
      }

      // Empty line
      if (!line.trim()) {
        htmlLines.push('<div class="h-2"></div>');
        continue;
      }

      // Regular paragraph
      htmlLines.push(`<p class="leading-relaxed mb-1">${parseInlineMarkdown(line)}</p>`);
    }

    if (inList) {
      htmlLines.push("</ul>");
    }

    return decorateMentions(htmlLines.join(""));
  }, [content]);

  const [banners, setBanners] = useState<{ src: string; alt: string }[]>([]);
  const [lightbox, setLightbox] = useState<{ src: string; alt: string } | null>(null);
  // Hover preview for Resonator and element names (see entityMentions.ts). Coordinates are viewport pixels.
  const [tip, setTip] = useState<{ key: string; x: number; top: number; bottom: number } | null>(null);
  const tipMention = getMention(tip?.key);

  // The popup is positioned from a measured rect, so any scroll makes it stale: just close it.
  useEffect(() => {
    if (!tip) return;
    const close = () => setTip(null);
    window.addEventListener("scroll", close, true);
    return () => window.removeEventListener("scroll", close, true);
  }, [tip]);

  function showTip(el: HTMLElement) {
    const key = el.dataset.mention ?? "";
    const r = el.getBoundingClientRect();
    const next = { key, x: Math.round(r.left + r.width / 2), top: Math.round(r.top), bottom: Math.round(r.bottom) };
    setTip((p) => (p && p.key === next.key && p.x === next.x && p.top === next.top ? p : next));
  }

  // Landscape art inside table cells is lifted out of the table and shown large above the answer.
  // Portrait art stays as a thumbnail beside its row. Orientation comes from the loaded image size.
  useLayoutEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const scan = () => {
      const found: { src: string; alt: string }[] = [];
      let pending = false;
      el.querySelectorAll("td img").forEach((node) => {
        const img = node as HTMLImageElement;
        if (!img.naturalWidth || !img.naturalHeight) {
          pending = true;
          return;
        }
        if (img.naturalWidth / img.naturalHeight > 1.2) {
          if (!found.some((f) => f.src === img.src)) found.push({ src: img.src, alt: img.alt });
          const card = img.closest(".ai-img-card");
          if (card instanceof HTMLElement) card.style.display = "none";
        }
      });
      setBanners((prev) => {
        // While some images are still loading, keep what we already lifted so the strip does not flicker.
        const next = pending ? [...prev, ...found.filter((f) => !prev.some((p) => p.src === f.src))] : found;
        return JSON.stringify(prev) === JSON.stringify(next) ? prev : next;
      });
    };
    scan();
    const imgs = Array.from(el.querySelectorAll("td img"));
    imgs.forEach((i) => i.addEventListener("load", scan));
    return () => imgs.forEach((i) => i.removeEventListener("load", scan));
  }, [formattedHtml]);

  useEffect(() => {
    if (!lightbox) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setLightbox(null);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [lightbox]);

  return (
    <>
      {banners.length > 0 && (
        <div className={cn("mb-3 grid gap-3", banners.length === 1 ? "grid-cols-1" : "sm:grid-cols-2")}>
          {banners.map((b) => (
            <button
              key={b.src}
              type="button"
              onClick={() => setLightbox(b)}
              className="cursor-zoom-in overflow-hidden border border-[#383832] bg-[#0f0f0e] text-left shadow-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
            >
              <img src={b.src} alt={b.alt} className="block h-auto max-h-80 w-full object-contain" />
              <div className="flex items-center justify-between bg-[#1b1b19] px-2.5 py-1 font-mono text-[10px] text-[#c1b9ae]">
                <span>{b.alt}</span>
                <span className="text-[9px] font-semibold text-[#ddbf61]">Official Splash Art</span>
              </div>
            </button>
          ))}
        </div>
      )}
      <div
        ref={containerRef}
        className="space-y-0.5"
        onMouseOver={(e) => {
          const el = (e.target as HTMLElement).closest("[data-mention]") as HTMLElement | null;
          if (el) showTip(el);
          else setTip((p) => (p ? null : p));
        }}
        onMouseLeave={() => setTip(null)}
        onClick={(e) => {
          // Touch screens have no hover: a tap on a name shows the same popup.
          const mentionEl = (e.target as HTMLElement).closest("[data-mention]") as HTMLElement | null;
          if (mentionEl) {
            showTip(mentionEl);
            return;
          }
          const target = (e.target as HTMLElement).closest("[data-lightbox-src]") as HTMLElement | null;
          if (!target) return;
          const src = target.dataset.lightboxSrc ?? "";
          if (!isAllowedChatImageUrl(src)) return;
          setLightbox({ src, alt: target.dataset.lightboxAlt ?? "" });
        }}
        dangerouslySetInnerHTML={{ __html: formattedHtml }}
      />
      {lightbox &&
        createPortal(
          <div
            role="dialog"
            aria-modal="true"
            aria-label={lightbox.alt || "Artwork"}
            className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
            onClick={() => setLightbox(null)}
          >
            <button
              type="button"
              onClick={() => setLightbox(null)}
              aria-label="Close image"
              className="absolute right-4 top-4 flex h-9 w-9 cursor-pointer items-center justify-center border border-[#383832] bg-[#1b1b19] text-[#c1b9ae] transition-colors hover:text-[#fceee3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
            >
              <X className="h-4 w-4" />
            </button>
            <figure className="flex max-h-full max-w-full flex-col items-center gap-2" onClick={(e) => e.stopPropagation()}>
              <img
                src={lightbox.src}
                alt={lightbox.alt}
                className="block max-h-[86vh] max-w-[94vw] border border-[#383832] bg-[#0f0f0e] object-contain"
              />
              {lightbox.alt && (
                <figcaption className="font-mono text-[11px] uppercase tracking-wider text-[#c1b9ae]">
                  {lightbox.alt}
                </figcaption>
              )}
            </figure>
          </div>,
          document.body
        )}
      {tip &&
        tipMention &&
        createPortal(
          <div
            role="tooltip"
            style={{
              left: Math.min(Math.max(tip.x, 56), window.innerWidth - 56),
              top: tip.top < 120 ? tip.bottom + 8 : tip.top - 8,
              transform: tip.top < 120 ? "translate(-50%, 0)" : "translate(-50%, -100%)",
            }}
            className="pointer-events-none fixed z-[90] flex flex-col items-center gap-1.5 border border-[#383832] bg-[#1b1b19] p-2 shadow-xl shadow-black/50"
          >
            <img
              src={tipMention.kind === "resonator" ? tipMention.head : tipMention.icon}
              alt=""
              referrerPolicy="no-referrer"
              onError={(e) => {
                e.currentTarget.style.display = "none";
              }}
              className={cn(
                "block bg-[#0f0f0e]",
                tipMention.kind === "resonator" ? "h-16 w-16 object-cover" : "h-10 w-10 object-contain"
              )}
            />
            <span className="font-mono text-[10px] uppercase tracking-wider text-[#c1b9ae]">{tipMention.label}</span>
          </div>,
          document.body
        )}
    </>
  );
}

function formatInlineEscaped(escaped: string): string {
  // Bold **text**
  escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-[#fceee3]">$1</strong>');
  // Italic *text*
  escaped = escaped.replace(/\*(.*?)\*/g, '<em class="italic text-[#c1b9ae]">$1</em>');
  // Inline code `code`
  escaped = escaped.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-[#0f0f0e] text-[#ddbf61] font-mono text-[11px] border border-[#383832]">$1</code>');
  return escaped;
}

function parseInlineMarkdown(text: string, compact = false): string {
  const slots: string[] = [];
  const stash = (html: string) => `\u0000${slots.push(html) - 1}\u0000`;
  let s = escapeHtml(text.replace(/\u0000/g, ""));

  // Markdown images: ![alt](url) - only allow known safe https hosts
  s = s.replace(/!\[(.*?)\]\((.*?)\)/g, (_m, alt: string, url: string) => {
    const rawUrl = unescapeHtml(url);
    if (!isAllowedChatImageUrl(rawUrl)) return alt;
    const safeUrl = escapeHtml(new URL(rawUrl).href);
    // Inside table cells: small uncropped thumbnail that opens the full art in a new tab.
    if (compact) {
      return stash(`<button type="button" data-lightbox-src="${safeUrl}" data-lightbox-alt="${alt}" title="${alt}" class="ai-img-card inline-block cursor-zoom-in"><img src="${safeUrl}" alt="${alt}" class="block h-24 w-auto max-w-[140px] border border-[#383832] bg-[#0f0f0e] object-contain" loading="lazy" /></button>`);
    }
    return stash(`<div class="ai-img-card my-2.5 w-fit max-w-full rounded-[8px] overflow-hidden border border-[#383832] bg-[#0f0f0e] shadow-lg"><img src="${safeUrl}" alt="${alt}" data-lightbox-src="${safeUrl}" data-lightbox-alt="${alt}" class="block h-auto max-h-72 w-auto max-w-full cursor-zoom-in object-contain" loading="lazy" /><div class="px-2.5 py-1 bg-[#1b1b19] text-[10px] text-[#c1b9ae] font-mono flex items-center justify-between"><span>${alt}</span><span class="text-[9px] text-[#ddbf61] font-semibold">Official Splash Art</span></div></div>`);
  });

  // Markdown links: [text](url) - only allow https links
  s = s.replace(/\[(.*?)\]\((.*?)\)/g, (_m, label: string, url: string) => {
    const l = formatInlineEscaped(label);
    const rawUrl = unescapeHtml(url);
    if (!isSafeHttpsLink(rawUrl)) return l;
    const safeUrl = escapeHtml(new URL(rawUrl).href);
    return stash(`<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-[#ddbf61] hover:underline font-bold inline-flex items-center gap-0.5">${l}</a>`);
  });

  // Models often use <br> for line breaks inside table cells; the text was escaped, so restore just that tag.
  s = s.replace(/&lt;br\s*\/?&gt;/gi, "<br />");

  s = formatInlineEscaped(s);
  const re = /\u0000(\d+)\u0000/g;
  for (let i = 0; i <= slots.length && /\u0000\d+\u0000/.test(s); i++) {
    s = s.replace(re, (_m, n: string) => slots[Number(n)] ?? _m);
  }
  return s;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function unescapeHtml(str: string): string {
  return str
    .replace(/&#039;/g, "'")
    .replace(/&quot;/g, '"')
    .replace(/&gt;/g, ">")
    .replace(/&lt;/g, "<")
    .replace(/&amp;/g, "&");
}
