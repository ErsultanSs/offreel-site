// Creator applications from /creators. Stored as JSON in a Redis list (of:apps); read back by /api/apps for the owner.
import { pipe, P } from "./_store.mjs";
import { clean, geo, visitor, ua } from "./_track.mjs";

// Free text keeps its colons (links), unlike counter field names.
const text = (v, n) => String(v || "").replace(/[\u0000-\u001f]/g, " ").trim().slice(0, n);
const json = (o, s = 200) => new Response(JSON.stringify(o), { status: s, headers: { "content-type": "application/json" } });

export async function POST(request) {
  let b; try { b = await request.json(); } catch { return json({ ok: false, error: "bad" }, 400); }
  if (b.website) return json({ ok: true });                       // honeypot: bots fill every field
  const u = ua(request.headers.get("user-agent") || ""); if (u.bot) return json({ ok: true });
  const email = clean(b.email, 120);
  const handle = clean(b.handle, 60).replace(/^@/, "");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || !handle) return json({ ok: false, error: "Please add your email and TikTok or Instagram handle." }, 422);
  const id = visitor(request);
  try {
    const [n] = await pipe([["INCR", `${P}apply:${id}`], ["EXPIRE", `${P}apply:${id}`, 86400]]);
    if (Number(n) > 3) return json({ ok: false, error: "Got it already — we'll be in touch." }, 429);
    const g = geo(request);
    const app = {
      ts: Date.now(), name: clean(b.name, 60), email, handle, platform: clean(b.platform, 20),
      followers: clean(b.followers, 20), country: clean(b.country, 40), best: text(b.best, 300), face: !!b.face,
      formats: Array.isArray(b.formats) ? b.formats.map((f) => clean(f, 30)).slice(0, 6) : [],
      iphone: !!b.iphone, ads: b.ads === undefined ? null : !!b.ads, note: text(b.note, 600), src: clean(b.src, 40), geo: g.c, city: g.city,
    };
    await pipe([["LPUSH", `${P}apps`, JSON.stringify(app)], ["LTRIM", `${P}apps`, 0, 1999], ["HINCRBY", `${P}a:${new Date().toISOString().slice(0, 10)}`, "apply", 1]]);
    return json({ ok: true });
  } catch { return json({ ok: false, error: "Something went wrong — email us at yersultansabyrkhanov@gmail.com" }, 500); }
}
