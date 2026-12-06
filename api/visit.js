// Records one anonymous visit: approximate location (from Vercel's IP geolocation
// headers), referrer site, device and page. The IP address itself is never stored.
import { put } from "@vercel/blob";

const decode = (v) => {
  try { return v ? decodeURIComponent(v) : ""; } catch { return v || ""; }
};

function device(ua) {
  const os = /iPhone|iPad|iPod/.test(ua) ? "iOS" : /Android/.test(ua) ? "Android" : /Windows/.test(ua) ? "Windows"
    : /Mac OS X|Macintosh/.test(ua) ? "macOS" : /Linux/.test(ua) ? "Linux" : "Other";
  const browser = /Edg\//.test(ua) ? "Edge" : /OPR\/|Opera/.test(ua) ? "Opera" : /SamsungBrowser/.test(ua) ? "Samsung"
    : /Firefox\//.test(ua) ? "Firefox" : /Chrome\//.test(ua) ? "Chrome" : /Safari\//.test(ua) ? "Safari" : "Other";
  const type = /iPad|Tablet/.test(ua) ? "tablet" : /Mobi|iPhone|Android/.test(ua) ? "phone" : "desktop";
  return { os, browser, type };
}

export default async function handler(req, res) {
  if (req.method !== "POST") return res.status(405).end();
  const ua = req.headers["user-agent"] || "";
  if (/bot|crawl|spider|slurp|preview|headless|lighthouse/i.test(ua)) return res.status(204).end();

  let body = req.body || {};
  if (typeof body === "string") { try { body = JSON.parse(body); } catch { body = {}; } }

  let ref = "";
  try { ref = body.r ? new URL(String(body.r)).hostname.replace(/^www\./, "") : ""; } catch {}
  if (ref.endsWith("vercel.app") || ref.endsWith("github.io")) ref = ""; // moving between own pages

  // One record per page view session (id from the browser). Later beacons overwrite it with the
  // time spent so far; the start time is rebuilt from how long ago the visit began.
  const id = /^[a-z0-9]{8,32}$/.test(String(body.id || "")) ? String(body.id) : null;
  const ago = Math.min(Math.max(Number(body.ago) || 0, 0), 12 * 3600e3);
  const secs = Math.min(Math.max(Math.round(Number(body.d) || 0), 0), 6 * 3600);
  const start = new Date(Date.now() - ago);
  const visit = {
    t: start.toISOString(),
    city: decode(req.headers["x-vercel-ip-city"]),
    region: req.headers["x-vercel-ip-country-region"] || "",
    country: req.headers["x-vercel-ip-country"] || "",
    from: ref || "direct",
    page: String(body.p || "/").slice(0, 80),
    d: secs,
    vid: /^[a-z0-9]{6,20}$/.test(String(body.vid || "")) ? String(body.vid) : "",
    seen: new Date().toISOString(),
    ...device(ua),
  };

  try {
    const name = id || start.toISOString().replace(/[:.]/g, "-");
    await put(`visits/${name}.json`, JSON.stringify(visit), {
      access: "private",
      addRandomSuffix: !id,
      allowOverwrite: !!id,
      contentType: "application/json",
    });
  } catch (e) {
    console.error("visit log failed", e);
  }
  res.status(204).end();
}
