// Private visitor log. Only opens with ?key=<VISITS_KEY> (a secret stored in Vercel, never in this repo).
import { list, get } from "@vercel/blob";
import { timingSafeEqual } from "node:crypto";

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function keyOk(given) {
  const secret = process.env.VISITS_KEY || "";
  const a = Buffer.from(String(given || "")), b = Buffer.from(secret);
  return secret.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

const flag = (cc) => (/^[A-Z]{2}$/.test(cc) ? String.fromCodePoint(...[...cc].map((c) => 127397 + c.charCodeAt(0))) : "");

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!keyOk(req.query.key)) return res.status(404).send("Not found");

  // Gather blob listings (newest last in name order), then load the latest 300 visits.
  let blobs = [], cursor;
  do {
    const page = await list({ prefix: "visits/", limit: 1000, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  const total = blobs.length;
  blobs.sort((x, y) => new Date(y.uploadedAt) - new Date(x.uploadedAt));
  const visits = (await Promise.all(
    blobs.slice(0, 300).map((b) => get(b.url, { access: "private" })
      .then((r) => (r && r.stream ? new Response(r.stream).json() : null)).catch(() => null))
  )).filter(Boolean);

  const count = (fn) => Object.entries(visits.reduce((m, v) => ((m[fn(v)] = (m[fn(v)] || 0) + 1), m), {}))
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  const chips = (pairs) => pairs.map(([k, n]) => `<span class="chip">${esc(k)} <b>${n}</b></span>`).join("");

  const rows = visits.map((v) => {
    const place = [v.city, v.region, v.country].filter(Boolean).join(", ") || "unknown";
    return `<tr>
      <td class="t" data-t="${esc(v.t)}">${esc(v.t)}</td>
      <td>${flag(v.country)} ${esc(place)}</td>
      <td>${esc(v.from)}</td>
      <td>${esc(v.page)}</td>
      <td>${esc(v.type)} · ${esc(v.os)} · ${esc(v.browser)}</td>
    </tr>`;
  }).join("");

  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(`<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Visitors · private</title>
<style>
  body{margin:0;background:#071214;color:#d7e7e4;font:14px/1.5 ui-monospace,"JetBrains Mono",Consolas,monospace;padding:28px 18px}
  h1{font:600 22px system-ui,sans-serif;color:#eef6f4;margin:0 0 4px}
  .muted{color:#7f9b98}.chip{display:inline-block;border:1px solid #1f3a3a;border-radius:6px;padding:3px 8px;margin:0 6px 6px 0}
  .chip b{color:#5eead4}.box{margin:18px 0}
  .wrap{overflow-x:auto;border:1px solid #1f3a3a;border-radius:8px}
  table{border-collapse:collapse;width:100%;min-width:720px}
  th,td{text-align:left;padding:9px 12px;border-bottom:1px solid #132828;white-space:nowrap}
  th{color:#7f9b98;font-weight:500;background:#0b1c1e;position:sticky;top:0}
  tr:hover td{background:#0c2224}
</style></head><body>
<h1>Who visited sohail-shaik</h1>
<p class="muted">${total} visit${total === 1 ? "" : "s"} logged${total > 300 ? " · showing latest 300" : ""}. Location is approximate (from the visitor's network). Your own browser is now excluded from the log.</p>
<div class="box"><div class="muted">top countries</div>${chips(count((v) => v.country || "?"))}</div>
<div class="box"><div class="muted">came from</div>${chips(count((v) => v.from))}</div>
<div class="wrap"><table>
<thead><tr><th>when</th><th>where</th><th>came from</th><th>page</th><th>device</th></tr></thead>
<tbody>${rows || '<tr><td colspan="5" class="muted">No visits yet.</td></tr>'}</tbody>
</table></div>
<script>
  try { localStorage.setItem("sohail-nolog", "1"); } catch (e) {}
  document.querySelectorAll(".t").forEach(function (td) {
    td.textContent = new Date(td.dataset.t).toLocaleString([], { dateStyle: "medium", timeStyle: "short" });
  });
</script>
</body></html>`);
}
