// Everything /a.js sends: a visit (pv), leaving (en: time and scroll), a click (cl), a section reached (sec),
// a plan rule changed (pl). Cookieless; see api/_track.mjs.
import { ua, geo, source, hostOf, clean, visitor, record } from "./_track.mjs";

const ok = () => new Response(null, { status: 204 });

export async function POST(request) {
  let b; try { b = JSON.parse(await request.text()); } catch { return ok(); }
  const u = ua(request.headers.get("user-agent") || "");
  try {
    if (u.bot) { await record({ bot: 1 }); return ok(); }
    const page = clean(b.p, 60) || "/";
    const src = clean(b.src, 40) || source({ tag: b.u, app: u.app, ref: b.r });
    if (b.t === "pv") {
      const g = geo(request), ref = b.r ? hostOf(b.r) : "";
      const lang = clean(b.l, 8).split("-")[0].toLowerCase();
      const os = u.os === "macOS" && +b.tp > 1 ? "iPadOS" : u.os, dev = os === "iPadOS" ? "Tablet" : u.dev;
      await record({
        pv: 1, [`c:${g.c}`]: 1, [`city:${g.c}|${g.city || "?"}`]: 1, [`dev:${dev}`]: 1, [`os:${os}`]: 1, [`br:${u.br}`]: 1,
        [`src:${src}`]: 1, [ref && !/offreel\.app$/.test(ref) ? `ref:${ref}` : ""]: 1, [b.cp ? `camp:${clean(b.cp, 40)}` : ""]: 1,
        [`pg:${page}`]: 1, [lang ? `lang:${lang}` : ""]: 1, [os === "iOS" ? "iphone" : ""]: 1,
      }, { uv: visitor(request), ...(os === "iOS" ? { uvi: visitor(request) } : {}) },
      { k: "pv", p: page, c: g.c, city: g.city, dev, os, br: u.br, src });
    } else if (b.t === "en") {
      const sec = Math.max(0, Math.min(1800, Math.round(+b.sec || 0))), sc = Math.max(0, Math.min(100, Math.round(+b.sc || 0)));
      await record({ [`ens:${page}`]: sec, [`enn:${page}`]: 1, [`sc:${sc >= 90 ? 100 : sc >= 75 ? 75 : sc >= 50 ? 50 : sc >= 25 ? 25 : 0}`]: 1,
        [`t:${sec < 10 ? "0-10s" : sec < 30 ? "10-30s" : sec < 60 ? "30-60s" : sec < 180 ? "1-3m" : "3m+"}`]: 1 });
    } else if (b.t === "cl") {
      const what = clean(b.w, 40), at = clean(b.at, 20);
      if (what === "appstore") {
        const g = geo(request);
        await record({ as: 1, [`as.at:${at}`]: 1, [`as.src:${src}`]: 1, [`as.c:${g.c}`]: 1, [`as.dev:${u.dev}`]: 1, [`as.os:${u.os}`]: 1 },
          { uas: visitor(request) }, { k: "as", p: at, c: g.c, city: g.city, dev: u.dev, os: u.os, br: u.br, src });
      } else if (what) {
        await record({ [`cl:${what}`]: 1 });
      }
    } else if (b.t === "sec") {
      const s = clean(b.s, 20); if (s) await record({ [`sec:${s}`]: 1 });
    } else if (b.t === "pl") {
      const r = clean(b.r, 10), v = clean(b.v, 12); if (r) await record({ pl: 1, [`pl:${r}=${v}`]: 1 });
    }
  } catch {}
  return ok();
}
