import { useEffect, useState, type ReactNode } from "react";
import { ArrowUpRight, Mail, Volume2 } from "lucide-react";
import { PageContainer } from "@/layout/PageContainer";

const REPO_URL = "https://github.com/RidzArc/Wuwa-Companion";
const CONTACT_EMAIL = "soraichcore@proton.me";
const CONTACT_URL = `mailto:${CONTACT_EMAIL}?subject=Wuthering%20Waves%20Companion%20Website`;
const LOGO_FIGMA_URL =
  "https://www.figma.com/design/eOo82ZCUUwGeClh2g69oFI/WWCP?node-id=27-2&t=3No3IW22IdB8w3hk-4";
const DISCORD_WIDGET_URL = "https://discord.com/api/guilds/1547523504029573170/widget.json";
const FOOTER_ART_URL = "https://res.cloudinary.com/f35sf0ei/image/upload/v1796902859/avt2rugtjyu7dtsna29k.png";
// The widget JSON has no icon field, so the server icon is referenced directly.
const DISCORD_ICON_URL =
  "https://cdn.discordapp.com/icons/1547523504029573170/a_d8c10f1d8e54e7bf4ad09ae0489ef8fa.webp?size=512&animated=true";

interface DiscordMember {
  id: string;
  username: string;
  avatar_url?: string;
  status?: string;
  game?: { name: string };
}

interface DiscordChannel {
  id: string;
  name: string;
  position: number;
}

interface DiscordWidget {
  id: string;
  name: string;
  instant_invite: string | null;
  presence_count: number;
  channels: DiscordChannel[];
  members: DiscordMember[];
}

const STATUS_COLOR: Record<string, string> = {
  online: "#70c99b",
  idle: "#e5b76d",
  dnd: "#e47777",
};
const STATUS_LABEL: Record<string, string> = {
  online: "Online",
  idle: "Idle",
  dnd: "Do not disturb",
};

/** "🔊・General" -> "General" (drops the emoji prefix Discord channel names often carry). */
function cleanChannelName(name: string): string {
  const parts = name.split("・");
  return (parts.length > 1 ? parts.slice(1).join("・") : name).trim() || name;
}

/* ---------------------------------------------------------------- data */

const META: { k: string; v: ReactNode }[] = [
  { k: "Status", v: "Unofficial fan project" },
  { k: "License", v: "GPL-3.0-only" },
  { k: "Storage", v: "Local, in your browser" },
  {
    k: "Contact",
    v: (
      <a href={CONTACT_URL} className="text-[#ddbf61] hover:underline">
        {CONTACT_EMAIL}
      </a>
    ),
  },
  {
    k: "Source",
    v: (
      <a
        href={REPO_URL}
        target="_blank"
        rel="noreferrer"
        className="inline-flex items-center gap-1 text-[#ddbf61] hover:underline"
      >
        RidzArc/Wuwa-Companion <ArrowUpRight className="h-3 w-3" />
      </a>
    ),
  },
];

const FLOW: { n: string; where: string; title: string; text: ReactNode }[] = [
  {
    n: "01",
    where: "Browser → Kuro SDK",
    title: "Sign in",
    text: (
      <>
        Email and password (or a pasted Guide Server token) go <b>straight to Kuro's SDK</b> at{" "}
        <code>sdkapi.kurogame-service.com</code>, encoded the way Kuro's own web login does it. They never touch a
        server of this project.
      </>
    ),
  },
  {
    n: "02",
    where: "Kuro SDK → Guide Server",
    title: "Exchange token",
    text: (
      <>
        The SDK access token is traded at <code>guide-server.aki-game.net</code> for the <code>x-token</code> the
        official guide site uses. Guide requests pass a same-origin proxy, <code>/api/guide-server</code>, that
        forwards only the headers it needs.
      </>
    ),
  },
  {
    n: "03",
    where: "Guide Server",
    title: "Pick a player",
    text: (
      <>
        The app lists the players on your account (<code>/user/player/list</code>) and you confirm one (
        <code>/user/player/choose</code>).
      </>
    ),
  },
  {
    n: "04",
    where: "Guide Server → IndexedDB",
    title: "Save locally",
    text: (
      <>
        Your roster (<code>/role/avatar/list</code>) and each character's guide data (<code>/introduction/list</code>,{" "}
        <code>/introduction/info</code>) are written to <b>IndexedDB in your browser</b>. No accounts, no database
        here.
      </>
    ),
  },
];

const HANDLING = [
  "Your password goes only to Kuro's SDK. It is never stored and never passes through this site's server.",
  'The guide token passes the proxy, which does not store, log or echo it. It is kept in sessionStorage only if you tick "remember", and is gone when the tab closes.',
  "A random device ID (kuro_sdk_device_num) stays in local storage because Kuro's login expects one.",
  "Syncing again replaces the roster with the account you sync. Two accounts are never merged.",
];

const CAVEATS = [
  "This is an unofficial use of Kuro's login and guide endpoints. Kuro can change or block them at any time, and sync may stop working.",
  "Typing a game password into any fan site is a trust decision. The code is open source, so you can read exactly what it does.",
  "The token option lets you skip typing a password entirely.",
];

const SOURCES: { name: string; host: string; for: string; how: string }[] = [
  {
    name: "Kuro SDK",
    host: "sdkapi.kurogame-service.com",
    for: "Logging in with your Kuro Games email and password.",
    how: "Browser, direct",
  },
  {
    name: "Kuro Guide Server",
    host: "guide-server.aki-game.net",
    for: "Your roster, per-character builds and official guide data.",
    how: "Via /api/guide-server proxy (nothing logged or stored)",
  },
  {
    name: "Kuro guide images",
    host: "guide-res.aki-game.net",
    for: "Resonator art and icons that ship with the guide data.",
    how: "Browser, direct",
  },
  {
    name: "Encore.moe",
    host: "api-v2.encore.moe · api.encore.moe",
    for: "Character details, full-body art, element, Echo and weapon icons.",
    how: "Browser, direct, with a fallback endpoint",
  },
  {
    name: "TAG",
    host: "github.com/SoraichCore/tag · cdn.jsdelivr.net",
    for: "Character catalog and art (banners, card portraits, head icons). Used first for some art, and as a fallback when the official CDN has none.",
    how: "Catalog bundled as a snapshot, images direct (GitHub Raw as fallback)",
  },
  {
    name: "Prydwen",
    host: "prydwen.gg · cdn.prydwen.gg",
    for: "Banner schedules and tier lists, bundled as snapshots. Some banner art loads from their CDN.",
    how: "Snapshots at build time, images direct",
  },
  {
    name: "wuwa-knowledge",
    host: "github.com/RidzArc/wuwa-knowledge",
    for: "Knowledge base Sola AI retrieves from.",
    how: "Bundled at build time, nothing fetched at runtime",
  },
];

const PEOPLE: {
  handle: string;
  name: string;
  role: string;
  scope: string[];
  note: string;
}[] = [
  {
    handle: "RidzArc",
    name: "RidzArc",
    role: "Owner · Initiator",
    scope: ["Project owner", "Core app", "Data and services", "Login and sync", "Sola AI"],
    note: "Started the project and built everything beyond the interface.",
  },
  {
    handle: "tanakayukitan",
    name: "tanakayukitan",
    role: "Maintainer · Frontend",
    scope: ["UI design", "Frontend", "UX"],
    note: "Designs and builds the interface and keeps it maintained.",
  },
];

const KOFI_LOGO_URL = "https://cdn.prod.website-files.com/5c14e387dab576fe667689cf/670f5a0172b90570b1c21dab_kofi_logo.avif";

const SUPPORT: { name: string; by: string; url: string; handle: string; what: string; logo: string }[] = [
  {
    name: "Encore.moe",
    by: "Run by Alteri",
    logo: "https://encore.moe/favicon.ico",
    handle: "ko-fi.com/alteri",
    url: "https://ko-fi.com/alteri",
    what: "Runs Encore.moe, the source of the character details, art, and icons used across this app.",
  },
  {
    name: "Prydwen",
    by: "prydwen.gg",
    logo: "https://www.prydwen.gg/icon-192.png",
    handle: "ko-fi.com/prydwenofficial",
    url: "https://ko-fi.com/prydwenofficial",
    what: "Writes the tier lists and tracks the banner schedules this app is built on.",
  },
];

/* ---------------------------------------------------------- primitives */

function Section({ n, title, aside, children }: { n: string; title: string; aside?: string; children: ReactNode }) {
  return (
    <section className="grid gap-x-10 gap-y-5 border-t border-[#383832] py-8 lg:grid-cols-[200px_minmax(0,1fr)]">
      <header className="lg:sticky lg:top-6 lg:self-start">
        <div className="font-mono text-[11px] tracking-[0.18em] text-[#ddbf61]">{n}</div>
        <h2 className="mt-1 text-lg font-semibold leading-tight tracking-tight text-[#fceee3]">{title}</h2>
        {aside && <p className="mt-2 max-w-[22ch] text-xs leading-relaxed text-[#929290]">{aside}</p>}
      </header>
      <div className="min-w-0">{children}</div>
    </section>
  );
}

/** A small brand logo in a square frame. Falls back to the first letter if the image cannot load. */
function BrandLogo({ src, name }: { src: string; name: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex h-20 w-20 shrink-0 items-center justify-center overflow-hidden border border-[#383832] bg-[#0f0f0e] transition-colors group-hover:border-[#ddbf61]/60">
      {failed ? (
        <span className="font-mono text-3xl uppercase text-[#ddbf61]">{name.slice(0, 1)}</span>
      ) : (
        <img
          src={src}
          alt={`${name} logo`}
          width={80}
          height={80}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

function KofiMark() {
  const [failed, setFailed] = useState(false);
  if (failed) return <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">Ko-fi</span>;
  return (
    <img
      src={KOFI_LOGO_URL}
      alt="Ko-fi"
      loading="lazy"
      referrerPolicy="no-referrer"
      onError={() => setFailed(true)}
      className="h-6 w-auto object-contain"
    />
  );
}

function Avatar({ handle }: { handle: string }) {
  const [failed, setFailed] = useState(false);
  return (
    <div className="flex h-16 w-16 shrink-0 items-center justify-center overflow-hidden border border-[#383832] bg-[#1b1b19]">
      {failed ? (
        <span className="font-mono text-lg uppercase text-[#ddbf61]">{handle.slice(0, 2)}</span>
      ) : (
        <img
          src={`https://github.com/${handle}.png?size=128`}
          alt={handle}
          width={64}
          height={64}
          loading="lazy"
          referrerPolicy="no-referrer"
          onError={() => setFailed(true)}
          className="h-full w-full object-cover"
        />
      )}
    </div>
  );
}

function DiscordCard() {
  const [iconFailed, setIconFailed] = useState(false);
  const [data, setData] = useState<DiscordWidget | null>(null);
  const [state, setState] = useState<"loading" | "ok" | "error">("loading");

  useEffect(() => {
    const controller = new AbortController();
    fetch(DISCORD_WIDGET_URL, { signal: controller.signal })
      .then((res) => {
        if (!res.ok) throw new Error(String(res.status));
        return res.json() as Promise<DiscordWidget>;
      })
      .then((json) => {
        setData(json);
        setState("ok");
      })
      .catch((err) => {
        if ((err as Error).name !== "AbortError") setState("error");
      });
    return () => controller.abort();
  }, []);

  if (state === "loading") {
    return <div className="h-[220px] animate-pulse border border-[#383832] bg-[#1b1b19]" aria-label="Loading Discord server" />;
  }

  if (state === "error" || !data) {
    return (
      <div className="border border-[#383832] bg-[#1b1b19] p-4 text-[13px] leading-relaxed text-[#929290]">
        The Discord server info could not be loaded right now.
      </div>
    );
  }

  const members = data.members ?? [];
  const channels = [...(data.channels ?? [])].sort((a, b) => a.position - b.position);
  const inviteCode = data.instant_invite?.split("/").pop();

  return (
    <div className="grid border border-[#383832] bg-[#1b1b19] lg:grid-cols-[280px_minmax(0,1fr)]">
      {/* Server panel */}
      <div className="flex flex-col justify-between gap-6 border-b border-[#383832] p-5 lg:border-b-0 lg:border-r">
        <div className="flex flex-col items-center text-center">
          <div className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Discord server</div>
          <div className="mt-4 flex h-32 w-32 shrink-0 items-center justify-center overflow-hidden border border-[#383832] bg-[#242421]">
            {iconFailed ? (
              <span className="font-mono text-3xl uppercase text-[#ddbf61]">{data.name.slice(0, 2)}</span>
            ) : (
              <img
                src={DISCORD_ICON_URL}
                alt={`${data.name} server icon`}
                width={128}
                height={128}
                referrerPolicy="no-referrer"
                onError={() => setIconFailed(true)}
                className="h-full w-full object-cover"
              />
            )}
          </div>
          <div className="mt-4 flex items-center justify-center gap-2 text-[13px] text-[#c1b9ae]">
            <span className="h-1.5 w-1.5 bg-[#70c99b]" />
            <span className="font-mono text-[#fceee3]">{data.presence_count}</span> online now
          </div>
        </div>

        {data.instant_invite && (
          <div>
            <a
              href={data.instant_invite}
              target="_blank"
              rel="noreferrer"
              className="flex w-full items-center justify-center gap-1.5 border border-[#ddbf61] bg-[#ddbf61] px-4 py-2.5 text-[13px] font-semibold text-[#0f0f0e] transition-colors hover:border-[#fceee3] hover:bg-[#fceee3] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] focus-visible:ring-offset-2 focus-visible:ring-offset-[#1b1b19]"
            >
              Join server <ArrowUpRight className="h-3.5 w-3.5" />
            </a>
            {inviteCode && (
              <div className="mt-2 text-center font-mono text-[10.5px] text-[#929290]">discord.gg/{inviteCode}</div>
            )}
          </div>
        )}
      </div>

      {/* Members + channels */}
      <div className="min-w-0 p-5">
        <div className="flex items-baseline justify-between border-b border-[#383832] pb-2">
          <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Members online</span>
          <span className="font-mono text-[10.5px] text-[#929290]">{members.length}</span>
        </div>

        {members.length === 0 ? (
          <p className="py-4 text-[13px] text-[#929290]">Nobody is online right now.</p>
        ) : (
          <ul className="grid sm:grid-cols-2 sm:gap-x-6">
            {members.map((m) => {
              const color = STATUS_COLOR[m.status ?? ""] ?? "#929290";
              return (
                <li key={m.id} className="flex items-center gap-3 border-b border-[#383832]/60 py-2.5">
                  <div className="relative h-8 w-8 shrink-0">
                    <img
                      src={m.avatar_url}
                      alt=""
                      width={32}
                      height={32}
                      loading="lazy"
                      referrerPolicy="no-referrer"
                      className="h-8 w-8 bg-[#242421] object-cover"
                    />
                    <span
                      title={STATUS_LABEL[m.status ?? ""] ?? m.status}
                      className="absolute -bottom-0.5 -right-0.5 h-2.5 w-2.5 border-2 border-[#1b1b19]"
                      style={{ backgroundColor: color }}
                    />
                  </div>
                  <div className="min-w-0 flex-1">
                    <div className="truncate text-[13px] font-medium text-[#fceee3]">{m.username}</div>
                    <div className="truncate text-[11.5px] text-[#929290]">
                      {m.game?.name ? (
                        <>
                          Playing <span className="text-[#c1b9ae]">{m.game.name}</span>
                        </>
                      ) : (
                        (STATUS_LABEL[m.status ?? ""] ?? m.status)
                      )}
                    </div>
                  </div>
                </li>
              );
            })}
          </ul>
        )}

        {channels.length > 0 && (
          <div className="mt-5">
            <div className="mb-2 font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">Voice channels</div>
            <div className="flex flex-wrap gap-2">
              {channels.map((c) => (
                <span
                  key={c.id}
                  className="inline-flex items-center gap-1.5 border border-[#383832] bg-[#0f0f0e] px-2.5 py-1 text-[12px] text-[#c1b9ae]"
                >
                  <Volume2 className="h-3 w-3 text-[#929290]" />
                  {cleanChannelName(c.name)}
                </span>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

const prose =
  "text-[13.5px] leading-[1.7] text-[#c1b9ae] [&_b]:font-semibold [&_b]:text-[#fceee3] [&_code]:bg-[#242421] [&_code]:px-1 [&_code]:py-px [&_code]:font-mono [&_code]:text-[11.5px] [&_code]:text-[#ddbf61]";

/* ---------------------------------------------------------------- page */

export function AboutPage() {
  return (
    <PageContainer maxWidth="wide">
      <div className="w-full pb-12">
        {/* Masthead */}
        <header className="grid gap-x-16 gap-y-8 pb-12 pt-2 lg:grid-cols-[auto_minmax(0,1fr)] lg:grid-rows-[1fr_auto] xl:gap-x-24">
          {/* Big logo on the left. It is the page title: transparent version of public/logo.svg (no circle). */}
          <div className="group relative select-none justify-self-center lg:row-span-2 lg:justify-self-start">
            <h1>
              <img
                src="/logo-mark.svg"
                alt="WWCP"
                width={888}
                height={790}
                draggable={false}
                className="h-[230px] w-auto sm:h-[320px] lg:h-[400px] xl:h-[460px]"
              />
            </h1>
            {/* Appears when the logo is hovered (or the link is focused). Always visible on touch screens. */}
            <a
              href={LOGO_FIGMA_URL}
              target="_blank"
              rel="noreferrer"
              aria-label="View the WWCP logo design in Figma"
              className="absolute bottom-0 left-1/2 flex -translate-x-1/2 translate-y-2 items-center gap-3 border border-[#383832] bg-[#1b1b19]/95 px-4 py-2.5 opacity-100 shadow-[0_10px_30px_-8px_rgba(0,0,0,0.8)] backdrop-blur-sm transition-[opacity,transform,border-color,background-color] duration-200 ease-out hover:border-[#ddbf61]/70 hover:bg-[#222220] focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61] lg:pointer-events-none lg:translate-y-0 lg:opacity-0 lg:group-hover:pointer-events-auto lg:group-hover:translate-y-2 lg:group-hover:opacity-100 lg:focus-visible:pointer-events-auto lg:focus-visible:translate-y-2"
            >
              <span className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#929290]">View design in</span>
              <img src="/figma-button.svg" alt="Figma" width={1280} height={358} draggable={false} className="h-5 w-auto" />
              <ArrowUpRight className="h-3.5 w-3.5 text-[#ddbf61]" />
            </a>
          </div>

          {/* Description on the right */}
          <div className="min-w-0 lg:self-end">
            <div className="flex items-center gap-3 font-mono text-[11px] uppercase tracking-[0.22em] text-[#ddbf61]">
              <span className="h-px w-8 bg-[#ddbf61]" />
              About
            </div>
            <div className="mt-5 font-mono text-[11px] uppercase tracking-[0.3em] text-[#929290] sm:text-xs">
              Wuthering Waves Companion
            </div>
            <p className={`mt-4 max-w-[52ch] text-[17px] ${prose}`}>
              A free, fan-made companion for <i>Wuthering Waves</i>. Track your Resonators, check builds and tier lists,
              follow banners, and ask Sola, the built-in AI assistant.
            </p>
          </div>

          {/* Status card: under the description, pushed to the right edge */}
          <dl className="w-full max-w-[380px] justify-self-start border border-[#383832] bg-[#1b1b19] lg:col-start-2 lg:justify-self-end lg:self-end">
            {META.map((row) => (
              <div
                key={row.k}
                className="flex items-baseline justify-between gap-4 border-b border-[#383832] px-4 py-2.5 last:border-b-0"
              >
                <dt className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290]">{row.k}</dt>
                <dd className="text-right text-[13px] text-[#fceee3]">{row.v}</dd>
              </div>
            ))}
          </dl>
        </header>

        {/* 01 */}
        <Section n="01" title="A fan project" aside="Please read before you sign in.">
          <div className={`max-w-[75ch] space-y-3 ${prose}`}>
            <p>
              WWCP is <b>not affiliated with or endorsed by Kuro Games</b>. <i>Wuthering Waves</i> and all of its
              characters, names and art belong to Kuro Games. They appear here only to help players.
            </p>
            <p>
              Community data (Encore.moe, Prydwen) belongs to its authors. Tier lists and AI answers are guidance, not
              official info, and the AI can be wrong, so double-check important numbers in game.
            </p>
          </div>
        </Section>

        {/* 02 */}
        <Section n="02" title="How login works" aside="Same route as Kuro's own web guide site.">
          <p className={`max-w-[75ch] ${prose}`}>
            There is no separate account for this app. Your Kuro login is only used to fetch your data, and the result
            stays in your browser.
          </p>

          <ol className="mt-6 grid divide-y divide-[#383832] border border-[#383832] bg-[#1b1b19] md:grid-cols-2 md:divide-y-0 xl:grid-cols-4 xl:divide-x">
            {FLOW.map((step, i) => (
              <li
                key={step.n}
                className={`relative p-4 ${i % 2 === 1 ? "md:border-l md:border-[#383832] xl:border-l-0" : ""} ${
                  i > 1 ? "md:border-t md:border-[#383832] xl:border-t-0" : ""
                }`}
              >
                <div className="flex items-baseline justify-between">
                  <span className="font-mono text-2xl leading-none text-[#ddbf61]">{step.n}</span>
                  <span className="font-mono text-[9.5px] uppercase tracking-[0.14em] text-[#929290]">
                    {step.where}
                  </span>
                </div>
                <div className="mt-3 text-sm font-semibold text-[#fceee3]">{step.title}</div>
                <p className={`mt-1.5 text-[12.5px] ${prose}`}>{step.text}</p>
              </li>
            ))}
          </ol>

          <div className="mt-8 grid gap-8 md:grid-cols-2">
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#70c99b]">Handling of your data</h3>
              <ul className="mt-3 space-y-2.5">
                {HANDLING.map((t) => (
                  <li key={t} className="flex gap-3 text-[13px] leading-relaxed text-[#c1b9ae]">
                    <span className="mt-[9px] h-px w-3 shrink-0 bg-[#70c99b]" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
            <div>
              <h3 className="font-mono text-[10px] uppercase tracking-[0.18em] text-[#e5b76d]">Worth knowing</h3>
              <ul className="mt-3 space-y-2.5">
                {CAVEATS.map((t) => (
                  <li key={t} className="flex gap-3 text-[13px] leading-relaxed text-[#c1b9ae]">
                    <span className="mt-[9px] h-px w-3 shrink-0 bg-[#e5b76d]" />
                    {t}
                  </li>
                ))}
              </ul>
            </div>
          </div>
        </Section>

        {/* 03 */}
        <Section n="03" title="APIs and data" aside="Everything the app talks to. Most calls go browser to source.">
          <div className="border border-[#383832]">
            <div className="hidden grid-cols-[1.1fr_1.5fr_1.1fr] gap-6 border-b border-[#383832] bg-[#1b1b19] px-4 py-2 font-mono text-[10px] uppercase tracking-[0.16em] text-[#929290] md:grid">
              <span>Source</span>
              <span>Used for</span>
              <span>How</span>
            </div>
            {SOURCES.map((s) => (
              <div
                key={s.name}
                className="grid gap-x-6 gap-y-1 border-b border-[#383832] px-4 py-3 last:border-b-0 md:grid-cols-[1.1fr_1.5fr_1.1fr]"
              >
                <div className="min-w-0">
                  <div className="text-[13px] font-semibold text-[#fceee3]">{s.name}</div>
                  <div className="mt-0.5 break-words font-mono text-[10.5px] text-[#ddbf61]">{s.host}</div>
                </div>
                <p className="text-[12.5px] leading-relaxed text-[#c1b9ae]">{s.for}</p>
                <p className="text-[12px] leading-relaxed text-[#929290]">{s.how}</p>
              </div>
            ))}
          </div>
        </Section>

        {/* 04 */}
        <Section n="04" title="Sola, the AI" aside="Solaris Operations & Liaison Assistant.">
          <div className={`max-w-[75ch] space-y-3 ${prose}`}>
            <p>
              Sola answers from a built-in Wuthering Waves knowledge base and the roster you synced, so it can talk
              about your own account.
            </p>
            <p>
              You bring your own AI provider and API key. The key stays in your browser and is sent only to the provider
              you picked. The optional Z.ai relay is off by default and never stores or logs your request.
            </p>
          </div>
        </Section>

        {/* 05 */}
        <Section n="05" title="Community" aside="Questions, bug reports, and sync news.">
          <DiscordCard />
        </Section>

        {/* 06 */}
        <Section n="06" title="People" aside="Who makes this.">
          <ul className="divide-y divide-[#383832] border border-[#383832]">
            {PEOPLE.map((p) => (
              <li key={p.handle}>
                <a
                  href={`https://github.com/${p.handle}`}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex gap-4 bg-[#1b1b19]/60 p-4 transition-colors hover:bg-[#222220] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-[#ddbf61]"
                >
                  <Avatar handle={p.handle} />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-x-3 gap-y-0.5">
                      <span className="text-[15px] font-semibold text-[#fceee3]">{p.name}</span>
                      <span className="font-mono text-[10px] uppercase tracking-[0.16em] text-[#ddbf61]">
                        {p.role}
                      </span>
                    </div>
                    <p className="mt-1 text-[12.5px] leading-relaxed text-[#c1b9ae]">{p.note}</p>
                    <div className="mt-2 flex flex-wrap gap-1.5">
                      {p.scope.map((s) => (
                        <span
                          key={s}
                          className="border border-[#383832] px-1.5 py-0.5 font-mono text-[9.5px] uppercase tracking-wider text-[#929290]"
                        >
                          {s}
                        </span>
                      ))}
                    </div>
                  </div>
                  <ArrowUpRight className="h-4 w-4 shrink-0 text-[#929290] transition-colors group-hover:text-[#ddbf61]" />
                </a>
              </li>
            ))}
          </ul>
          <p className="mt-4 text-[12px] leading-relaxed text-[#929290]">
            Thanks to Kuro Games for the game, and to Encore.moe and Prydwen for the community data this app builds on.
            Licensed under GPL-3.0-only.
          </p>
        </Section>

        {/* 07 */}
        <Section n="07" title="Donate?">
          <p className={`max-w-[75ch] text-[15px] italic ${prose}`}>
            Hmm, nah. If you want to support someone, support these guys. Without them, this project wouldn't exist.
          </p>

          <ul className="mt-6 grid gap-4 md:grid-cols-2">
            {SUPPORT.map((s) => (
              <li key={s.url}>
                <a
                  href={s.url}
                  target="_blank"
                  rel="noreferrer"
                  className="group flex h-full flex-col justify-between gap-5 border border-[#383832] bg-[#1b1b19] p-5 transition-colors hover:border-[#ddbf61]/60 hover:bg-[#222220] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
                >
                  <div>
                    <div className="flex items-center gap-4">
                      <BrandLogo src={s.logo} name={s.name} />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-2">
                          <span className="h-px w-5 bg-[#ddbf61]" aria-hidden />
                          <span className="font-mono text-[10px] uppercase tracking-[0.2em] text-[#ddbf61]">{s.by}</span>
                        </div>
                        <h3 className="mt-1.5 truncate text-3xl font-semibold leading-none tracking-tight text-[#fceee3] transition-colors group-hover:text-[#ddbf61] sm:text-4xl">
                          {s.name}
                        </h3>
                      </div>
                      <ArrowUpRight className="h-5 w-5 shrink-0 self-start text-[#929290] transition-colors group-hover:text-[#ddbf61]" />
                    </div>
                    <p className="mt-5 text-[14px] leading-relaxed text-[#c1b9ae]">{s.what}</p>
                  </div>
                  <div className="flex items-center justify-between gap-3 border-t border-[#383832] pt-3">
                    <span className="truncate font-mono text-[11px] text-[#ddbf61]">{s.handle}</span>
                    <KofiMark />
                  </div>
                </a>
              </li>
            ))}
          </ul>
        </Section>

        {/* 08 */}
        <Section n="08" title="Contact" aside="Questions about the website.">
          <p className={`max-w-[75ch] ${prose}`}>
            Want to reach us about the website? Send an email and we will get back to you. For bug reports and sync news,
            the Discord server above is usually faster.
          </p>
          <a
            href={CONTACT_URL}
            className="group mt-5 inline-flex items-center gap-3 border border-[#383832] bg-[#1b1b19] px-4 py-3 transition-colors hover:border-[#ddbf61]/60 hover:bg-[#222220] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#ddbf61]"
          >
            <Mail className="h-4 w-4 text-[#ddbf61]" />
            <span className="font-mono text-[13px] text-[#fceee3]">{CONTACT_EMAIL}</span>
            <ArrowUpRight className="h-3.5 w-3.5 text-[#929290] transition-colors group-hover:text-[#ddbf61]" />
          </a>
        </Section>

        {/* Footer art: white silhouette, then the same sepia tint as ended banners; fades out toward the bottom */}
        <div
          aria-hidden="true"
          className="pointer-events-none relative -mb-20 mt-2 h-[140px] select-none overflow-hidden sm:h-[190px]"
          style={{
            // Fade ends past the box edge on purpose, so the art is still faintly visible when it gets cut off.
            maskImage: "linear-gradient(to bottom, #000 0%, transparent 105%)",
            WebkitMaskImage: "linear-gradient(to bottom, #000 0%, transparent 105%)",
          }}
        >
          {/* The artwork is a square canvas with the sparkle strip in its middle band, so the canvas is
              pulled up by ~36% of its own height to put the strip at the top of the fade area. */}
          <img
            src={FOOTER_ART_URL}
            alt=""
            loading="lazy"
            referrerPolicy="no-referrer"
            className="absolute left-1/2 top-0 aspect-square w-[560px] max-w-none -translate-x-1/2 -translate-y-[36%] opacity-50 [filter:brightness(0)_invert(1)_sepia(0.65)_saturate(1.1)_brightness(0.58)_contrast(1.1)] sm:w-[min(110%,1000px)]"
          />
        </div>
      </div>
    </PageContainer>
  );
}
