import { create } from "zustand";

interface UiState {
  sidebarCollapsed: boolean;
  mobileMenuOpen: boolean;
  density: "comfortable" | "compact";
  accent: "cyan" | "gold" | "violet" | "emerald";
  toggleSidebar: () => void;
  setSidebarCollapsed: (collapsed: boolean) => void;
  setMobileMenuOpen: (open: boolean) => void;
  setDensity: (density: "comfortable" | "compact") => void;
  setAccent: (accent: "cyan" | "gold" | "violet" | "emerald") => void;
}

const STORAGE_KEY = "wuwa_ui_preferences";

function loadSavedPreferences() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {
    // fallback
  }
  return {
    sidebarCollapsed: false,
    density: "comfortable",
    accent: "cyan",
  };
}

const initial = loadSavedPreferences();

export const useUiStore = create<UiState>((set) => ({
  sidebarCollapsed: initial.sidebarCollapsed,
  mobileMenuOpen: false,
  density: initial.density,
  accent: initial.accent,

  toggleSidebar: () =>
    set((state) => {
      const next = !state.sidebarCollapsed;
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...initial, sidebarCollapsed: next })
        );
      } catch {}
      return { sidebarCollapsed: next };
    }),

  setSidebarCollapsed: (collapsed) =>
    set(() => {
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...initial, sidebarCollapsed: collapsed })
        );
      } catch {}
      return { sidebarCollapsed: collapsed };
    }),

  setMobileMenuOpen: (open) => set({ mobileMenuOpen: open }),

  setDensity: (density) =>
    set(() => {
      document.documentElement.setAttribute("data-density", density);
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...initial, density })
        );
      } catch {}
      return { density };
    }),

  setAccent: (accent) =>
    set(() => {
      document.documentElement.setAttribute("data-accent", accent);
      try {
        localStorage.setItem(
          STORAGE_KEY,
          JSON.stringify({ ...initial, accent })
        );
      } catch {}
      return { accent };
    }),
}));
