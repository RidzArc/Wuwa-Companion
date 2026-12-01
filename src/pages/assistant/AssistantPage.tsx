import { useState, useRef, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import { useLiveQuery } from "dexie-react-hooks";
import {
  Bot,
  Send,
  Square,
  Settings,
  ShieldCheck,
  RotateCcw,
  User,
  ExternalLink,
  AlertTriangle,
  CheckCircle2,
  Lock,
  Eye,
  EyeOff,
  Cpu,
  BookOpen,
  Database,
  ArrowDown,
  Cloud,
} from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";
import { Button } from "@/components/ui/Button";
import { KuroSyncModal } from "@/components/domain/KuroSyncModal";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/Dialog";
import { accountDb } from "@/data/db/accountDb";
import { catalogRepo } from "@/data/repositories/catalogRepo";
import { resonatorsRepo } from "@/data/repositories/resonatorsRepo";
import {
  aiService,
  DEFAULT_PROVIDER_PRESETS,
  type AIConfig,
  type AIProvider,
  type ChatMessage,
} from "@/services/aiService";
import { retrieveKnowledgeContext } from "@/services/rag/ragRetriever";
import { CURRENT_BANNER_WATCH } from "@/data/seed/banner-watch-data";
import { cn } from "@/lib/cn";
import type { ResonatorInstance, CharacterCatalogItem, UserProfile } from "@/domain/types";

const SUGGESTED_PROMPTS = [
  "Analyze my account's combat readiness and top build priorities.",
  "Evaluate my Cantarella's equipped weapon and combat stats against Kuro benchmarks.",
  "Which 3-character team should I build using my current roster?",
  "What Echo stats and Forte skills should I prioritize for Lynae?",
];

const CHAT_STORAGE_KEY = "wuwa_assistant_chat_history_v1";

export function AssistantPage() {
  const [messages, setMessages] = useState<ChatMessage[]>(() => {
    try {
      const saved = localStorage.getItem(CHAT_STORAGE_KEY);
      if (saved) {
        const parsed: ChatMessage[] = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed;
        }
      }
    } catch {
      // Fallback to default welcome message
    }

    return [
      {
        id: "welcome-msg",
        role: "assistant",
        content: `**Solaris-3 Tactical Terminal Online.**\n\nI am your dedicated Wuthering Waves analytical companion. I have initialized with your **live in-game account context** (synced Resonators, equipped weapons, Echo sets, and Kuro proficiency ratings).\n\n*Strict Domain Security active: My subroutines are exclusively focused on Wuthering Waves tactics, builds, rotations, and progression.* How can I assist your expedition today?`,
        timestamp: Date.now(),
      },
    ];
  });

  const [input, setInput] = useState("");
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [lastPrompt, setLastPrompt] = useState<string>("");

  // Settings Modal State
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [kuroSyncOpen, setKuroSyncOpen] = useState(false);
  const [aiConfig, setAiConfig] = useState<AIConfig>(() => aiService.getConfig());
  const [showApiKey, setShowApiKey] = useState(false);
  const [testingConnection, setTestingConnection] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; message: string } | null>(null);

  const chatScrollRef = useRef<HTMLDivElement>(null);
  const userScrolledUpRef = useRef(false);
  const [showJumpToLatest, setShowJumpToLatest] = useState(false);
  const abortControllerRef = useRef<AbortController | null>(null);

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

  // Monitor user scrolling inside chat container
  function handleChatScroll() {
    if (!chatScrollRef.current) return;
    const { scrollTop, scrollHeight, clientHeight } = chatScrollRef.current;
    const distanceFromBottom = scrollHeight - scrollTop - clientHeight;
    // If user scrolled back down within 30px of bottom, resume auto-scroll
    if (distanceFromBottom <= 30) {
      userScrolledUpRef.current = false;
      setShowJumpToLatest(false);
    } else {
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

  // Persist chat history to localStorage
  useEffect(() => {
    try {
      const validMessages = messages.filter((m) => m.content && m.content.trim().length > 0);
      if (validMessages.length > 0) {
        localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(validMessages));
      }
    } catch {
      // Ignore localStorage errors
    }
  }, [messages]);

  // Handle provider preset change in settings
  function handleProviderChange(newProvider: AIProvider) {
    const preset = DEFAULT_PROVIDER_PRESETS[newProvider];
    setAiConfig((prev) => ({
      ...prev,
      provider: newProvider,
      baseUrl: preset.baseUrl,
      model: preset.defaultModel,
    }));
    setTestResult(null);
  }

  // Test connection
  async function handleTestConnection() {
    setTestingConnection(true);
    setTestResult(null);
    try {
      await aiService.testConnection(aiConfig);
      setTestResult({ success: true, message: "Connection verified successfully!" });
    } catch (err: any) {
      setTestResult({ success: false, message: err?.message || "Failed to reach AI endpoint." });
    } finally {
      setTestingConnection(false);
    }
  }

  // Save Settings
  function handleSaveSettings() {
    aiService.saveConfig(aiConfig);
    setSettingsOpen(false);
    setTestResult(null);
  }

  // Stop ongoing streaming generation
  function handleStopGeneration() {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      abortControllerRef.current = null;
    }
    setLoading(false);
  }

  // Send Message with real-time SSE streaming
  async function handleSendMessage(textToSend?: string) {
    if (!hasSyncedAccount) {
      setErrorMsg("Sync your Kuro account before using the AI Assistant.");
      setKuroSyncOpen(true);
      return;
    }

    const prompt = (textToSend || input).trim();
    if (!prompt || loading) return;

    setLastPrompt(prompt);
    setInput("");
    setErrorMsg(null);

    const userMsg: ChatMessage = {
      id: `usr-${Date.now()}`,
      role: "user",
      content: prompt,
      timestamp: Date.now(),
    };

    // 1. Run RAG retrieval over the bundled wuwa-knowledge KB, Banner Schedule, and Account Telemetry
    const ragResult = retrieveKnowledgeContext(prompt, {
      profile,
      resonators,
      catalog,
      recentUserMessages: messages.filter((m) => m.role === "user").map((m) => m.content),
    });

    const assistantMsgId = `ast-${Date.now()}`;
    const placeholderAssistantMsg: ChatMessage = {
      id: assistantMsgId,
      role: "assistant",
      content: "",
      timestamp: Date.now(),
      sources: ragResult.sources,
    };

    const newMessages = [...messages, userMsg];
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
        .filter((m) => m.id !== "welcome-msg" && !m.id.startsWith("welcome-") && !m.id.startsWith("err-"))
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

      await aiService.sendMessageStream(
        payloadMessages,
        currentConfig,
        (chunk) => {
          streamedAccumulated += chunk;
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantMsgId
                ? { ...m, content: streamedAccumulated, sources: ragResult.sources }
                : m
            )
          );
        },
        abortController.signal
      );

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
    } catch (err: any) {
      if (err?.message === "Generation stopped.") {
        // User clicked stop - keep whatever was streamed
        return;
      }

      const errMsg = err?.message || "An unexpected error occurred while communicating with the AI.";
      console.error("[WuWa AI Assistant Error]:", err);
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

  return (
    <PageContainer>
      {/* PAGE HEADER */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#2B3946] pb-4">
        <div className="flex items-center gap-3.5">
          <div className="h-11 w-11 rounded-[8px] bg-gradient-to-br from-[#1C2632] to-[#151C25] border border-[#54D6CF]/40 flex items-center justify-center text-[#54D6CF] shadow-[0_0_15px_rgba(84,214,207,0.15)] shrink-0">
            <Bot className="h-6 w-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl md:text-2xl font-extrabold text-[#F0F3F6] tracking-tight">
                Solaris-3 Tactical Terminal
              </h1>
              <span className="text-[10px] px-2 py-0.5 rounded-full font-mono font-bold bg-[#54D6CF]/10 text-[#54D6CF] border border-[#54D6CF]/30">
                WuWa AI
              </span>
            </div>
            <p className="text-xs text-[#A1AFBC]">
              Account-aware strategic companion with strict in-universe Wuthering Waves context lock.
            </p>
          </div>
        </div>

        {/* Top Controls */}
        <div className="flex items-center gap-2.5">
          {/* Provider & Model Badge */}
          <button
            type="button"
            onClick={() => setSettingsOpen(true)}
            className="flex items-center gap-2 px-3 py-1.5 rounded-[6px] border border-[#2B3946] bg-[#151C25] hover:bg-[#1C2632] text-xs text-[#A1AFBC] hover:text-[#F0F3F6] transition-colors cursor-pointer"
          >
            <Cpu className="h-3.5 w-3.5 text-[#54D6CF]" />
            <span className="font-mono text-[11px] truncate max-w-[120px]">
              {aiConfig.model || "Select Model"}
            </span>
            <Settings className="h-3.5 w-3.5 text-[#687887]" />
          </button>

          <Button
            variant="ghost"
            size="sm"
            onClick={handleResetChat}
            className="text-xs text-[#A1AFBC] hover:text-[#E47777]"
            title="Clear conversation history"
          >
            <RotateCcw className="h-3.5 w-3.5 mr-1" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* MAIN TWO-COLUMN WORKSPACE */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* LEFT COLUMN: CHAT INTERFACE (8 cols) */}
        <div className="lg:col-span-8 relative flex flex-col h-[calc(100vh-210px)] min-h-[500px] rounded-[10px] border border-[#2B3946] bg-[#111720] overflow-hidden shadow-xl">
          {!hasSyncedAccount && (
            <div className="absolute inset-0 z-30 flex items-center justify-center bg-[#0D1117]/75 backdrop-blur-[2px] p-6">
              <div className="w-full max-w-md rounded-[10px] border border-[#54D6CF]/30 bg-[#151C25] p-6 shadow-2xl text-center space-y-4">
                <div className="mx-auto h-12 w-12 rounded-full bg-[#54D6CF]/10 border border-[#54D6CF]/30 flex items-center justify-center">
                  <Lock className="h-5 w-5 text-[#54D6CF]" />
                </div>
                <div className="space-y-1.5">
                  <h3 className="text-lg font-bold text-[#F0F3F6]">Kuro Sync Required</h3>
                  <p className="text-sm text-[#A1AFBC] leading-relaxed">
                    Sync your Wuthering Waves account before using the AI Assistant. The assistant is locked until verified account data is available.
                  </p>
                </div>
                <Button onClick={() => setKuroSyncOpen(true)} className="gap-2">
                  <Cloud className="h-4 w-4" />
                  <span>Sync Kuro Account</span>
                </Button>
              </div>
            </div>
          )}

          {/* Jump to Latest Button (visible only when scrolled up) */}
          {showJumpToLatest && (
            <button
              type="button"
              onClick={scrollToLatest}
              className="absolute bottom-[84px] right-4 z-20 flex h-9 w-9 items-center justify-center rounded-full border border-[#54D6CF]/50 bg-[#1C2632] text-[#54D6CF] shadow-lg shadow-black/30 transition-colors hover:bg-[#54D6CF]/15 hover:border-[#54D6CF] cursor-pointer"
              title="Jump to the latest message"
              aria-label="Jump to the latest message"
            >
              <ArrowDown className="h-4 w-4" />
            </button>
          )}

          {/* Messages Scroll Area */}
          <div
            ref={chatScrollRef}
            onScroll={handleChatScroll}
            onWheel={handleWheel}
            onTouchMove={handleTouchMove}
            className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4"
          >
            {messages.map((msg) => (
              <div
                key={msg.id}
                className={cn(
                  "flex gap-3 max-w-3xl",
                  msg.role === "user" ? "ml-auto justify-end" : "mr-auto justify-start"
                )}
              >
                {/* Assistant Avatar */}
                {msg.role === "assistant" && (
                  <div className="h-8 w-8 rounded-[6px] bg-[#1C2632] border border-[#54D6CF]/40 flex items-center justify-center text-[#54D6CF] shrink-0 mt-0.5">
                    <Bot className="h-4 w-4" />
                  </div>
                )}

                {/* Message Bubble */}
                <div
                  className={cn(
                    "rounded-[8px] p-3.5 text-xs sm:text-[13px] leading-relaxed shadow-sm",
                    msg.role === "user"
                      ? "bg-[#1E2938] text-[#F0F3F6] border border-[#54D6CF]/30 max-w-[85%]"
                      : "bg-[#161E28] text-[#D8E1E8] border border-[#2B3946] max-w-[95%]"
                  )}
                >
                  {msg.role === "assistant" && !msg.content && loading ? (
                    <div className="flex items-center gap-2 text-xs text-[#54D6CF] py-0.5">
                      <span className="relative flex h-2 w-2">
                        <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-[#54D6CF] opacity-75" />
                        <span className="relative inline-flex rounded-full h-2 w-2 bg-[#54D6CF]" />
                      </span>
                      <span>Synthesizing Solaris-3 telemetry...</span>
                    </div>
                  ) : (
                    <>
                      <MarkdownRenderer content={msg.content} />
                      {loading && msg.id === messages[messages.length - 1]?.id && (
                        <span className="inline-block w-1.5 h-3.5 bg-[#54D6CF] ml-1 animate-pulse align-middle" />
                      )}
                      {/* RAG Knowledge Grounding Citation Badges */}
                      {msg.role === "assistant" && msg.sources && msg.sources.length > 0 && (
                        <div className="mt-3 pt-2.5 border-t border-[#2B3946]/50 flex flex-wrap items-center gap-1.5">
                          <span className="text-[10px] font-mono font-bold text-[#687887] uppercase tracking-wider flex items-center gap-1 mr-1">
                            <BookOpen className="h-3 w-3 text-[#54D6CF]" /> Grounded In:
                          </span>
                          {msg.sources.map((src, idx) => (
                            <span
                              key={idx}
                              className="inline-flex items-center gap-1 text-[10px] px-2 py-0.5 rounded-full bg-[#1C2632] border border-[#54D6CF]/30 text-[#A1AFBC]"
                            >
                              <ShieldCheck className="h-2.5 w-2.5 text-[#54D6CF]" />
                              <span>{src}</span>
                            </span>
                          ))}
                        </div>
                      )}
                    </>
                  )}
                </div>

                {/* User Avatar */}
                {msg.role === "user" && (
                  <div className="h-8 w-8 rounded-[6px] bg-[#54D6CF]/20 border border-[#54D6CF]/50 flex items-center justify-center text-[#54D6CF] shrink-0 mt-0.5">
                    <User className="h-4 w-4" />
                  </div>
                )}
              </div>
            ))}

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
                        onClick={() => handleSendMessage(lastPrompt)}
                        className="px-2.5 py-1 rounded bg-[#E47777]/20 border border-[#E47777]/40 text-[#F0F3F6] hover:bg-[#E47777]/30 text-[11px] font-bold transition-colors cursor-pointer inline-flex items-center gap-1"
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
                    className="text-[11px] underline font-bold mt-1 inline-block cursor-pointer text-[#54D6CF]"
                  >
                    Configure Model or API Settings →
                  </button>
                </div>
              </div>
            )}
          </div>

          {/* Quick Prompts Bar */}
          {messages.length <= 2 && (
            <div className="px-4 py-2 border-t border-[#2B3946]/50 bg-[#0E131A] overflow-x-auto">
              <span className="text-[10px] uppercase font-bold text-[#687887] font-mono block mb-1.5">
                Tactical Quick Queries:
              </span>
              <div className="flex flex-wrap gap-1.5">
                {SUGGESTED_PROMPTS.map((prompt, idx) => (
                  <button
                    key={idx}
                    type="button"
                    onClick={() => handleSendMessage(prompt)}
                    disabled={!hasSyncedAccount}
                    className="text-[11px] px-2.5 py-1 rounded-[4px] border border-[#2B3946] bg-[#151C25] hover:bg-[#1C2632] hover:border-[#54D6CF]/50 text-[#A1AFBC] hover:text-[#F0F3F6] transition-colors cursor-pointer text-left disabled:opacity-50 disabled:cursor-not-allowed"
                  >
                    {prompt}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Input Box Footer */}
          <div className="p-3 sm:p-4 border-t border-[#2B3946] bg-[#0E131A]">
            <form
              onSubmit={(e) => {
                e.preventDefault();
                handleSendMessage();
              }}
              className="flex items-center gap-2"
            >
              <input
                type="text"
                value={input}
                onChange={(e) => setInput(e.target.value)}
                placeholder={
                  !hasSyncedAccount
                    ? "Sync your Kuro account to unlock AI Assistant..."
                    : loading
                      ? "Solaris-3 Terminal is transmitting response..."
                      : "Ask about builds, rotations, Echo sets, or teams..."
                }
                disabled={loading || !hasSyncedAccount}
                className="flex-1 bg-[#151C25] border border-[#2B3946] rounded-[6px] px-3.5 py-2.5 text-xs sm:text-sm text-[#F0F3F6] placeholder-[#687887] focus:outline-none focus:border-[#54D6CF] transition-colors disabled:opacity-50 disabled:cursor-not-allowed"
              />
              {loading ? (
                <Button
                  type="button"
                  variant="outline"
                  onClick={handleStopGeneration}
                  className="px-3.5 py-2.5 shrink-0 bg-[#E47777]/15 border-[#E47777]/40 text-[#E47777] hover:bg-[#E47777]/25 text-xs font-bold gap-1.5"
                  title="Stop generating"
                >
                  <Square className="h-3.5 w-3.5 fill-current" />
                  <span>Stop</span>
                </Button>
              ) : (
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!input.trim() || !hasSyncedAccount}
                  className="px-4 py-2.5 shrink-0"
                >
                  <Send className="h-4 w-4" />
                </Button>
              )}
            </form>
          </div>
        </div>

        {/* RIGHT COLUMN: ACCOUNT TELEMETRY & CONTEXT (4 cols) */}
        <div className="lg:col-span-4 space-y-4">
          {/* Account Context Status Card */}
          <div className="rounded-[10px] border border-[#2B3946] bg-[#151C25] p-4.5 space-y-3.5 shadow-md">
            <div className="flex items-center justify-between border-b border-[#2B3946]/50 pb-2.5">
              <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                <ShieldCheck className="h-4 w-4 text-[#54D6CF]" />
                <span>Live Account Context</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-[#70C99B]/15 text-[#70C99B] border border-[#70C99B]/30">
                ACTIVE
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-1 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Rover Call-sign</span>
                <span className="font-bold text-[#F0F3F6]">{profile?.nickname || "Rover"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Player UID</span>
                <span className="font-mono text-[#D6B66D]">{profile?.uid || "Not Synced"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Union Level</span>
                <span className="font-mono text-[#F0F3F6]">{profile?.unionLevel || "—"}</span>
              </div>
              <div className="flex justify-between py-1 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Synced Resonators</span>
                <span className="font-mono font-bold text-[#54D6CF]">{ownedCount} Acquired</span>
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
          <div className="rounded-[10px] border border-[#2B3946] bg-[#151C25] p-4.5 space-y-3 shadow-md">
            <div className="flex items-center justify-between border-b border-[#2B3946]/50 pb-2.5">
              <span className="text-xs font-bold text-[#F0F3F6] flex items-center gap-1.5">
                <Database className="h-4 w-4 text-[#54D6CF]" />
                <span>RAG Knowledge Engine</span>
              </span>
              <span className="text-[10px] px-2 py-0.5 rounded font-mono font-bold bg-[#54D6CF]/15 text-[#54D6CF] border border-[#54D6CF]/30">
                ENABLED
              </span>
            </div>

            <div className="space-y-2 text-xs">
              <div className="flex justify-between py-0.5 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Official Kuro Guides</span>
                <span className="font-mono text-[#F0F3F6]">59 Resonators Indexed</span>
              </div>
              <div className="flex justify-between py-0.5 border-b border-[#2B3946]/30">
                <span className="text-[#A1AFBC]">Live Banner Schedule</span>
                <span className="font-mono text-[#F0F3F6]">Version {CURRENT_BANNER_WATCH.version} (Phase 1 & 2)</span>
              </div>
              <div className="flex justify-between py-0.5">
                <span className="text-[#A1AFBC]">Context Optimization</span>
                <span className="font-mono text-[#70C99B] font-bold">~80% Token Reduction</span>
              </div>
            </div>
          </div>

          {/* Security & Anti-Jailbreak Guard Card */}
          <div className="rounded-[10px] border border-[#2B3946] bg-[#151C25] p-4.5 space-y-2.5 shadow-md">
            <div className="flex items-center gap-2 text-xs font-bold text-[#D6B66D]">
              <Lock className="h-4 w-4" />
              <span>Domain Security Guardrail</span>
            </div>
            <p className="text-[11px] text-[#A1AFBC] leading-relaxed">
              This terminal is hard-locked to the <strong>Wuthering Waves</strong> universe. Adversarial jailbreaks, off-topic prompts, or non-WuWa requests are automatically declined to ensure reliable game analysis.
            </p>
          </div>

          {/* Config Quick Card */}
          <div className="rounded-[10px] border border-[#2B3946] bg-[#111720] p-4 space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-[10px] uppercase font-bold text-[#687887] font-mono">
                Provider Configuration
              </span>
              <button
                type="button"
                onClick={() => setSettingsOpen(true)}
                className="text-[11px] text-[#54D6CF] hover:underline cursor-pointer"
              >
                Change →
              </button>
            </div>
            <div className="text-xs space-y-1">
              <div className="flex justify-between text-[#A1AFBC]">
                <span>Provider:</span>
                <span className="font-semibold text-[#F0F3F6] uppercase">{aiConfig.provider}</span>
              </div>
              <div className="flex justify-between text-[#A1AFBC]">
                <span>Model:</span>
                <span className="font-mono text-[#54D6CF]">{aiConfig.model}</span>
              </div>
              <div className="flex justify-between text-[#A1AFBC]">
                <span>API Key:</span>
                <span className="font-mono text-[10px] text-[#687887]">
                  {aiConfig.apiKey ? "••••••••••••" : "Not set"}
                </span>
              </div>
            </div>
          </div>
        </div>
      </div>

      <KuroSyncModal open={kuroSyncOpen} onOpenChange={setKuroSyncOpen} />

      {/* PROVIDER SETTINGS MODAL */}
      <Dialog open={settingsOpen} onOpenChange={setSettingsOpen}>
        <DialogContent className="w-[92vw] max-w-lg overflow-hidden bg-[#151C25] border-[#2B3946] text-[#F0F3F6] min-w-0">
          <DialogHeader>
            <DialogTitle className="flex items-center gap-2">
              <Cpu className="h-5 w-5 text-[#54D6CF]" />
              <span>AI Provider Settings</span>
            </DialogTitle>
            <DialogDescription>
              Configure an OpenAI-compatible LLM endpoint. Your API key is stored locally in your browser; if you opt in to the Z.ai relay, it passes through this site&apos;s server for that request and is not stored or logged.
            </DialogDescription>
          </DialogHeader>

          <div className="space-y-4 py-2 text-xs min-w-0 w-full overflow-hidden">
            {/* Provider Preset Dropdown */}
            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold text-[#A1AFBC] uppercase font-mono">
                Provider Preset
              </label>
              <select
                value={aiConfig.provider}
                onChange={(e) => handleProviderChange(e.target.value as AIProvider)}
                className="w-full bg-[#0D1117] border border-[#2B3946] rounded-[6px] px-3 py-2 text-xs text-[#F0F3F6] focus:outline-none focus:border-[#54D6CF] box-border"
              >
                <option value="gemini">Google AI Studio (Gemini - Free Tier, 1M Context)</option>
                <option value="openrouter">OpenRouter (DeepSeek / Claude / GPT)</option>
                <option value="deepseek">DeepSeek (Direct)</option>
                <option value="groq">Groq (Ultra-Fast Free Tier)</option>
                <option value="openai">OpenAI (Direct)</option>
                <option value="ollama">Ollama (Localhost - Free & Offline)</option>
                <option value="zai">Z.ai (GLM)</option>
                <option value="custom">Custom Endpoint</option>
              </select>
            </div>

            {/* Provider Notes / Help */}
            {DEFAULT_PROVIDER_PRESETS[aiConfig.provider]?.keyHelpUrl && (
              <div className="flex items-center justify-between p-2.5 rounded-[5px] bg-[#111720] border border-[#2B3946]/70 text-[11px] min-w-0">
                <span className="text-[#A1AFBC] truncate">
                  {aiConfig.provider === "gemini"
                    ? "Free Tier: 15 RPM, 1M TPM, 1,500 requests/day."
                    : aiConfig.provider === "zai"
                      ? "Z.ai GLM models: text/vision flash endpoints via OpenAI-compatible API."
                      : "Need an API key for this provider?"}
                </span>
                <a
                  href={DEFAULT_PROVIDER_PRESETS[aiConfig.provider]?.keyHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="text-[#54D6CF] hover:underline font-bold inline-flex items-center gap-1 shrink-0 ml-2"
                >
                  <span>{aiConfig.provider === "zai" ? "Get API Key" : "Get Free Key"}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              </div>
            )}

            {/* Base URL */}
            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold text-[#A1AFBC] uppercase font-mono">
                Base URL
              </label>
              <input
                type="text"
                value={aiConfig.baseUrl}
                onChange={(e) => setAiConfig({ ...aiConfig, baseUrl: e.target.value })}
                placeholder="https://api.openai.com/v1"
                className="w-full bg-[#0D1117] border border-[#2B3946] rounded-[6px] px-3 py-2 text-xs text-[#F0F3F6] font-mono focus:outline-none focus:border-[#54D6CF] box-border"
              />
            </div>

            {/* API Key */}
            <div className="space-y-1.5 min-w-0">
              <div className="flex items-center justify-between">
                <label className="text-[11px] font-bold text-[#A1AFBC] uppercase font-mono">
                  API Key
                </label>
                <button
                  type="button"
                  onClick={() => setShowApiKey(!showApiKey)}
                  className="text-[10px] text-[#54D6CF] flex items-center gap-1 cursor-pointer"
                >
                  {showApiKey ? <EyeOff className="h-3 w-3" /> : <Eye className="h-3 w-3" />}
                  <span>{showApiKey ? "Hide" : "Show"}</span>
                </button>
              </div>
              <input
                type={showApiKey ? "text" : "password"}
                value={aiConfig.apiKey}
                onChange={(e) => setAiConfig({ ...aiConfig, apiKey: e.target.value })}
                placeholder={DEFAULT_PROVIDER_PRESETS[aiConfig.provider]?.placeholderKey || "API Key"}
                className="w-full bg-[#0D1117] border border-[#2B3946] rounded-[6px] px-3 py-2 text-xs text-[#F0F3F6] font-mono focus:outline-none focus:border-[#54D6CF] box-border"
              />
            </div>

            {/* Opt-in Z.ai Relay */}
            <div className="space-y-1.5 min-w-0">
              <label className="flex items-start gap-2 text-[11px] text-[#A1AFBC] cursor-pointer">
                <input
                  type="checkbox"
                  checked={aiConfig.relayEnabled === true}
                  onChange={(e) => setAiConfig({ ...aiConfig, relayEnabled: e.target.checked })}
                  className="mt-0.5 h-3.5 w-3.5 accent-[#54D6CF] cursor-pointer"
                />
                <span>Route through this site&apos;s server relay (your API key passes through the server, it is not stored or logged)</span>
              </label>
              <p className="text-[10px] text-[#687887] pl-5">
                Off by default. Only applies to allowlisted Z.ai (GLM) endpoints when a direct browser request is blocked by CORS.
              </p>
            </div>

            {/* Model Name */}
            <div className="space-y-1.5 min-w-0">
              <label className="text-[11px] font-bold text-[#A1AFBC] uppercase font-mono">
                Model Name
              </label>
              <input
                type="text"
                value={aiConfig.model}
                onChange={(e) => setAiConfig({ ...aiConfig, model: e.target.value })}
                placeholder="e.g. gemini-3.5-flash, gemini-flash-lite-latest, deepseek-chat"
                className="w-full bg-[#0D1117] border border-[#2B3946] rounded-[6px] px-3 py-2 text-xs text-[#F0F3F6] font-mono focus:outline-none focus:border-[#54D6CF] box-border"
              />
              {DEFAULT_PROVIDER_PRESETS[aiConfig.provider]?.suggestedModels && (
                <div className="flex flex-wrap items-center gap-1.5 pt-1">
                  <span className="text-[10px] text-[#687887]">Quick pick:</span>
                  {DEFAULT_PROVIDER_PRESETS[aiConfig.provider].suggestedModels!.map((m) => (
                    <button
                      key={m}
                      type="button"
                      onClick={() => setAiConfig({ ...aiConfig, model: m })}
                      className={cn(
                        "text-[10px] px-2 py-0.5 rounded font-mono border transition-colors cursor-pointer",
                        aiConfig.model === m
                          ? "bg-[#54D6CF]/20 text-[#54D6CF] border-[#54D6CF]/50 font-bold"
                          : "bg-[#111720] text-[#A1AFBC] border-[#2B3946] hover:text-[#F0F3F6] hover:border-[#54D6CF]/40"
                      )}
                    >
                      {m}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Test Connection Feedback */}
            {testResult && (
              <div
                className={cn(
                  "p-2.5 rounded-[6px] border text-xs flex items-start gap-2.5 min-w-0 w-full overflow-hidden",
                  testResult.success
                    ? "bg-[#70C99B]/15 border-[#70C99B]/40 text-[#70C99B]"
                    : "bg-[#E47777]/15 border-[#E47777]/40 text-[#E47777]"
                )}
              >
                {testResult.success ? (
                  <CheckCircle2 className="h-4 w-4 shrink-0 mt-0.5 text-[#70C99B]" />
                ) : (
                  <AlertTriangle className="h-4 w-4 shrink-0 mt-0.5 text-[#E47777]" />
                )}
                <div className="text-[11px] leading-relaxed break-words break-all min-w-0 flex-1">
                  {testResult.message}
                </div>
              </div>
            )}
          </div>

          <DialogFooter className="flex sm:justify-between items-center gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              size="sm"
              onClick={handleTestConnection}
              disabled={testingConnection}
              className="text-xs"
            >
              {testingConnection ? "Pinging..." : "Test Ping"}
            </Button>
            <div className="flex gap-2">
              <Button
                type="button"
                variant="secondary"
                size="sm"
                onClick={() => setSettingsOpen(false)}
              >
                Cancel
              </Button>
              <Button
                type="button"
                variant="primary"
                size="sm"
                onClick={handleSaveSettings}
              >
                Save Settings
              </Button>
            </div>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </PageContainer>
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
        htmlLines.push('<hr class="border-[#2B3946] my-2" />');
        continue;
      }

      // Headings (H1 to H5)
      if (line.startsWith("##### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h6 class="font-bold text-[#E5B76D] text-xs mt-2 mb-1">${parseInlineMarkdown(line.slice(6))}</h6>`);
        continue;
      }
      if (line.startsWith("#### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h5 class="font-bold text-[#E5B76D] text-xs sm:text-[13px] mt-2.5 mb-1 flex items-center gap-1.5">${parseInlineMarkdown(line.slice(5))}</h5>`);
        continue;
      }
      if (line.startsWith("### ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h4 class="font-bold text-[#F0F3F6] text-sm mt-3 mb-1.5">${parseInlineMarkdown(line.slice(4))}</h4>`);
        continue;
      }
      if (line.startsWith("## ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h3 class="font-bold text-[#54D6CF] text-sm md:text-base mt-3.5 mb-1.5">${parseInlineMarkdown(line.slice(3))}</h3>`);
        continue;
      }
      if (line.startsWith("# ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<h2 class="font-extrabold text-[#F0F3F6] text-base md:text-lg mt-4 mb-2">${parseInlineMarkdown(line.slice(2))}</h2>`);
        continue;
      }

      // Blockquote
      if (line.startsWith("> ")) {
        if (inList) {
          htmlLines.push("</ul>");
          inList = false;
        }
        htmlLines.push(`<blockquote class="border-l-2 border-[#54D6CF] pl-3 py-1 my-2 bg-[#1C2632]/40 rounded-r text-[#D8E1E8] text-xs italic">${parseInlineMarkdown(line.slice(2))}</blockquote>`);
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

        const headers = splitCells(headerRow);
        const sepCells = splitCells(separatorRow);
        const alignments = sepCells.map((c) => {
          const left = c.startsWith(":");
          const right = c.endsWith(":");
          if (left && right) return "text-center";
          if (right) return "text-right";
          return "text-left";
        });

        let tableHtml = '<div class="my-3 overflow-x-auto rounded-[8px] border border-[#2B3946] bg-[#0E131A] shadow-md">';
        tableHtml += '<table class="w-full text-left text-xs border-collapse">';
        tableHtml += '<thead class="bg-[#18202A] text-[#54D6CF] font-bold border-b border-[#2B3946] font-mono text-[11px] uppercase tracking-wider">';
        tableHtml += '<tr>';
        for (let c = 0; c < headers.length; c++) {
          const align = alignments[c] || "text-left";
          tableHtml += `<th class="py-2.5 px-3.5 border-r border-[#2B3946]/50 last:border-r-0 whitespace-nowrap ${align}">${parseInlineMarkdown(headers[c])}</th>`;
        }
        tableHtml += '</tr></thead>';

        tableHtml += '<tbody class="divide-y divide-[#2B3946]/40 text-[#D8E1E8]">';
        for (const dr of dataRows) {
          const cells = splitCells(dr);
          tableHtml += '<tr class="hover:bg-[#151C25]/80 transition-colors">';
          for (let c = 0; c < headers.length; c++) {
            const align = alignments[c] || "text-left";
            const cellVal = cells[c] ?? "";
            let formattedCell = parseInlineMarkdown(cellVal);

            // Grade pill decoration (SS, S, S+, A, A+, B, C, D)
            if (/^(SS|S\+?|A\+?|B\+?|C|D)$/i.test(cellVal.trim())) {
              const grade = cellVal.trim().toUpperCase();
              const gradeColor =
                grade === "SS" || grade.startsWith("S")
                  ? "text-[#D6B66D] bg-[#D6B66D]/15 border-[#D6B66D]/30"
                  : grade.startsWith("A")
                  ? "text-[#54D6CF] bg-[#54D6CF]/15 border-[#54D6CF]/30"
                  : grade.startsWith("B")
                  ? "text-[#70C99B] bg-[#70C99B]/15 border-[#70C99B]/30"
                  : "text-[#A1AFBC] bg-[#2B3946]/40 border-[#2B3946]";
              formattedCell = `<span class="inline-block px-2.5 py-0.5 rounded font-mono font-bold text-xs border ${gradeColor}">${grade}</span>`;
            }
            tableHtml += `<td class="py-2.5 px-3.5 border-r border-[#2B3946]/30 last:border-r-0 leading-relaxed ${align}">${formattedCell}</td>`;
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
          htmlLines.push('<ul class="list-disc list-inside space-y-1 my-1.5 text-[#D8E1E8]">');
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

    return htmlLines.join("");
  }, [content]);

  return (
    <div
      ref={containerRef}
      className="space-y-0.5"
      dangerouslySetInnerHTML={{ __html: formattedHtml }}
    />
  );
}

function formatInlineEscaped(escaped: string): string {
  // Bold **text**
  escaped = escaped.replace(/\*\*(.*?)\*\*/g, '<strong class="font-bold text-[#F0F3F6]">$1</strong>');
  // Italic *text*
  escaped = escaped.replace(/\*(.*?)\*/g, '<em class="italic text-[#A1AFBC]">$1</em>');
  // Inline code `code`
  escaped = escaped.replace(/`([^`]+)`/g, '<code class="px-1.5 py-0.5 rounded bg-[#0D1117] text-[#54D6CF] font-mono text-[11px] border border-[#2B3946]">$1</code>');
  return escaped;
}

function parseInlineMarkdown(text: string): string {
  const slots: string[] = [];
  const stash = (html: string) => `\u0000${slots.push(html) - 1}\u0000`;
  let s = escapeHtml(text.replace(/\u0000/g, ""));

  // Markdown images: ![alt](url) - only allow known safe https hosts
  s = s.replace(/!\[(.*?)\]\((.*?)\)/g, (_m, alt: string, url: string) => {
    const rawUrl = unescapeHtml(url);
    if (!isAllowedChatImageUrl(rawUrl)) return alt;
    const safeUrl = escapeHtml(new URL(rawUrl).href);
    return stash(`<div class="ai-img-card my-2.5 max-w-sm sm:max-w-md rounded-[8px] overflow-hidden border border-[#2B3946] bg-[#0D1117] shadow-lg"><img src="${safeUrl}" alt="${alt}" class="w-full h-auto object-cover max-h-64" loading="lazy" /><div class="px-2.5 py-1 bg-[#151C25] text-[10px] text-[#A1AFBC] font-mono flex items-center justify-between"><span>${alt}</span><span class="text-[9px] text-[#54D6CF] font-semibold">Official Splash Art</span></div></div>`);
  });

  // Markdown links: [text](url) - only allow https links
  s = s.replace(/\[(.*?)\]\((.*?)\)/g, (_m, label: string, url: string) => {
    const l = formatInlineEscaped(label);
    const rawUrl = unescapeHtml(url);
    if (!isSafeHttpsLink(rawUrl)) return l;
    const safeUrl = escapeHtml(new URL(rawUrl).href);
    return stash(`<a href="${safeUrl}" target="_blank" rel="noopener noreferrer" class="text-[#54D6CF] hover:underline font-bold inline-flex items-center gap-0.5">${l}</a>`);
  });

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
