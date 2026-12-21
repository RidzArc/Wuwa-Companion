import { create } from "zustand";
import type { ChatMessage } from "@/services/aiService";
import { useToastStore } from "@/stores/toast";

/**
 * The Sola AI chat lives here, outside the page component.
 *
 * Why: the page unmounts when you open another tab. While the chat state was local to the page, the answer
 * that was still streaming had nowhere to go and was lost. Now the request keeps running, the answer keeps
 * landing in this store, and the page (and the sidebar indicator) simply read from it.
 */

export const CHAT_STORAGE_KEY = "wuwa_assistant_chat_history_v1";

type MessagesUpdate = ChatMessage[] | ((prev: ChatMessage[]) => ChatMessage[]);

interface ChatState {
  messages: ChatMessage[];
  /** A request is in flight (thinking or streaming). */
  loading: boolean;
  thinkingLabel: string;
  errorMsg: string | null;
  lastPrompt: string;
  setMessages: (update: MessagesUpdate) => void;
  setLoading: (loading: boolean) => void;
  setThinkingLabel: (label: string) => void;
  setErrorMsg: (message: string | null) => void;
  setLastPrompt: (prompt: string) => void;
}

function welcomeMessage(): ChatMessage {
  return {
    id: "welcome-msg",
    role: "assistant",
    content: `**Solaris-3 Tactical Terminal Online.**\n\nI am your dedicated Wuthering Waves analytical companion. I have initialized with your **live in-game account context** (synced Resonators, equipped weapons, Echo sets, and Kuro proficiency ratings).\n\n*Strict Domain Security active: My subroutines are exclusively focused on Wuthering Waves tactics, builds, rotations, and progression.* How can I assist your expedition today?`,
    timestamp: Date.now(),
  };
}

function loadMessages(): ChatMessage[] {
  try {
    const saved = localStorage.getItem(CHAT_STORAGE_KEY);
    if (saved) {
      const parsed: ChatMessage[] = JSON.parse(saved);
      if (Array.isArray(parsed) && parsed.length > 0) return parsed;
    }
  } catch {
    // fall back to the welcome message
  }
  return [welcomeMessage()];
}

export const useChatStore = create<ChatState>((set) => ({
  messages: loadMessages(),
  loading: false,
  thinkingLabel: "",
  errorMsg: null,
  lastPrompt: "",
  setMessages: (update) =>
    set((s) => ({ messages: typeof update === "function" ? update(s.messages) : update })),
  setLoading: (loading) => set({ loading }),
  setThinkingLabel: (thinkingLabel) => set({ thinkingLabel }),
  setErrorMsg: (errorMsg) => set({ errorMsg }),
  setLastPrompt: (lastPrompt) => set({ lastPrompt }),
}));

/** The controller of the request in flight, so the Stop button works even after coming back to the page. */
export const chatAbort: { current: AbortController | null } = { current: null };

/* ------------------------------------------------------------ saving */

function saveNow() {
  try {
    const valid = useChatStore.getState().messages.filter((m) => m.content && m.content.trim().length > 0);
    if (valid.length > 0) localStorage.setItem(CHAT_STORAGE_KEY, JSON.stringify(valid));
  } catch {
    // storage may be full or blocked
  }
}

// While text streams in, save at most every 500ms; always save once the request finishes.
let saveTimer: ReturnType<typeof setTimeout> | undefined;
useChatStore.subscribe((state, prev) => {
  if (state.messages !== prev.messages && !saveTimer) {
    saveTimer = setTimeout(() => {
      saveTimer = undefined;
      saveNow();
    }, 500);
  }
  if (prev.loading && !state.loading) {
    if (saveTimer) {
      clearTimeout(saveTimer);
      saveTimer = undefined;
    }
    saveNow();
  }
});

/* ------------------------------------------------------ notification */

/** Pops a toast when Sola finishes, but only if you are looking at another page. */
export function notifyChatFinished(kind: "done" | "error") {
  if (typeof window === "undefined") return;
  if (window.location.pathname.startsWith("/assistant")) return;

  if (kind === "error") {
    useToastStore.getState().push({
      title: "Sola ran into a problem",
      message: "Open the chat to retry.",
      to: "/assistant",
      tone: "error",
    });
    return;
  }

  useToastStore.getState().push({
    title: "Sola finished replying",
    message: "Click to read the answer.",
    to: "/assistant",
  });
}
