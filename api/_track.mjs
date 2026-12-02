// Cookieless site analytics (same design as Nocto's). Each event becomes counters in one hash per day
// (of:a:<day>, fields like "c:US" or "src:Product Hunt"), HyperLogLogs of daily-hashed visitors, and a short feed.
// No IP address is stored: a visitor is a hash of (day, address, browser, secret) that changes every day.
import { createHash } from "node:crypto";
import { pipe, day, P } from "./_store.mjs";

const TTL = String(400 * 86400);

export function ua(a = "") {
  const bot = /bot|crawl|spider|slurp|preview|facebookexternalhit|headless|lighthouse|monitor|curl|wget|python|node-fetch|go-http|axios|vercel-|pingdom|uptime/i.test(a) || !a;
  const os = /iPhone|iPod/.test(a) ? "iOS" : /iPad/.test(a) ? "iPadOS" : /Android/.test(a) ? "Android" : /Windows/.test(a) ? "Windows"
    : /CrOS/.test(a) ? "ChromeOS" : /Mac OS X|Macintosh/.test(a) ? "macOS" : /Linux/.test(a) ? "Linux" : "Other";
  const dev = /iPad|Tablet/.test(a) || (/Android/.test(a) && !/Mobile/.test(a)) ? "Tablet" : /Mobi|iPhone|iPod|Android/.test(a) ? "Mobile" : "Desktop";
  const app = /BytedanceWebview|musical_ly|TikTok|trill_/i.test(a) ? "TikTok" : /Instagram/.test(a) ? "Instagram" : /FBAN|FBAV|FB_IAB/.test(a) ? "Facebook"
    : /Telegram/i.test(a) ? "Telegram" : /Twitter/i.test(a) ? "X" : /LinkedInApp/.test(a) ? "LinkedIn" : /Snapchat/.test(a) ? "Snapchat" : /YouTube/.test(a) ? "YouTube" : "";
  const br = app ? `${app} (in-app)` : /Edg\//.test(a) ? "Edge" : /OPR\/|Opera/.test(a) ? "Opera" : /SamsungBrowser/.test(a) ? "Samsung"
    : /Firefox|FxiOS/.test(a) ? "Firefox" : /Chrome|CriOS/.test(a) ? "Chrome" : /Safari/.test(a) ? "Safari" : "Other";
  return { bot, os, dev, br, app };
}

const HOSTS = [[/youtube\.com|youtu\.be/, "YouTube"], [/tiktok\.com/, "TikTok"], [/instagram\.com/, "Instagram"], [/^t\.co$|twitter\.com|^x\.com/, "X"],
  [/reddit\.com/, "Reddit"], [/producthunt\.com/, "Product Hunt"], [/ycombinator\.com/, "Hacker News"], [/google\./, "Google"], [/bing\.com/, "Bing"],
  [/duckduckgo\.com/, "DuckDuckGo"], [/facebook\.com|fb\.com/, "Facebook"], [/^t\.me$|telegram\./, "Telegram"], [/apps\.apple\.com/, "App Store"],
  [/github\.com/, "GitHub"], [/linkedin\.com|lnkd\.in/, "LinkedIn"], [/threads\.net|threads\.com/, "Threads"],
  [/chatgpt\.com|openai\.com/, "ChatGPT"], [/perplexity\.ai/, "Perplexity"], [/claude\.ai/, "Claude"], [/mail\.google|outlook\.|mail\./, "Email"]];
const NAMES = { tiktok: "TikTok", tt: "TikTok", youtube: "YouTube", yt: "YouTube", instagram: "Instagram", ig: "Instagram",
  x: "X", twitter: "X", reddit: "Reddit", producthunt: "Product Hunt", ph: "Product Hunt", hn: "Hacker News", telegram: "Telegram", tg: "Telegram",
  email: "Email", appstore: "App Store", linkedin: "LinkedIn", threads: "Threads" };

export const clean = (s, n = 48) => String(s || "").replace(/[\u0000-\u001f:]/g, " ").trim().slice(0, n);
export const hostOf = (ref) => { try { return new URL(ref).hostname.replace(/^www\.|^m\./, ""); } catch { return clean(ref).replace(/^www\./, ""); } };

// Where a visitor came from: a tagged link (?s= / utm_source) wins, then the in-app browser, then the referring site.
export function source({ tag, app, ref }) {
  if (tag) { const t = clean(tag, 32).toLowerCase(); return NAMES[t] || t; }
  if (app) return app;
  if (!ref) return "Direct";
  const h = hostOf(ref);
  if (!h) return "Direct";
  if (/offreel\.app$|vercel\.app$/.test(h)) return "Internal";
  for (const [re, name] of HOSTS) if (re.test(h)) return name;
  return h;
}

export function geo(request) {
  const h = (k) => request.headers.get(k) || "";
  let city = h("x-vercel-ip-city"); try { city = decodeURIComponent(city); } catch {}
  return { c: clean(h("x-vercel-ip-country"), 2) || "??", city: clean(city, 40) };
}

export function visitor(request) {
  const ip = (request.headers.get("x-forwarded-for") || "").split(",")[0].trim();
  return createHash("sha256").update(`${day()}|${ip}|${request.headers.get("user-agent") || ""}|${process.env.STATS_TOKEN || ""}`).digest("hex").slice(0, 24);
}

// fields: { "c:US": 1, ... } added to today's hash; hll: { "uv": id }; feed: a small object for the recent list.
export async function record(fields, hll = {}, feed = null) {
  const d = day(), key = `${P}a:${d}`, cmds = [];
  for (const [f, n] of Object.entries(fields)) if (f && n) cmds.push(["HINCRBY", key, f, Math.round(n)]);
  cmds.push(["EXPIRE", key, TTL]);
  for (const [k, id] of Object.entries(hll)) cmds.push(["PFADD", `${P}${k}:${d}`, id], ["EXPIRE", `${P}${k}:${d}`, TTL]);
  if (feed) cmds.push(["LPUSH", `${P}recent`, JSON.stringify({ ts: Date.now(), ...feed })], ["LTRIM", `${P}recent`, 0, 299]);
  await pipe(cmds);
}
