const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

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
    const n = Math.round((w * h) / 38000);
    cells = Array.from({ length: n }, () => ({
      x: Math.random() * w, y: Math.random() * h,
      r: 1 + Math.random() * 2.5,
      vx: (Math.random() - 0.5) * 0.15, vy: (Math.random() - 0.5) * 0.15,
      hue: Math.random() < 0.8 ? 170 : 85,
      phase: Math.random() * Math.PI * 2,
    }));
  };
  const draw = (t) => {
    ctx.clearRect(0, 0, w, h);
    for (const c of cells) {
      c.x = (c.x + c.vx + w) % w;
      c.y = (c.y + c.vy + h) % h;
      const a = 0.25 + 0.25 * Math.sin(t / 1500 + c.phase);
      ctx.beginPath();
      ctx.fillStyle = `hsla(${c.hue}, 80%, 65%, ${a})`;
      ctx.shadowColor = `hsla(${c.hue}, 80%, 65%, 0.8)`;
      ctx.shadowBlur = 8;
      ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2);
      ctx.fill();
    }
    if (!reduceMotion) requestAnimationFrame(draw);
  };
  init();
  window.addEventListener("resize", init);
  requestAnimationFrame(draw);
})();

// ---------- Hero: rotating DNA double helix ----------
(() => {
  const canvas = document.getElementById("helix");
  if (!canvas) return;
  let ctx, w, h;
  const init = () => ({ ctx, w, h } = fitCanvas(canvas));
  const bases = 26;
  const draw = (t) => {
    ctx.clearRect(0, 0, w, h);
    const cx = w / 2, amp = Math.min(w * 0.28, 110), spacing = h / (bases + 1);
    const rot = t / 1600;
    const pts = [];
    for (let i = 0; i < bases; i++) {
      const y = spacing * (i + 1);
      const a = i * 0.45 + rot;
      pts.push({ y, x1: cx + Math.sin(a) * amp, x2: cx + Math.sin(a + Math.PI) * amp, z1: Math.cos(a), z2: Math.cos(a + Math.PI) });
    }
    // rungs (base pairs)
    for (const p of pts) {
      const g = ctx.createLinearGradient(p.x1, 0, p.x2, 0);
      g.addColorStop(0, "rgba(94,234,212,0.5)");
      g.addColorStop(1, "rgba(163,230,53,0.5)");
      ctx.strokeStyle = g;
      ctx.lineWidth = 1.5;
      ctx.beginPath(); ctx.moveTo(p.x1, p.y); ctx.lineTo(p.x2, p.y); ctx.stroke();
    }
    // backbones
    const strand = (key, zkey, color) => {
      ctx.strokeStyle = color; ctx.lineWidth = 2; ctx.beginPath();
      pts.forEach((p, i) => (i ? ctx.lineTo(p[key], p.y) : ctx.moveTo(p[key], p.y)));
      ctx.stroke();
      for (const p of pts) {
        const depth = (p[zkey] + 1) / 2; // 0 back .. 1 front
        ctx.beginPath();
        ctx.fillStyle = color.replace("A", 0.35 + depth * 0.65);
        ctx.shadowColor = color.replace("A", 1);
        ctx.shadowBlur = 6 + depth * 14;
        ctx.arc(p[key], p.y, 2.5 + depth * 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.shadowBlur = 0;
    };
    strand("x1", "z1", "rgba(94,234,212,A)");
    strand("x2", "z2", "rgba(163,230,53,A)");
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
