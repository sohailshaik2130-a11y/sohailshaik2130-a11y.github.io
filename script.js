const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const lowPower = window.matchMedia("(hover: none), (max-width: 720px)").matches;

// ---------- Footer year ----------
document.getElementById("year").textContent = new Date().getFullYear();

// ---------- Nav: shrink on scroll + mobile menu ----------
const nav = document.querySelector(".nav");
window.addEventListener("scroll", () => nav.classList.toggle("scrolled", window.scrollY > 20));

const menuBtn = document.querySelector(".menu-btn");
const navLinks = document.querySelector(".nav-links");
menuBtn.addEventListener("click", () => {
  const open = navLinks.classList.toggle("open");
  menuBtn.setAttribute("aria-expanded", open);
  menuBtn.textContent = open ? "✕" : "☰";
});
navLinks.querySelectorAll("a").forEach((a) =>
  a.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuBtn.textContent = "☰";
    menuBtn.setAttribute("aria-expanded", false);
  })
);

// ---------- Typing effect ----------
const typed = document.querySelector(".typed");
if (typed) {
  const words = typed.dataset.words.split(",");
  if (reduceMotion) typed.textContent = words[0];
  else {
    let w = 0, i = 0, deleting = false;
    const tick = () => {
      const word = words[w];
      typed.textContent = word.slice(0, i);
      if (!deleting && i < word.length) i++;
      else if (deleting && i > 0) i--;
      else if (!deleting) { deleting = true; return setTimeout(tick, 1600); }
      else { deleting = false; w = (w + 1) % words.length; }
      setTimeout(tick, deleting ? 40 : 80);
    };
    tick();
  }
}

// ---------- Reveal on scroll + stat counters ----------
const countUp = (el) => {
  const target = +el.dataset.count;
  if (reduceMotion) return (el.textContent = target);
  const start = performance.now();
  const step = (t) => {
    const p = Math.min((t - start) / 1400, 1);
    el.textContent = Math.round(target * (1 - Math.pow(1 - p, 3)));
    if (p < 1) requestAnimationFrame(step);
  };
  requestAnimationFrame(step);
};
const observer = new IntersectionObserver(
  (entries) =>
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      e.target.classList.add("visible");
      e.target.querySelectorAll("[data-count]").forEach(countUp);
      observer.unobserve(e.target);
    }),
  { threshold: 0.12 }
);
document.querySelectorAll(".reveal").forEach((el) => observer.observe(el));

// ---------- Project filters ----------
document.querySelectorAll(".filter").forEach((btn) =>
  btn.addEventListener("click", () => {
    document.querySelectorAll(".filter").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    const f = btn.dataset.filter;
    document.querySelectorAll(".project").forEach((p) => {
      const cats = p.dataset.category.split(" ");
      p.classList.toggle("hide", f !== "all" && !cats.includes(f));
    });
  })
);

// ---------- Canvas helper (crisp on hi-dpi) ----------
function fitCanvas(canvas) {
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const { width, height } = canvas.getBoundingClientRect();
  canvas.width = width * dpr;
  canvas.height = height * dpr;
  const ctx = canvas.getContext("2d");
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return { ctx, w: width, h: height };
}

// ---------- Background: drifting "cells" ----------
(() => {
  const canvas = document.getElementById("cells");
  let ctx, w, h, cells = [];
  const init = () => {
    ({ ctx, w, h } = fitCanvas(canvas));
    const n = Math.round((w * h) / (lowPower ? 60000 : 38000));
    cells = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15,
      hue: Math.random() < 0.8 ? 170 : 85,
      phase: Math.random() * Math.PI * 2,
    }));
  };
  const m = { x: -999, y: -999 };
  window.addEventListener("pointermove", (e) => { m.x = e.clientX; m.y = e.clientY; });
  const draw = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const c of cells) {
      const dx = c.x - m.x, dy = c.y - m.y, d2 = dx * dx + dy * dy;
      if (d2 < 140 * 140 && d2 > 1) { const f = (1 - Math.sqrt(d2) / 140) * 0.9; c.x += (dx / Math.sqrt(d2)) * f; c.y += (dy / Math.sqrt(d2)) * f; }
      c.x = (c.x + c.vx + w) % w;
      c.y = (c.y + c.vy + h) % h;
      const a = 0.25 + 0.25 * Math.sin(t / 1500 + c.phase);
      ctx.beginPath();
      ctx.fillStyle = `hsla(${c.hue}, 80%, 65%, ${a})`;
      ctx.shadowColor = `hsla(${c.hue}, 80%, 65%, 0.8)`;
      ctx.shadowBlur = lowPower ? 0 : 8;
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  };
  init();
  window.addEventListener("resize", init);
  requestAnimationFrame(draw);
})();

// ---------- Hero: interactive DNA double helix ----------
// Hover: the strands unzip around your cursor and show base letters.
// Move left/right: spin the helix. Click: send an unzipping wave along the DNA.
(() => {
  const canvas = document.getElementById("helix");
  if (!canvas) return;
  let ctx, w, h;
  const init = () => ({ ctx, w, h } = fitCanvas(canvas));
  const bases = 26;
  const PAIRS = [["A", "T"], ["T", "A"], ["G", "C"], ["C", "G"]];
  const seq = Array.from({ length: bases }, (_, i) => PAIRS[(i * 7 + (i % 3) * 5 + 3) % 4]);
  const sep = new Float32Array(bases); // 0 = zipped, 1 = fully unzipped
  const mouse = { x: 0.5, y: 0.5, active: false };
  const ripples = [];
  const readout = document.getElementById("bp-readout");
  let lastLabel = "";
  let rot = 0, last = performance.now();

  const pos = (e) => {
    const r = canvas.getBoundingClientRect();
    return [(e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height];
  };
  canvas.addEventListener("pointermove", (e) => { [mouse.x, mouse.y] = pos(e); mouse.active = true; });
  canvas.addEventListener("pointerleave", () => { mouse.active = false; if (readout) { readout.textContent = "—"; lastLabel = ""; } });
  canvas.addEventListener("pointerdown", (e) => {
    const [, y] = pos(e);
    ripples.push({ y: y * h, t: performance.now() });
  });

  const draw = (now) => {
    const dt = Math.min(now - last, 50); last = now;
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, amp = Math.min(w * 0.28, 110), spacing = h / (bases + 1);
    // spin: steady by default, steered by cursor x when hovering
    const speed = mouse.active ? (mouse.x - 0.5) * 0.004 + 0.0002 : 1 / 1600;
    rot += dt * speed;

    const my = mouse.y * h;
    let nearest = -1, nearestD = Infinity;
    for (let i = 0; i < bases; i++) {
      const y = spacing * (i + 1);
      let target = 0;
      if (mouse.active) {
        const d = y - my;
        target = Math.exp(-(d * d) / (2 * 42 * 42)) * 0.95;
        if (Math.abs(d) < nearestD) { nearestD = Math.abs(d); nearest = i; }
      }
      for (const r of ripples) {
        const age = now - r.t, front = age * 0.45;
        const d = Math.abs(y - r.y) - front;
        target = Math.max(target, Math.exp(-(d * d) / (2 * 26 * 26)) * Math.exp(-age / 1400));
      }
      sep[i] += (target - sep[i]) * 0.12;
    }
    while (ripples.length && now - ripples[0].t > 3000) ripples.shift();

    const pts = [];
    for (let i = 0; i < bases; i++) {
      const y = spacing * (i + 1);
      const a = i * 0.45 + rot;
      const A = amp * (1 + sep[i] * 0.55);
      pts.push({ y, s: sep[i], x1: cx + Math.sin(a) * A, x2: cx + Math.sin(a + Math.PI) * A, z1: Math.cos(a), z2: Math.cos(a + Math.PI) });
    }

    // rungs (base pairs): break apart as the strands unzip
    pts.forEach((p, i) => {
      const g = ctx.createLinearGradient(p.x1, 0, p.x2, 0);
      g.addColorStop(0, `rgba(94,234,212,${0.5 + p.s * 0.4})`);
      g.addColorStop(1, `rgba(163,230,53,${0.5 + p.s * 0.4})`);
      ctx.strokeStyle = g;
      ctx.lineWidth = i === nearest ? 2.5 : 1.5;
      const mid = (p.x1 + p.x2) / 2, gap = p.s * Math.abs(p.x2 - p.x1) * 0.45;
      const dir = Math.sign(p.x2 - p.x1) || 1;
      ctx.beginPath();
      ctx.moveTo(p.x1, p.y); ctx.lineTo(mid - (dir * gap) / 2, p.y);
      ctx.moveTo(mid + (dir * gap) / 2, p.y); ctx.lineTo(p.x2, p.y);
      ctx.stroke();
    });

    // backbones
    const strand = (key, zkey, color) => {
      ctx.strokeStyle = color.replace("A", 0.9); ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[key], p.y) : ctx.moveTo(p[key], p.y)));
      ctx.stroke();
      for (const p of pts) {
        const depth = (p[zkey] + 1) / 2;
        ctx.beginPath();
        ctx.fillStyle = color.replace("A", 0.35 + depth * 0.65);
        ctx.shadowColor = color.replace("A", 1);
        ctx.shadowBlur = 6 + depth * 14 + p.s * 10;
        ctx.arc(p[key], p.y, 2.5 + depth * 3.5 + p.s * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };
    strand("x1", "z1", "rgba(94,234,212,A)");
    strand("x2", "z2", "rgba(163,230,53,A)");

    // base letters appear where the DNA is open
    ctx.font = "600 12px 'JetBrains Mono', monospace";
    ctx.textAlign = "center"; ctx.textBaseline = "middle";
    pts.forEach((p, i) => {
      const alpha = Math.max(0, (p.s - 0.25) / 0.6);
      if (alpha <= 0.02) return;
      const dir = Math.sign(p.x2 - p.x1) || 1;
      ctx.fillStyle = `rgba(236,254,255,${Math.min(alpha, 1)})`;
      ctx.fillText(seq[i][0], p.x1 + dir * 14, p.y - 9);
      ctx.fillText(seq[i][1], p.x2 - dir * 14, p.y - 9);
    });

    // live readout of the base pair under the cursor
    if (readout && nearest >= 0) {
      const [b1, b2] = seq[nearest];
      const bond = b1 === "G" || b1 === "C" ? "≡" : "=";
      const label = `#${String(nearest + 1).padStart(2, "0")} · ${b1}${bond}${b2}`;
      if (label !== lastLabel) { readout.textContent = label; lastLabel = label; }
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  };
  init();
  window.addEventListener("resize", init);
  requestAnimationFrame(draw);
})();

// ---------- Featured project: live scrolling spectrogram ----------
document.querySelectorAll(".spectrogram").forEach((canvas) => {
  let ctx, w, h;
  const init = () => {
    ({ ctx, w, h } = fitCanvas(canvas));
    ctx.fillStyle = "#030a0e";
    ctx.fillRect(0, 0, w, h);
  };
  const color = (v) => {
    // dark -> teal -> green -> pale yellow
    const hue = 190 - v * 120, light = 6 + v * 60;
    return `hsl(${hue}, 85%, ${light}%)`;
  };
  let t = 0;
  const bins = 64;
  const drawColumn = () => {
    t++;
    // shift left by 2px
    const dpr = canvas.width / w;
    ctx.drawImage(canvas, 2 * dpr, 0, canvas.width - 2 * dpr, canvas.height, 0, 0, w - 2, h);
    const binH = h / bins;
    // synthetic bird-call chirps + noise floor
    const chirpPhase = (t % 90) / 90;
    const chirpOn = chirpPhase < 0.35;
    const chirpBin = 20 + Math.sin(chirpPhase * Math.PI * 2.2) * 10 + chirpPhase * 25;
    const call2 = t % 140 > 100;
    for (let b = 0; b < bins; b++) {
      let v = Math.random() * 0.12 + (b < 8 ? 0.15 * (1 - b / 8) : 0);
      if (chirpOn) v += Math.exp(-((b - chirpBin) ** 2) / 4) * 0.95 + Math.exp(-((b - chirpBin * 1.6) ** 2) / 5) * 0.35;
      if (call2) v += Math.exp(-((b - 12) ** 2) / 3) * 0.6;
      ctx.fillStyle = color(Math.min(v, 1));
      ctx.fillRect(w - 2, h - (b + 1) * binH, 2, binH + 0.5);
    }
  };
  const prefill = () => { for (let i = 0; i < w / 2; i++) drawColumn(); };
  let last = 0;
  const loop = (now) => {
    if (now - last > 33) { drawColumn(); last = now; } // ~30fps scroll
    requestAnimationFrame(loop);
  };
  init();
  prefill(); // so it isn't empty on load
  window.addEventListener("resize", () => { init(); prefill(); });
  if (!reduceMotion) requestAnimationFrame(loop);
});

// ---------- Smooth fade when leaving for another page on this site ----------
// (browsers with cross-document view transitions handle this natively)
if (!("onpagereveal" in window)) {
  document.addEventListener("click", (e) => {
    const a = e.target.closest("a[href]");
    if (!a || a.target === "_blank" || a.hasAttribute("download") || e.ctrlKey || e.metaKey || e.shiftKey) return;
    const url = new URL(a.href, location.href);
    if (url.origin !== location.origin || (url.pathname === location.pathname && url.hash)) return;
    e.preventDefault();
    document.body.classList.add("leaving");
    setTimeout(() => (location.href = url.href), 220);
  });
  window.addEventListener("pageshow", () => document.body.classList.remove("leaving"));
}

// ================= Résumé page interactions =================
// Reading progress bar
(() => {
  const bar = document.querySelector(".read-progress span");
  if (!bar) return;
  const update = () => {
    const max = document.documentElement.scrollHeight - innerHeight;
    bar.style.transform = `scaleX(${max > 0 ? scrollY / max : 0})`;
  };
  addEventListener("scroll", update, { passive: true });
  update();
})();

// Scroll-spy for the side index
(() => {
  const links = [...document.querySelectorAll(".rs-index a")];
  if (!links.length) return;
  const spy = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      if (!e.isIntersecting) return;
      links.forEach((l) => l.classList.toggle("active", l.getAttribute("href") === "#" + e.target.id));
    });
  }, { rootMargin: "-45% 0px -50% 0px" });
  links.forEach((l) => { const s = document.querySelector(l.getAttribute("href")); if (s) spy.observe(s); });
})();

// Interactive sound wave: amplitude and pitch follow the cursor
(() => {
  const canvas = document.getElementById("wave");
  if (!canvas) return;
  let ctx, w, h;
  const init = () => ({ ctx, w, h } = fitCanvas(canvas));
  const mouse = { x: 0.5, y: 0.5, active: false };
  let energy = 0.35, freq = 1;
  canvas.addEventListener("pointermove", (e) => {
    const r = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - r.left) / r.width;
    mouse.y = (e.clientY - r.top) / r.height;
    mouse.active = true;
  });
  canvas.addEventListener("pointerleave", () => (mouse.active = false));
  canvas.addEventListener("pointerdown", () => (energy = 1.4)); // click = a loud "call"
  const layers = [
    { color: "94,234,212", amp: 1, speed: 1, width: 2.2 },
    { color: "163,230,53", amp: 0.6, speed: 1.6, width: 1.4 },
    { color: "192,132,252", amp: 0.35, speed: 2.3, width: 1 },
  ];
  const draw = (t) => {
    ctx.clearRect(0, 0, w, h);
    // faint grid like an oscilloscope
    ctx.strokeStyle = "rgba(94,234,212,0.06)"; ctx.lineWidth = 1;
    for (let x = 0; x < w; x += 32) { ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x, h); ctx.stroke(); }
    for (let y = 0; y < h; y += 32) { ctx.beginPath(); ctx.moveTo(0, y); ctx.lineTo(w, y); ctx.stroke(); }
    const targetE = mouse.active ? 0.35 + (1 - mouse.y) * 0.9 : 0.35;
    const targetF = mouse.active ? 0.6 + mouse.x * 2.4 : 1;
    energy += (targetE - energy) * 0.06;
    freq += (targetF - freq) * 0.06;
    const mid = h / 2, time = t / 1000;
    for (const L of layers) {
      ctx.beginPath();
      for (let x = 0; x <= w; x += 2) {
        const u = x / w;
        const env = Math.sin(Math.PI * u) ** 1.5; // fade at edges
        // bird-call-like chirp packets riding on a carrier
        const packet = 0.55 + 0.45 * Math.sin(u * 6 - time * 1.3 * L.speed);
        const y = mid + Math.sin(u * 40 * freq - time * 4 * L.speed) * packet * env * energy * L.amp * (h * 0.32)
                      + Math.sin(u * 9 + time * L.speed) * env * 6;
        x ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
      }
      ctx.strokeStyle = `rgba(${L.color},0.9)`;
      ctx.lineWidth = L.width;
      ctx.shadowColor = `rgba(${L.color},0.9)`;
      ctx.shadowBlur = 12;
      ctx.stroke();
    }
    ctx.shadowBlur = 0;
    if (mouse.active) {
      ctx.fillStyle = "rgba(236,254,255,0.9)";
      ctx.beginPath(); ctx.arc(mouse.x * w, mouse.y * h, 3, 0, Math.PI * 2); ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  };
  init();
  addEventListener("resize", init);
  requestAnimationFrame(draw);
})();

// Skill highlighter: hover/tap a skill to light up the bullets that use it
(() => {
  const tags = document.querySelectorAll(".rs-skills [data-skill]");
  if (!tags.length) return;
  const bullets = document.querySelectorAll(".rs-bullets [data-skills]");
  let locked = null;
  const show = (skill) => {
    document.body.classList.toggle("skill-focus", !!skill);
    bullets.forEach((b) => b.classList.toggle("hit", !!skill && b.dataset.skills.split(" ").includes(skill)));
    tags.forEach((t) => t.classList.toggle("active", !!skill && t.dataset.skill === skill));
  };
  tags.forEach((t) => {
    t.addEventListener("mouseenter", () => !locked && show(t.dataset.skill));
    t.addEventListener("mouseleave", () => !locked && show(null));
    t.addEventListener("click", () => { locked = locked === t.dataset.skill ? null : t.dataset.skill; show(locked); });
  });
  document.addEventListener("click", (e) => { if (locked && !e.target.closest("[data-skill]")) { locked = null; show(null); } });
})();

// Subtle 3D tilt on featured cards
document.querySelectorAll(".tilt").forEach((card) => {
  if (reduceMotion || matchMedia("(hover: none)").matches) return;
  card.addEventListener("pointermove", (e) => {
    const r = card.getBoundingClientRect();
    const x = (e.clientX - r.left) / r.width - 0.5, y = (e.clientY - r.top) / r.height - 0.5;
    card.style.transform = `perspective(900px) rotateY(${x * 5}deg) rotateX(${-y * 5}deg) translateY(-4px)`;
  });
  card.addEventListener("pointerleave", () => (card.style.transform = ""));
});


// Touch devices: say "tap" instead of "hover"
if (matchMedia("(hover: none)").matches) {
  document.querySelectorAll(".wave-hint, .rs-hint").forEach((el) => {
    el.textContent = el.textContent.replace("hover the DNA · click to unzip", "tap the DNA to unzip it")
      .replace("move your cursor over the signal", "touch and drag across the signal")
      .replace("hover or tap a skill", "tap a skill");
  });
}

// Private visit log (approximate city, referrer site, device, time spent). Silent for visitors;
// skipped on GitHub Pages/local previews, for bots, and for the site owner's browser.
// One record per page per browser session; refreshes keep adding to the same record's time.
(() => {
  const h = location.hostname;
  if (location.protocol === "file:" || h.endsWith("github.io") || /^(localhost|127\.0\.0\.1)$/.test(h)) return;
  const ss = window.sessionStorage;
  let id, first, base = 0, isNew = false, vid;
  try {
    if (localStorage.getItem("sohail-nolog")) return;
    // Anonymous random id kept in this browser, so repeat visits by the same person can be grouped.
    vid = localStorage.getItem("sohail-vid");
    if (!vid) { vid = Math.random().toString(36).slice(2, 14); localStorage.setItem("sohail-vid", vid); }
    const k = "visit:" + location.pathname;
    const saved = JSON.parse(ss.getItem(k) || "null");
    if (saved) ({ id, first, base } = saved);
    else { id = Math.random().toString(36).slice(2, 12) + Date.now().toString(36); first = Date.now(); isNew = true; }
    ss.setItem(k, JSON.stringify({ id, first, base }));
  } catch (e) { return; }

  const send = (d) => {
    const data = JSON.stringify({ id, vid, p: location.pathname, r: document.referrer, ago: Date.now() - first, d });
    if (!(navigator.sendBeacon && navigator.sendBeacon("/api/visit", data))) {
      fetch("/api/visit", { method: "POST", body: data, keepalive: true }).catch(() => {});
    }
  };

  // Count only the time the tab is actually visible.
  let shownAt = document.visibilityState === "visible" ? Date.now() : 0, total = base, lastSent = -1;
  const flush = () => {
    if (shownAt) { total += Date.now() - shownAt; shownAt = 0; }
    const secs = Math.round(total / 1000);
    try { ss.setItem("visit:" + location.pathname, JSON.stringify({ id, first, base: total })); } catch (e) {}
    if (secs !== lastSent && secs > 0) { lastSent = secs; send(secs); }
  };
  document.addEventListener("visibilitychange", () => {
    if (document.visibilityState === "hidden") flush(); else shownAt = Date.now();
  });
  addEventListener("pagehide", flush);
  if (isNew) send(Math.round(base / 1000));
})();
