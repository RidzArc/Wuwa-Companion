import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import {
  AlertTriangle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronRight,
  Cpu,
  ExternalLink,
  Eye,
  EyeOff,
  RotateCcw,
} from "lucide-react";
import { Button } from "@/components/ui/Button";
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/Dialog";
import {
  aiService,
  DEFAULT_MAX_TOKENS,
  DEFAULT_PROVIDER_PRESETS,
  type AIConfig,
  type AIProvider,
  type ProviderProfile,
  type ProviderProfiles,
} from "@/services/aiService";
import { cn } from "@/lib/cn";

/* ------------------------------------------------------------------ providers */

// Free options first: that is what most people want to try before paying for anything.
const PROVIDERS: { id: AIProvider; label: string; tag?: string }[] = [
  { id: "gemini", label: "Gemini", tag: "Free tier" },
  { id: "openrouter", label: "OpenRouter", tag: "Free models" },
  { id: "groq", label: "Groq", tag: "Free tier" },
  { id: "deepseek", label: "DeepSeek" },
  { id: "openai", label: "OpenAI" },
  { id: "zai", label: "Z.ai (GLM)" },
  { id: "ollama", label: "Ollama", tag: "Local" },
  { id: "custom", label: "Custom" },
];

const PROVIDER_NOTES: Partial<Record<AIProvider, string>> = {
  gemini: "Google AI Studio has a free tier. This uses Google's native API.",
  openrouter: "One key, many models. Free models cost nothing but are rate-limited.",
  groq: "Very fast inference with a free tier.",
  zai: "GLM models through an OpenAI-compatible API.",
  ollama: "Runs on your own machine. No key needed.",
  custom: "Any OpenAI-compatible endpoint. Set its base URL under Advanced.",
};

/** Providers that work without a key. */
const KEY_OPTIONAL = new Set<AIProvider>(["ollama", "custom"]);

/** Soft check only: a wrong prefix is flagged, never blocked. */
const KEY_PREFIX: Partial<Record<AIProvider, string>> = {
  gemini: "AIza",
  openrouter: "sk-or-",
  groq: "gsk_",
};

/* ------------------------------------------------------------ OpenRouter free list */

let freeModelsCache: string[] | null = null;

async function fetchFreeOpenRouterModels(signal: AbortSignal): Promise<string[]> {
  const res = await fetch("https://openrouter.ai/api/v1/models", { signal });
  if (!res.ok) throw new Error(`OpenRouter ${res.status}`);
  const json = (await res.json()) as {
    data?: { id: string; pricing?: { prompt?: string; completion?: string } }[];
  };
  return (json.data ?? [])
    .filter((m) => m.pricing && Number(m.pricing.prompt) === 0 && Number(m.pricing.completion) === 0)
    .map((m) => m.id);
}

/* ----------------------------------------------------------------- drafts */

type Drafts = Record<AIProvider, ProviderProfile>;

function buildDrafts(config: AIConfig, saved: ProviderProfiles): Drafts {
  const out = {} as Drafts;
  for (const { id } of PROVIDERS) {
    const preset = DEFAULT_PROVIDER_PRESETS[id];
    // The active config is the source of truth for the provider in use.
    const source: ProviderProfile | undefined =
      id === config.provider
        ? {
            apiKey: config.apiKey,
            baseUrl: config.baseUrl,
            model: config.model,
            maxTokens: config.maxTokens,
            relayEnabled: config.relayEnabled === true,
          }
        : saved[id];
    out[id] = {
      apiKey: source?.apiKey ?? "",
      baseUrl: source?.baseUrl || preset.baseUrl,
      model: source?.model || preset.defaultModel,
      maxTokens: source?.maxTokens,
      relayEnabled: source?.relayEnabled === true,
    };
  }
  return out;
}

function toConfig(provider: AIProvider, d: ProviderProfile, base: AIConfig): AIConfig {
  const preset = DEFAULT_PROVIDER_PRESETS[provider];
  return {
    provider,
    apiKey: d.apiKey.trim(),
    baseUrl: d.baseUrl.trim() || preset.baseUrl,
    model: d.model.trim() || preset.defaultModel,
    temperature: base.temperature,
    relayEnabled: d.relayEnabled === true,
    maxTokens: d.maxTokens,
  };
}

/* ------------------------------------------------------------------ ui bits */

const inputClass =
  "w-full border border-[#383832] bg-[#0f0f0e] px-3 py-2.5 text-xs text-[#fceee3] placeholder:text-[#4f5551] transition-colors focus:border-[#ddbf61] focus:outline-none";

function Field({ label, aside, children }: { label: string; aside?: ReactNode; children: ReactNode }) {
  return (
    <div className="min-w-0 space-y-1.5">
      <div className="flex items-center justify-between gap-3">
        <label className="font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#929290]">
          {label}
        </label>
        {aside}
      </div>
      {children}
    </div>
  );
}

interface PickerGroup {
  label: string;
  ids: string[];
  accent?: boolean;
  /** Small status line shown under the group label (for example while the live list loads). */
  note?: string;
}

/**
 * Model name field with a suggestion dropdown. The list opens as an overlay, so the form never changes
 * height when the provider (and so the number of suggestions) changes. Typing any model name still works.
 */
function ModelPicker({
  value,
  onChange,
  groups,
  open,
  onOpenChange,
  placeholder,
}: {
  value: string;
  onChange: (model: string) => void;
  groups: PickerGroup[];
  open: boolean;
  onOpenChange: (open: boolean) => void;
  placeholder: string;
}) {
  const rootRef = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);
  // true while the user is typing: the list narrows to matches. Opening it by click shows everything.
  const [filtering, setFiltering] = useState(false);
  const [active, setActive] = useState(-1);

  const q = value.trim().toLowerCase();
  const visible = groups
    .map((g) => ({ ...g, ids: filtering && q ? g.ids.filter((id) => id.toLowerCase().includes(q)) : g.ids }))
    .filter((g) => g.ids.length > 0 || g.note);
  const flat = visible.flatMap((g) => g.ids);
  const hasOptions = groups.some((g) => g.ids.length > 0);

  useEffect(() => {
    if (!open) {
      setFiltering(false);
      setActive(-1);
      return;
    }
    const onDown = (e: MouseEvent) => {
      if (!rootRef.current?.contains(e.target as Node)) onOpenChange(false);
    };
    document.addEventListener("mousedown", onDown);
    return () => document.removeEventListener("mousedown", onDown);
  }, [open, onOpenChange]);

  useEffect(() => {
    if (open && active >= 0) listRef.current?.querySelector(`[data-idx="${active}"]`)?.scrollIntoView({ block: "nearest" });
  }, [active, open]);

  function pick(id: string) {
    onChange(id);
    onOpenChange(false);
  }

  function handleKeyDown(e: KeyboardEvent<HTMLInputElement>) {
    if (!hasOptions) return;
    if (e.key === "ArrowDown" || e.key === "ArrowUp") {
      e.preventDefault();
      if (!open) {
        onOpenChange(true);
        return;
      }
      if (flat.length === 0) return;
      setActive((a) => (e.key === "ArrowDown" ? (a + 1) % flat.length : a <= 0 ? flat.length - 1 : a - 1));
    } else if (e.key === "Enter" && open && active >= 0 && flat[active]) {
      e.preventDefault();
      e.stopPropagation();
      pick(flat[active]);
    } else if (e.key === "Tab") {
      onOpenChange(false);
    }
  }

  let idx = 0;

  return (
    <div ref={rootRef} className="relative">
      <input
        type="text"
        role="combobox"
        aria-expanded={open}
        aria-haspopup="listbox"
        aria-autocomplete="list"
        spellCheck={false}
        autoComplete="off"
        value={value}
        onChange={(e) => {
          onChange(e.target.value);
          if (hasOptions) {
            setFiltering(true);
            setActive(-1);
            onOpenChange(true);
          }
        }}
        onClick={() => {
          if (hasOptions && !open) {
            setFiltering(false);
            onOpenChange(true);
          }
        }}
        onKeyDown={handleKeyDown}
        placeholder={placeholder}
        className={cn(inputClass, "font-mono", hasOptions && "pr-9")}
      />
      {hasOptions && (
        <button
          type="button"
          tabIndex={-1}
          aria-label="Show model suggestions"
          onClick={() => {
            setFiltering(false);
            onOpenChange(!open);
          }}
          className="absolute inset-y-0 right-0 flex w-9 cursor-pointer items-center justify-center text-[#929290] transition-colors hover:text-[#ddbf61]"
        >
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform", open && "rotate-180")} />
        </button>
      )}

      {open && hasOptions && (
        <div
          ref={listRef}
          role="listbox"
          className="absolute inset-x-0 top-full z-20 mt-1 max-h-56 overflow-y-auto border border-[#383832] bg-[#141413] shadow-xl shadow-black/60"
        >
          {visible.map((g) => (
            <div key={g.label}>
              <div
                className={cn(
                  "sticky top-0 z-10 border-b border-[#383832]/60 bg-[#141413] px-3 py-1.5 font-mono text-[9px] font-semibold uppercase tracking-[0.16em]",
                  g.accent ? "text-[#ddbf61]" : "text-[#929290]"
                )}
              >
                {g.label}
              </div>
              {g.note && <div className="px-3 py-1.5 font-mono text-[10px] text-[#929290]">{g.note}</div>}
              {g.ids.map((id) => {
                const i = idx++;
                const selected = id === value;
                return (
                  <button
                    key={id}
                    type="button"
                    role="option"
                    aria-selected={selected}
                    data-idx={i}
                    onClick={() => pick(id)}
                    onMouseEnter={() => setActive(i)}
                    className={cn(
                      "flex w-full cursor-pointer items-center gap-2 px-3 py-1.5 text-left font-mono text-[11.5px] transition-colors",
                      i === active ? "bg-[#29271f] text-[#fceee3]" : "text-[#c1b9ae] hover:bg-[#242421]",
                      selected && "text-[#ddbf61]"
                    )}
                  >
                    <span className="min-w-0 flex-1 truncate">{id}</span>
                    {selected && <Check className="h-3 w-3 shrink-0 text-[#ddbf61]" />}
                  </button>
                );
              })}
            </div>
          ))}
          {flat.length === 0 && !visible.some((g) => g.note) && (
            <div className="px-3 py-3 text-[11px] text-[#929290]">No match. Your text is used as the model name.</div>
          )}
        </div>
      )}
    </div>
  );
}

/* ------------------------------------------------------------------ modal */

interface Props {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** The saved, active config. */
  config: AIConfig;
  onSaved: (config: AIConfig) => void;
}

export function ProviderSettingsModal({ open, onOpenChange, config, onSaved }: Props) {
  const [provider, setProvider] = useState<AIProvider>(config.provider);
  const [drafts, setDrafts] = useState<Drafts>(() => buildDrafts(config, aiService.getProviderProfiles()));
  const savedKeysRef = useRef<Partial<Record<AIProvider, string>>>({});
  const initialRef = useRef<string | null>(null);
  const [showKey, setShowKey] = useState(false);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [testing, setTesting] = useState(false);
  const [test, setTest] = useState<{ ok: boolean; message: string } | null>(null);
  const [freeModels, setFreeModels] = useState<string[]>(freeModelsCache ?? []);
  const [freeState, setFreeState] = useState<"idle" | "loading" | "ok" | "error">(freeModelsCache ? "ok" : "idle");

  // Every time the modal opens, start from what is saved (so Cancel really discards edits).
  useEffect(() => {
    if (!open) return;
    const saved = aiService.getProviderProfiles();
    const next = buildDrafts(config, saved);
    setDrafts(next);
    setProvider(config.provider);
    savedKeysRef.current = Object.fromEntries(PROVIDERS.map(({ id }) => [id, next[id].apiKey]));
    initialRef.current = JSON.stringify({ provider: config.provider, drafts: next });
    setShowKey(false);
    setAdvancedOpen(false);
    setPickerOpen(false);
    setTest(null);
  }, [open]);

  // Live list of free OpenRouter models. Public endpoint, no key, only fetched while OpenRouter is selected.
  useEffect(() => {
    if (!open || provider !== "openrouter" || freeModelsCache) return;
    let cancelled = false;
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 8000);
    setFreeState("loading");
    fetchFreeOpenRouterModels(controller.signal)
      .then((ids) => {
        freeModelsCache = ids;
        if (cancelled) return;
        setFreeModels(ids);
        setFreeState("ok");
      })
      .catch(() => {
        if (!cancelled) setFreeState("error");
      })
      .finally(() => clearTimeout(timer));
    return () => {
      cancelled = true;
      controller.abort();
      clearTimeout(timer);
    };
  }, [open, provider]);

  // First render, before the open effect has run: treat the initial drafts as the saved state.
  if (initialRef.current === null) {
    initialRef.current = JSON.stringify({ provider: config.provider, drafts });
  }

  const preset = DEFAULT_PROVIDER_PRESETS[provider];
  const draft = drafts[provider];
  const keyOptional = KEY_OPTIONAL.has(provider);
  const hasKey = draft.apiKey.trim().length > 0;
  const dirty = JSON.stringify({ provider, drafts }) !== initialRef.current;
  const prefix = KEY_PREFIX[provider];
  const keyLooksOff = hasKey && prefix !== undefined && !draft.apiKey.trim().startsWith(prefix);
  const keyIsSaved = hasKey && savedKeysRef.current[provider] === draft.apiKey;

  function update(patch: Partial<ProviderProfile>) {
    setDrafts((d) => ({ ...d, [provider]: { ...d[provider], ...patch } }));
    setTest(null);
  }

  function selectProvider(id: AIProvider) {
    setProvider(id);
    setShowKey(false);
    setPickerOpen(false);
    setTest(null);
  }

  async function handleTest() {
    setTesting(true);
    setTest(null);
    try {
      await aiService.testConnection(toConfig(provider, draft, config));
      setTest({ ok: true, message: "Connection works." });
    } catch (err) {
      setTest({ ok: false, message: err instanceof Error ? err.message : "Failed to reach the AI endpoint." });
    } finally {
      setTesting(false);
    }
  }

  function handleSave() {
    const existing = aiService.getProviderProfiles();
    const toStore: ProviderProfiles = {};
    for (const { id } of PROVIDERS) {
      const d = drafts[id];
      // Remember a provider if it has a key, is the active one, or was remembered before.
      if (d.apiKey.trim() || id === provider || existing[id]) {
        toStore[id] = { ...d, apiKey: d.apiKey.trim(), baseUrl: d.baseUrl.trim() || DEFAULT_PROVIDER_PRESETS[id].baseUrl };
      }
    }
    aiService.saveProviderProfiles(toStore);
    const next = toConfig(provider, draft, config);
    aiService.saveConfig(next);
    onSaved(next);
    onOpenChange(false);
  }

  // OpenRouter: free models first, then the paid suggestions.
  const suggested = preset.suggestedModels ?? [];
  const freeIds =
    provider === "openrouter" ? Array.from(new Set(["openrouter/free", ...freeModels.slice(0, 12)])) : [];
  const otherIds = suggested.filter((m) => !freeIds.includes(m));
  const pickerGroups: PickerGroup[] =
    provider === "openrouter"
      ? [
          {
            label: "Free",
            accent: true,
            ids: freeIds,
            note:
              freeState === "loading"
                ? "Loading the live list of free models…"
                : freeState === "error"
                  ? "Could not load the live free list, showing the default only."
                  : undefined,
          },
          { label: "Paid", ids: otherIds },
        ]
      : suggested.length > 0
        ? [{ label: "Suggested", ids: suggested }]
        : [];

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        // Escape closes the model list first, the dialog only on the next press.
        onEscapeKeyDown={(e) => {
          if (pickerOpen) {
            e.preventDefault();
            setPickerOpen(false);
          }
        }}
        onKeyDown={(e) => {
          if ((e.metaKey || e.ctrlKey) && e.key === "Enter") {
            e.preventDefault();
            handleSave();
          }
        }}
        className="flex max-h-[90vh] w-[94vw] max-w-3xl flex-col gap-0 overflow-hidden border-[#383832] bg-[#1b1b19] p-0"
      >
        {/* Header */}
        <div className="border-b border-[#383832] px-5 py-4 pr-12">
          <DialogTitle className="flex items-center gap-2">
            <Cpu className="h-4 w-4 text-[#ddbf61]" />
            <span>AI provider</span>
          </DialogTitle>
          <DialogDescription className="mt-2 max-w-[62ch]">
            Choose where Sola&apos;s answers come from. Each provider keeps its own key, model and URL, saved only in
            this browser and sent only to the provider you pick.
          </DialogDescription>
        </div>

        {/* Body */}
        <div className="grid min-h-0 flex-1 grid-rows-[auto_minmax(0,1fr)] overflow-hidden md:grid-cols-[208px_minmax(0,1fr)] md:grid-rows-1">
          {/* Provider list */}
          <nav
            role="radiogroup"
            aria-label="Provider"
            className="flex gap-1 overflow-x-auto border-b border-[#383832] bg-[#141413] p-2 md:flex-col md:overflow-y-auto md:overflow-x-visible md:border-b-0 md:border-r md:p-3"
          >
            {PROVIDERS.map((p) => {
              const selected = p.id === provider;
              const keySaved = drafts[p.id].apiKey.trim().length > 0;
              const inUse = p.id === config.provider;
              return (
                <button
                  key={p.id}
                  type="button"
                  role="radio"
                  aria-checked={selected}
                  onClick={() => selectProvider(p.id)}
                  className={cn(
                    "relative flex shrink-0 cursor-pointer items-center gap-3 px-3 py-2 text-left transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ddbf61] md:w-full",
                    selected
                      ? "bg-[#29271f] text-[#fceee3] before:absolute before:bottom-1.5 before:left-0 before:top-1.5 before:w-[2px] before:bg-[#ddbf61]"
                      : "text-[#aaa69e] hover:bg-[#242421] hover:text-[#fceee3]"
                  )}
                >
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-[13px] font-medium">{p.label}</span>
                    {(p.tag || inUse) && (
                      <span className="mt-0.5 flex items-center gap-1.5 font-mono text-[9px] uppercase tracking-wider">
                        {p.tag && <span className="text-[#929290]">{p.tag}</span>}
                        {inUse && <span className="text-[#ddbf61]">In use</span>}
                      </span>
                    )}
                  </span>
                  {!KEY_OPTIONAL.has(p.id) && (
                    <span
                      title={keySaved ? "Key remembered" : "No key yet"}
                      className={cn(
                        "h-2 w-2 shrink-0 border",
                        keySaved ? "border-[#ddbf61] bg-[#ddbf61]" : "border-[#4f5551]"
                      )}
                    />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Form */}
          <div className="min-w-0 space-y-6 overflow-y-auto p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h3 className="text-[15px] font-semibold leading-tight text-[#fceee3]">{preset.name}</h3>
                {PROVIDER_NOTES[provider] && (
                  <p className="mt-1 text-[12px] leading-relaxed text-[#929290]">{PROVIDER_NOTES[provider]}</p>
                )}
              </div>
              {preset.keyHelpUrl && (
                <a
                  href={preset.keyHelpUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex shrink-0 items-center gap-1.5 border border-[#383832] px-2.5 py-1.5 text-[11px] font-semibold text-[#ddbf61] transition-colors hover:border-[#ddbf61]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                >
                  Get a key <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>

            {/* API key */}
            <Field label="API key">
              <div className="relative">
                <input
                  type={showKey ? "text" : "password"}
                  autoComplete="off"
                  spellCheck={false}
                  value={draft.apiKey}
                  onChange={(e) => update({ apiKey: e.target.value })}
                  placeholder={keyOptional ? "Optional" : preset.placeholderKey}
                  className={cn(inputClass, "pr-24 font-mono")}
                />
                <div className="absolute inset-y-0 right-1 flex items-center gap-0.5">
                  {hasKey && (
                    <button
                      type="button"
                      onClick={() => update({ apiKey: "" })}
                      className="cursor-pointer px-1.5 py-1 text-[10px] font-semibold text-[#929290] transition-colors hover:text-[#e47777]"
                    >
                      Clear
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => setShowKey((v) => !v)}
                    aria-label={showKey ? "Hide key" : "Show key"}
                    className="cursor-pointer p-1.5 text-[#929290] transition-colors hover:text-[#ddbf61]"
                  >
                    {showKey ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5" />}
                  </button>
                </div>
              </div>
              <p className="flex items-center gap-1.5 text-[11px] leading-relaxed text-[#929290]">
                {hasKey ? (
                  <>
                    <CheckCircle2 className="h-3 w-3 shrink-0 text-[#ddbf61]" />
                    <span>
                      {keyIsSaved ? "Remembered in this browser" : "Will be remembered when you save"} · ends in{" "}
                      <span className="font-mono text-[#c1b9ae]">{draft.apiKey.trim().slice(-4)}</span>
                    </span>
                  </>
                ) : keyOptional ? (
                  "No key needed for this provider."
                ) : (
                  "No key saved for this provider yet."
                )}
              </p>
              {keyLooksOff && (
                <p className="flex items-center gap-1.5 text-[11px] text-[#e5b76d]">
                  <AlertTriangle className="h-3 w-3 shrink-0" />
                  <span>
                    {preset.name} keys usually start with <span className="font-mono">{prefix}</span>. Double-check the
                    one you pasted.
                  </span>
                </p>
              )}
            </Field>

            {/* Model */}
            <Field label="Model">
              <ModelPicker
                value={draft.model}
                onChange={(model) => update({ model })}
                groups={pickerGroups}
                open={pickerOpen}
                onOpenChange={setPickerOpen}
                placeholder={preset.defaultModel}
              />
            </Field>

            {/* Advanced */}
            <div className="border-t border-[#383832] pt-4">
              <button
                type="button"
                onClick={() => setAdvancedOpen((v) => !v)}
                aria-expanded={advancedOpen}
                className="flex cursor-pointer items-center gap-1.5 font-mono text-[10px] font-semibold uppercase tracking-[0.16em] text-[#929290] transition-colors hover:text-[#fceee3]"
              >
                <ChevronRight className={cn("h-3 w-3 transition-transform", advancedOpen && "rotate-90")} />
                Advanced
              </button>

              {advancedOpen && (
                <div className="mt-4 space-y-5">
                  <Field
                    label="Base URL"
                    aside={
                      draft.baseUrl !== preset.baseUrl && (
                        <button
                          type="button"
                          onClick={() => update({ baseUrl: preset.baseUrl })}
                          className="inline-flex cursor-pointer items-center gap-1 text-[10px] text-[#ddbf61] hover:underline"
                        >
                          <RotateCcw className="h-3 w-3" /> Reset
                        </button>
                      )
                    }
                  >
                    <input
                      type="text"
                      spellCheck={false}
                      value={draft.baseUrl}
                      onChange={(e) => update({ baseUrl: e.target.value })}
                      placeholder="https://api.openai.com/v1"
                      className={cn(inputClass, "font-mono")}
                    />
                  </Field>

                  <Field label="Max output tokens">
                    <input
                      type="number"
                      min={256}
                      max={32000}
                      step={256}
                      disabled={provider === "gemini"}
                      value={draft.maxTokens ?? DEFAULT_MAX_TOKENS}
                      onChange={(e) => {
                        const n = parseInt(e.target.value, 10);
                        update({ maxTokens: Number.isFinite(n) ? n : undefined });
                      }}
                      className={cn(inputClass, "font-mono disabled:cursor-not-allowed disabled:opacity-50")}
                    />
                    <p className="text-[11px] leading-relaxed text-[#929290]">
                      {provider === "gemini"
                        ? "Not used by the Gemini provider."
                        : `Default ${DEFAULT_MAX_TOKENS}. Raise it (for example 8000) for reasoning models that think before answering.`}
                    </p>
                  </Field>

                  {provider === "zai" && (
                    <label className="flex cursor-pointer items-start gap-2.5 text-[12px] leading-relaxed text-[#c1b9ae]">
                      <input
                        type="checkbox"
                        checked={draft.relayEnabled === true}
                        onChange={(e) => update({ relayEnabled: e.target.checked })}
                        className="mt-0.5 h-3.5 w-3.5 cursor-pointer accent-[#ddbf61]"
                      />
                      <span>
                        Use this site&apos;s server relay when the browser blocks the request (CORS).
                        <span className="mt-0.5 block text-[11px] text-[#929290]">
                          Off by default. Your key passes through the server for that request and is not stored or
                          logged.
                        </span>
                      </span>
                    </label>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Test result */}
        {test && (
          <div
            role="status"
            className={cn(
              "flex max-h-24 items-start gap-2.5 overflow-y-auto border-t px-5 py-2.5 text-[11.5px] leading-relaxed",
              test.ok
                ? "border-[#70c99b]/30 bg-[#70c99b]/10 text-[#70c99b]"
                : "border-[#e47777]/30 bg-[#e47777]/10 text-[#e47777]"
            )}
          >
            {test.ok ? (
              <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            ) : (
              <AlertTriangle className="mt-0.5 h-3.5 w-3.5 shrink-0" />
            )}
            <span className="min-w-0 break-words">{test.message}</span>
          </div>
        )}

        {/* Footer */}
        <div className="flex items-center justify-between gap-3 border-t border-[#383832] px-5 py-3">
          <Button
            type="button"
            variant="outline"
            size="sm"
            onClick={handleTest}
            disabled={testing || (!keyOptional && !hasKey)}
            title={!keyOptional && !hasKey ? "Enter a key first" : undefined}
            className="text-xs"
          >
            {testing ? "Testing…" : "Test connection"}
          </Button>
          <div className="flex items-center gap-3">
            {dirty && <span className="hidden font-mono text-[10px] uppercase tracking-wider text-[#e5b76d] sm:inline">Unsaved</span>}
            <Button type="button" variant="secondary" size="sm" onClick={() => onOpenChange(false)}>
              Cancel
            </Button>
            <Button type="button" variant="primary" size="sm" onClick={handleSave}>
              Save
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
