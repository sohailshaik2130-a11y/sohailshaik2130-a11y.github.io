// Private visitor log. Only opens with ?key=<VISITS_KEY> (a secret stored in Vercel, never in this repo).
// ?format=json returns the raw data (used by the page's refresh button).
import { list, get } from "@vercel/blob";
import { timingSafeEqual } from "node:crypto";

function keyOk(given) {
  const secret = process.env.VISITS_KEY || "";
  const a = Buffer.from(String(given || "")), b = Buffer.from(secret);
  return secret.length > 0 && a.length === b.length && timingSafeEqual(a, b);
}

async function loadVisits() {
  let blobs = [], cursor;
  do {
    const page = await list({ prefix: "visits/", limit: 1000, cursor });
    blobs.push(...page.blobs);
    cursor = page.hasMore ? page.cursor : undefined;
  } while (cursor);
  blobs.sort((x, y) => new Date(y.uploadedAt) - new Date(x.uploadedAt));
  const visits = (await Promise.all(
    blobs.slice(0, 500).map((b) => get(b.url, { access: "private", useCache: false })
      .then((r) => (r && r.stream ? new Response(r.stream).json() : null)).catch(() => null))
  )).filter(Boolean);
  visits.sort((x, y) => new Date(y.t) - new Date(x.t));
  return { total: blobs.length, visits };
}

export default async function handler(req, res) {
  res.setHeader("Cache-Control", "no-store");
  res.setHeader("X-Robots-Tag", "noindex, nofollow");
  if (!keyOk(req.query.key)) return res.status(404).send("Not found");

  const data = await loadVisits();
  if (req.query.format === "json") return res.status(200).json(data);

  const boot = JSON.stringify(data).replace(/</g, "\\u003c");
  res.setHeader("Content-Type", "text/html; charset=utf-8");
  res.send(PAGE.replace("__DATA__", () => boot));
}

const PAGE = `<!DOCTYPE html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<title>Visitors · private</title>
<link href="https://fonts.googleapis.com/css2?family=Space+Grotesk:wght@500;600;700&family=JetBrains+Mono:wght@400;500&display=swap" rel="stylesheet">
<style>
  :root{--bg:#071214;--panel:#0b1c1e;--line:#18302f;--text:#d7e7e4;--muted:#7f9b98;--accent:#5eead4;--accent2:#a3e635}
  *{box-sizing:border-box}
  body{margin:0;background:var(--bg);color:var(--text);font:14px/1.5 "JetBrains Mono",ui-monospace,Consolas,monospace;padding:28px 18px 60px}
  .wrap{max-width:1100px;margin:0 auto}
  header{display:flex;flex-wrap:wrap;gap:12px;align-items:center;justify-content:space-between;margin-bottom:22px}
  h1{font:700 24px "Space Grotesk",system-ui,sans-serif;color:#eef6f4;margin:0}
  .sub{color:var(--muted);font-size:12.5px;margin-top:2px}
  .live{display:inline-flex;align-items:center;gap:8px;color:var(--muted);font-size:12px}
  .dot{width:8px;height:8px;border-radius:50%;background:var(--accent2);box-shadow:0 0 0 0 rgba(163,230,53,.6);animation:ping 2s infinite}
  @keyframes ping{70%{box-shadow:0 0 0 8px rgba(163,230,53,0)}100%{box-shadow:0 0 0 0 rgba(163,230,53,0)}}
  button{font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:7px 12px;cursor:pointer;transition:border-color .15s,color .15s}
  button:hover{border-color:var(--accent);color:var(--accent)}
  button.spin svg{animation:rot .8s linear infinite}@keyframes rot{to{transform:rotate(360deg)}}
  .cards{display:grid;grid-template-columns:repeat(5,1fr);gap:12px;margin-bottom:16px}
  .card{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:14px 16px}
  .card .n{font:700 28px "Space Grotesk",sans-serif;color:#eef6f4;line-height:1.1}
  .card .l{color:var(--muted);font-size:12px}
  .card .n small{font-size:14px;color:var(--accent)}
  .panel{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:16px;margin-bottom:16px}
  .ptitle{display:flex;justify-content:space-between;color:var(--muted);font-size:12px;margin-bottom:10px}
  .chart{display:flex;align-items:flex-end;gap:5px;height:110px}
  .bar{flex:1;position:relative;display:flex;flex-direction:column;justify-content:flex-end;height:100%;cursor:pointer}
  .bar i{display:block;background:linear-gradient(180deg,var(--accent),#14b8a6);border-radius:3px 3px 0 0;min-height:2px;opacity:.75;transition:opacity .15s,height .5s cubic-bezier(.2,.8,.2,1)}
  .bar:hover i,.bar.on i{opacity:1}
  .bar.zero i{background:var(--line)}
  .bar b{position:absolute;bottom:calc(100% + 4px);left:50%;transform:translateX(-50%);background:#eef6f4;color:#071214;font-size:11px;padding:2px 6px;border-radius:4px;white-space:nowrap;opacity:0;pointer-events:none;transition:opacity .12s}
  .bar:hover b{opacity:1}
  .days{display:flex;gap:5px;margin-top:6px;color:var(--muted);font-size:10px}.days span{flex:1;text-align:center}
  .grid2{display:grid;grid-template-columns:repeat(3,1fr);gap:12px;margin-bottom:16px}
  .rank{list-style:none;margin:0;padding:0}
  .rank li{position:relative;display:flex;justify-content:space-between;padding:6px 8px;border-radius:5px;cursor:pointer;overflow:hidden}
  .rank li:hover{background:#0f2729}
  .rank li.on{outline:1px solid var(--accent)}
  .rank li .fill{position:absolute;inset:0 auto 0 0;background:rgba(94,234,212,.09);z-index:0;transition:width .5s}
  .rank li span{position:relative;z-index:1}.rank li .c{color:var(--accent)}
  .tools{display:flex;flex-wrap:wrap;gap:10px;align-items:center;margin-bottom:12px}
  input[type=search]{flex:1;min-width:200px;font:inherit;color:var(--text);background:var(--panel);border:1px solid var(--line);border-radius:6px;padding:8px 12px;outline:none}
  input[type=search]:focus{border-color:var(--accent)}
  #pills{display:flex;flex-wrap:wrap;gap:8px}
  .pill{display:inline-flex;gap:6px;align-items:center;border:1px solid var(--accent);color:var(--accent);border-radius:6px;padding:4px 9px;font-size:12px;cursor:pointer}
  .pill:hover{background:rgba(94,234,212,.08)}
  .list{border:1px solid var(--line);border-radius:8px;overflow:hidden}
  .row{display:grid;grid-template-columns:100px minmax(0,1.4fr) 90px minmax(0,1fr) minmax(0,.9fr) minmax(0,1.3fr);gap:12px;padding:11px 14px;border-bottom:1px solid #102324;align-items:center;cursor:pointer;transition:background .12s}
  .row:last-child{border-bottom:0}
  .row:hover{background:#0c2224}
  .row.head{background:var(--panel);color:var(--muted);font-size:12px;cursor:default}
  .row.new{animation:flash 1.6s ease-out}@keyframes flash{from{background:rgba(163,230,53,.18)}}
  .cc{display:inline-block;font-size:10.5px;border:1px solid var(--line);border-radius:4px;padding:0 5px;margin-right:6px;color:var(--accent2)}
  .tag{color:var(--accent)}.when{color:var(--muted)}
  .back{font-size:11px;color:var(--accent2);border:1px solid rgba(163,230,53,.35);border-radius:4px;padding:0 5px;margin-left:6px;white-space:nowrap}
  .dur{color:#eef6f4}.dur.long{color:var(--accent2)}.dur.now{color:var(--accent2)}.dur.none{color:var(--muted)}
  .det{grid-column:1/-1;display:none;color:var(--muted);font-size:12.5px;padding-top:6px}
  .row.open .det{display:block}
  .det a{color:var(--accent)}
  .empty{padding:40px;text-align:center;color:var(--muted)}
  .note{color:var(--muted);font-size:11.5px;margin-top:14px}
  @media (max-width:760px){
    .cards{grid-template-columns:repeat(2,1fr)} .cards .card:last-child{grid-column:1/-1} .grid2{grid-template-columns:1fr}
    .row{grid-template-columns:1fr auto;gap:2px 10px}.row.head{display:none}
    .row>.c-where{grid-column:1}.row>.c-when{grid-column:2;grid-row:1;text-align:right}
    .row>.c-from,.row>.c-page,.row>.c-dev{grid-column:1/-1;font-size:12px;color:var(--muted)}
    .row>.c-dur{grid-column:2;grid-row:2;text-align:right}
  }
</style></head><body><div class="wrap">
<header>
  <div><h1>Who visited sohail-shaik</h1><div class="sub" id="sub"></div></div>
  <div style="display:flex;gap:10px;align-items:center">
    <span class="live"><span class="dot"></span><span id="ago">live</span></span>
    <button id="refresh" title="Refresh now"><svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" style="vertical-align:-1px"><path d="M21 12a9 9 0 1 1-3-6.7L21 8"/><path d="M21 3v5h-5"/></svg> Refresh</button>
  </div>
</header>

<div class="cards">
  <div class="card"><div class="n" data-k="total">0</div><div class="l">visits</div></div>
  <div class="card"><div class="n" data-k="today">0</div><div class="l">today</div></div>
  <div class="card"><div class="n" data-k="places">0</div><div class="l">different cities</div></div>
  <div class="card"><div class="n" data-k="avg">0</div><div class="l">avg. time on a page</div></div>
  <div class="card"><div class="n" data-k="resume">0<small>%</small></div><div class="l">opened your resume</div></div>
</div>

<div class="panel">
  <div class="ptitle"><span>last 14 days · click a day to filter</span><span id="peak"></span></div>
  <div class="chart" id="chart"></div><div class="days" id="days"></div>
</div>

<div class="grid2">
  <div class="panel"><div class="ptitle"><span>where they are</span></div><ul class="rank" id="r-place" data-f="place"></ul></div>
  <div class="panel"><div class="ptitle"><span>how they found you</span></div><ul class="rank" id="r-from" data-f="from"></ul></div>
  <div class="panel"><div class="ptitle"><span>device</span></div><ul class="rank" id="r-type" data-f="type"></ul></div>
</div>

<div class="tools">
  <input type="search" id="q" placeholder="Search city, country, site, page…" autocomplete="off">
  <span id="pills"></span>
</div>
<div class="list" id="list"></div>
<p class="note">Location is approximate, from the visitor's network. Click a row for details. Your own browser is excluded from the log once you open this page.</p>
</div>
<script>
try { localStorage.setItem("sohail-nolog", "1"); } catch (e) {}
var DATA = __DATA__; annotate(DATA.visits);
var filters = {}; var q = ""; var seen = {}; var lastLoad = Date.now(); var first = true;
var NAMES = { IN:"India", US:"United States", GB:"United Kingdom", CA:"Canada", DE:"Germany", AU:"Australia", SG:"Singapore", AE:"UAE", FR:"France", NL:"Netherlands", JP:"Japan", IE:"Ireland" };
function esc(s){ return String(s == null ? "" : s).replace(/[&<>"']/g, function(c){ return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]; }); }
function place(v){ return [v.city, v.region].filter(Boolean).join(", ") || (NAMES[v.country] || v.country || "Unknown"); }
function placeKey(v){ return (v.city || "Unknown") + (v.country ? " · " + v.country : ""); }
function dayKey(d){ d = new Date(d); return d.getFullYear() + "-" + (d.getMonth()+1) + "-" + d.getDate(); }
function rel(t){ var s = (Date.now() - new Date(t)) / 1000;
  if (s < 60) return "just now"; if (s < 3600) return Math.floor(s/60) + "m ago"; if (s < 86400) return Math.floor(s/3600) + "h ago";
  if (s < 604800) return Math.floor(s/86400) + "d ago"; return new Date(t).toLocaleDateString([], { month:"short", day:"numeric" }); }
function fmtDur(s){ s = Math.round(s || 0); if (s < 60) return s + "s"; var m = Math.floor(s / 60), r = s % 60;
  if (m < 60) return m + "m" + (r ? " " + r + "s" : ""); return Math.floor(m / 60) + "h " + (m % 60) + "m"; }
function durCell(v){
  if (v.d) return '<span class="dur c-dur' + (v.d >= 120 ? ' long' : '') + '" title="time the page was open and visible">' + fmtDur(v.d) + '</span>';
  if (Date.now() - new Date(v.t) < 30 * 60000) return '<span class="dur now c-dur" title="still on the page, or left before it was measured">on page now</span>';
  return '<span class="dur none c-dur" title="not measured">—</span>';
}
// Group page views by the same browser (vid): a new "visit" starts after 30 min with no activity.
function annotate(list){
  var by = {};
  list.forEach(function(v){ if (v.vid) (by[v.vid] = by[v.vid] || []).push(v); });
  Object.keys(by).forEach(function(k){
    var arr = by[k].slice().sort(function(a, b){ return new Date(a.t) - new Date(b.t); });
    var trip = 0, last = 0, total = 0;
    arr.forEach(function(v){ var t = new Date(v.t).getTime(); if (!last || t - last > 30 * 60000) trip++; last = t + (v.d || 0) * 1000; v._trip = trip; total += v.d || 0; });
    arr.forEach(function(v){ v._trips = trip; v._total = total; v._views = arr.length; });
  });
}
function ord(n){ return n + (n % 10 === 1 && n % 100 !== 11 ? "st" : n % 10 === 2 && n % 100 !== 12 ? "nd" : n % 10 === 3 && n % 100 !== 13 ? "rd" : "th"); }
var GET = { place: placeKey, from: function(v){ return v.from; }, type: function(v){ return v.type; }, page: function(v){ return v.page; }, day: function(v){ return dayKey(v.t); } };
var LABEL = { place:"place", from:"from", type:"device", page:"page", day:"day" };

function filtered(skip){
  var ql = q.toLowerCase();
  return DATA.visits.filter(function(v){
    for (var f in filters) if (f !== skip && GET[f](v) !== filters[f]) return false;
    if (ql && [v.city, v.region, v.country, NAMES[v.country], v.from, v.page, v.os, v.browser, v.type].join(" ").toLowerCase().indexOf(ql) < 0) return false;
    return true;
  });
}
function toggle(f, val){ if (filters[f] === val) delete filters[f]; else filters[f] = val; render(); }

function countUp(el, to, suffix){
  var from = parseInt(el.textContent) || 0, t0 = performance.now();
  function step(now){ var p = Math.min(1, (now - t0) / 600), e = 1 - Math.pow(1 - p, 3);
    el.innerHTML = Math.round(from + (to - from) * e) + (suffix || ""); if (p < 1) requestAnimationFrame(step); }
  requestAnimationFrame(step);
}

function ranks(id, f){
  var ul = document.getElementById(id), m = {};
  filtered(f).forEach(function(v){ var k = GET[f](v); m[k] = (m[k] || 0) + 1; });
  var arr = Object.keys(m).map(function(k){ return [k, m[k]]; }).sort(function(a,b){ return b[1]-a[1]; }).slice(0, 6);
  var max = arr.length ? arr[0][1] : 1;
  ul.innerHTML = arr.length ? arr.map(function(p){
    return '<li data-v="' + esc(p[0]) + '"' + (filters[f] === p[0] ? ' class="on"' : '') + '><span class="fill" style="width:' + (p[1]/max*100) + '%"></span><span>' + esc(p[0]) + '</span><span class="c">' + p[1] + '</span></li>';
  }).join("") : '<li style="cursor:default;color:var(--muted)"><span>nothing yet</span></li>';
}

function chart(){
  var vs = filtered("day"), m = {}, el = document.getElementById("chart"), dl = document.getElementById("days");
  vs.forEach(function(v){ var k = dayKey(v.t); m[k] = (m[k] || 0) + 1; });
  var days = []; for (var i = 13; i >= 0; i--) { var d = new Date(); d.setHours(12,0,0,0); d.setDate(d.getDate() - i); days.push(d); }
  var max = Math.max.apply(null, days.map(function(d){ return m[dayKey(d)] || 0; }).concat([1]));
  el.innerHTML = days.map(function(d){ var k = dayKey(d), n = m[k] || 0;
    return '<div class="bar' + (n ? '' : ' zero') + (filters.day === k ? ' on' : '') + '" data-v="' + k + '"><b>' + n + ' · ' + d.toLocaleDateString([], { weekday:"short", month:"short", day:"numeric" }) + '</b><i style="height:' + (n / max * 100) + '%"></i></div>'; }).join("");
  dl.innerHTML = days.map(function(d, i){ return '<span>' + (i % 2 ? '' : d.getDate()) + '</span>'; }).join("");
  document.getElementById("peak").textContent = "busiest day: " + max + (max === 1 ? " visit" : " visits");
}

function render(){
  var vs = filtered(), all = DATA.visits, today = dayKey(new Date());
  countUp(document.querySelector('[data-k=total]'), vs.length);
  countUp(document.querySelector('[data-k=today]'), vs.filter(function(v){ return dayKey(v.t) === today; }).length);
  countUp(document.querySelector('[data-k=places]'), new Set(vs.map(placeKey)).size);
  var timed = vs.filter(function(v){ return v.d > 0; });
  var avg = timed.length ? Math.round(timed.reduce(function(a, v){ return a + v.d; }, 0) / timed.length) : 0;
  document.querySelector('[data-k=avg]').textContent = timed.length ? fmtDur(avg) : "—";
  var sessions = vs.length ? Math.round(vs.filter(function(v){ return /resume/.test(v.page); }).length / vs.length * 100) : 0;
  countUp(document.querySelector('[data-k=resume]'), sessions, "<small>%</small>");
  document.getElementById("sub").textContent = DATA.total + " visit" + (DATA.total === 1 ? "" : "s") + " logged in total" + (DATA.total > all.length ? " · showing the latest " + all.length : "");
  chart(); ranks("r-place", "place"); ranks("r-from", "from"); ranks("r-type", "type");

  document.getElementById("pills").innerHTML = Object.keys(filters).map(function(f){
    return '<span class="pill" data-f="' + f + '">' + LABEL[f] + ': ' + esc(filters[f]) + ' ✕</span>'; }).join(" ");

  var list = document.getElementById("list");
  list.innerHTML = '<div class="row head"><span>when</span><span>where</span><span>time spent</span><span>came from</span><span>page</span><span>device</span></div>' +
    (vs.length ? vs.map(function(v){
      var id = v.t + v.page, isNew = !first && !seen[id]; seen[id] = 1;
      return '<div class="row' + (isNew ? ' new' : '') + '">' +
        '<span class="when c-when" title="' + esc(new Date(v.t).toLocaleString()) + '">' + rel(v.t) + '</span>' +
        '<span class="c-where"><span class="cc">' + esc(v.country || "??") + '</span>' + esc(place(v)) +
          (v._trip > 1 ? ' <span class="back" title="same browser came back">↻ ' + ord(v._trip) + ' visit</span>' : '') + '</span>' +
        durCell(v) +
        '<span class="tag c-from">' + esc(v.from) + '</span>' +
        '<span class="c-page">' + esc(v.page) + '</span>' +
        '<span class="c-dev">' + esc(v.type) + ' · ' + esc(v.os) + ' · ' + esc(v.browser) + '</span>' +
        '<div class="det">' + esc(new Date(v.t).toLocaleString([], { dateStyle:"full", timeStyle:"short" })) + ' · ' +
          (v.d ? 'stayed ' + fmtDur(v.d) + ' on this page · ' : '') +
          (v._trips ? 'this person: ' + v._trips + (v._trips === 1 ? ' visit' : ' visits') + ', ' + v._views + (v._views === 1 ? ' page' : ' pages') + ', ' + fmtDur(v._total) + ' in total · ' : '') +
          esc([v.city, v.region, NAMES[v.country] || v.country].filter(Boolean).join(", ")) +
          (v.city ? ' · <a target="_blank" rel="noopener" href="https://www.google.com/maps/search/' + encodeURIComponent([v.city, v.region, v.country].filter(Boolean).join(", ")) + '">see on map ↗</a>' : '') + '</div>' +
      '</div>'; }).join("") : '<div class="empty">' + (all.length ? "No visits match these filters." : "No visitors yet. Share your link and they'll show up here.") + '</div>');
  first = false;
}

document.addEventListener("click", function(e){
  var li = e.target.closest(".rank li[data-v]"); if (li) return toggle(li.parentNode.dataset.f, li.dataset.v);
  var bar = e.target.closest(".bar"); if (bar) return toggle("day", bar.dataset.v);
  var pill = e.target.closest(".pill"); if (pill) { delete filters[pill.dataset.f]; return render(); }
  var row = e.target.closest(".row:not(.head)"); if (row && !e.target.closest("a")) row.classList.toggle("open");
});
document.getElementById("q").addEventListener("input", function(e){ q = e.target.value.trim(); render(); });

var btn = document.getElementById("refresh");
function reload(){
  btn.classList.add("spin");
  fetch(location.pathname + location.search + "&format=json", { cache:"no-store" }).then(function(r){ return r.json(); })
    .then(function(d){ DATA = d; annotate(DATA.visits); lastLoad = Date.now(); render(); }).catch(function(){})
    .then(function(){ btn.classList.remove("spin"); });
}
btn.addEventListener("click", reload);
setInterval(reload, 60000);
setInterval(function(){ var s = Math.round((Date.now() - lastLoad) / 1000); document.getElementById("ago").textContent = s < 5 ? "live · just updated" : "live · updated " + (s < 60 ? s + "s" : Math.floor(s/60) + "m") + " ago"; }, 1000);
render();
</script></body></html>`;
