import { create } from "zustand";

export interface Toast {
  id: number;
  title: string;
  message?: string;
  /** Route to open when the toast is clicked. */
  to?: string;
  tone?: "default" | "error";
  /** How long it stays on screen, in ms (also drives the countdown line). */
  durationMs: number;
}

interface ToastState {
  toasts: Toast[];
  push: (toast: Omit<Toast, "id" | "durationMs">, durationMs?: number) => void;
  dismiss: (id: number) => void;
}

let nextId = 1;

/** Tiny global toast queue. Rendered by <Toaster />, usable from anywhere (also outside React). */
export const useToastStore = create<ToastState>((set, get) => ({
  toasts: [],
  push: (toast, durationMs = 8000) => {
    const id = nextId++;
    // At most 3 on screen; the oldest goes first.
    set((s) => ({ toasts: [...s.toasts.slice(-2), { ...toast, id, durationMs }] }));
    window.setTimeout(() => get().dismiss(id), durationMs);
  },
  dismiss: (id) => set((s) => ({ toasts: s.toasts.filter((t) => t.id !== id) })),
}));
