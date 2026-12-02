// For the owner: /api/stats?token=…&days=30 → visitors, sources, countries, devices, sections, clicks, App Store clicks.
import { day, pipe, P } from "./_store.mjs";

const sumInto = (acc, flat) => { for (let i = 0; i + 1 < (flat || []).length; i += 2) acc[flat[i]] = (acc[flat[i]] || 0) + Number(flat[i + 1]); return acc; };

export async function GET(request) {
  const q = new URL(request.url).searchParams;
  if (!process.env.STATS_TOKEN || q.get("token") !== process.env.STATS_TOKEN) return new Response("no", { status: 401 });
  const n = Math.max(1, Math.min(90, Number(q.get("days")) || 30));
  const days = Array.from({ length: n }, (_, i) => day(new Date(Date.now() - i * 864e5))).reverse();
  const per = [];
  for (const d of days) per.push(["HGETALL", `${P}a:${d}`], ["PFCOUNT", `${P}uv:${d}`], ["PFCOUNT", `${P}uas:${d}`], ["PFCOUNT", `${P}uvi:${d}`]);
  const [res, extra] = await Promise.all([pipe(per), pipe([
    ["PFCOUNT", ...days.map((d) => `${P}uv:${d}`)], ["PFCOUNT", ...days.map((d) => `${P}uas:${d}`)], ["PFCOUNT", ...days.map((d) => `${P}uvi:${d}`)],
    ["LRANGE", `${P}recent`, 0, 149]])]);
  const total = {}, series = [];
  days.forEach((d, i) => {
    const [h, uv, uas, uvi] = res.slice(i * 4, i * 4 + 4), f = sumInto({}, h);
    sumInto(total, h);
    series.push({ day: d, visitors: uv || 0, views: f.pv || 0, appStoreClicks: f.as || 0, appStoreClickers: uas || 0, iphoneVisitors: uvi || 0 });
  });
  const [uv, uas, uvi, recent] = extra;
  const group = (prefix) => Object.entries(total).filter(([k]) => k.startsWith(prefix)).map(([k, v]) => [k.slice(prefix.length), v]).sort((a, b) => b[1] - a[1]);
  const pages = group("pg:").map(([p, v]) => ({ page: p, views: v, avgSec: (total[`enn:${p}`] ? Math.round(total[`ens:${p}`] / total[`enn:${p}`]) : null) }));
  const body = {
    days: n, from: days[0], to: days[days.length - 1],
    totals: { visitors: uv || 0, views: total.pv || 0, iphoneVisitors: uvi || 0, appStoreClicks: total.as || 0, appStoreClickers: uas || 0,
      planChanges: total.pl || 0, bots: total.bot || 0 },
    series,
    visits: { sources: group("src:"), referrers: group("ref:"), campaigns: group("camp:"), countries: group("c:"), cities: group("city:").slice(0, 40),
      devices: group("dev:"), os: group("os:"), browsers: group("br:"), languages: group("lang:"), pages, scroll: group("sc:"), time: group("t:") },
    sections: group("sec:"), clicks: group("cl:"), plan: group("pl:"),
    appStore: { placements: group("as.at:"), sources: group("as.src:"), countries: group("as.c:"), devices: group("as.dev:"), os: group("as.os:") },
    recent: (recent || []).map((r) => { try { return JSON.parse(r); } catch { return null; } }).filter(Boolean),
  };
  return new Response(JSON.stringify(body), { headers: { "content-type": "application/json", "cache-control": "no-store" } });
}
