"use strict";

const $ = (selector) => document.querySelector(selector);
const $$ = (selector) => [...document.querySelectorAll(selector)];
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const escapeHTML = (value) => String(value).replace(/[&<>"']/g, (c) => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

// The default document stays readable when animation or JavaScript is unavailable.
if (!reducedMotion.matches && "IntersectionObserver" in window) {
  document.body.classList.add("motion-ready");
  const reveals = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting) { entry.target.classList.add("visible"); reveals.unobserve(entry.target); }
    });
  }, {threshold: 0.06});
  $$(".reveal").forEach((element) => reveals.observe(element));
}

let theme = "light";
try { theme = localStorage.getItem("avatar-theme") || "light"; } catch {}
function setTheme(value) {
  theme = value === "dark" ? "dark" : "light";
  document.documentElement.dataset.theme = theme;
  $(".theme-toggle").setAttribute("aria-label", `Switch to ${theme === "dark" ? "light" : "dark"} theme`);
  try { localStorage.setItem("avatar-theme", theme); } catch {}
}
setTheme(theme);
$(".theme-toggle").addEventListener("click", () => setTheme(theme === "light" ? "dark" : "light"));
function closeMenu() { $("#site-nav").classList.remove("open"); $("#menu-toggle").setAttribute("aria-expanded", "false"); $("#menu-toggle").setAttribute("aria-label", "Open navigation"); }
$("#menu-toggle").addEventListener("click", () => {
  const open = $("#site-nav").classList.toggle("open");
  $("#menu-toggle").setAttribute("aria-expanded", String(open));
  $("#menu-toggle").setAttribute("aria-label", open ? "Close navigation" : "Open navigation");
});
$$("#site-nav a").forEach((link) => link.addEventListener("click", closeMenu));
document.addEventListener("keydown", (event) => { if (event.key === "Escape") closeMenu(); });
let scrollScheduled = false;
function updateProgress() {
  const length = document.documentElement.scrollHeight - innerHeight;
  $(".reading-progress span").style.transform = `scaleX(${length > 0 ? Math.min(1, scrollY / length) : 0})`;
  scrollScheduled = false;
}
addEventListener("scroll", () => { if (!scrollScheduled) { scrollScheduled = true; requestAnimationFrame(updateProgress); } }, {passive: true});
addEventListener("resize", updateProgress);
updateProgress();
const navigationObserver = new IntersectionObserver((entries) => {
  entries.forEach((entry) => {
    if (!entry.isIntersecting) return;
    $$("#site-nav a").forEach((link) => link.classList.toggle("active", link.hash === `#${entry.target.id}`));
  });
}, {rootMargin: "-15% 0px -55% 0px"});
$$("#site-nav a").forEach((link) => { const section = $(link.hash); if (section) navigationObserver.observe(section); });

let backgroundEnabled = !reducedMotion.matches;
let heroVisible = true;
const heroVideos = $$(".hero-grid video");
function updateBackground() {
  const play = backgroundEnabled && heroVisible && !document.hidden;
  heroVideos.forEach((video, index) => {
    if (play && (innerWidth > 550 || index < 4)) {
      if (!video.getAttribute("src")) video.src = video.dataset.src;
      video.muted = true;
      video.play().catch(() => {});
    } else video.pause();
  });
  $("#background-toggle").textContent = backgroundEnabled ? "Pause background" : "Play background";
  $("#background-toggle").setAttribute("aria-pressed", String(backgroundEnabled));
}
$("#background-toggle").addEventListener("click", () => { backgroundEnabled = !backgroundEnabled; updateBackground(); });
new IntersectionObserver(([entry]) => { heroVisible = entry.isIntersecting; updateBackground(); }, {threshold: 0.03}).observe($(".hero"));
document.addEventListener("visibilitychange", updateBackground);
updateBackground();

reducedMotion.addEventListener("change", (event) => {
  if (event.matches) {
    backgroundEnabled = false;
    updateBackground();
    $$(".reveal").forEach((element) => element.classList.add("visible"));
  }
});

$$(".clip-button").forEach((button) => button.addEventListener("click", () => {
  const number = button.dataset.clip;
  const key = number.padStart(2, "0");
  const video = $("#demo-video");
  const wasPlaying = !video.paused;
  video.pause();
  video.src = `assets/videos/rollout-${key}.mp4`;
  video.poster = `assets/posters/rollout-${key}.webp`;
  video.setAttribute("aria-label", `Real-robot demo ${number}`);
  video.load();
  if (wasPlaying) video.play().catch(() => {});
  $("#demo-title").textContent = `Real-robot demo ${number}`;
  $$(".clip-button").forEach((item) => { const active = item === button; item.classList.toggle("selected", active); item.setAttribute("aria-pressed", String(active)); });
}));

let results;
let benchmark = "libero";
let policy = "pi05";
function rowsHTML(rows) {
  return rows.map((row) => `<tr${row.id === "avatar" || row.id === "within" ? ' class="ours-row"' : ""}><th scope="row">${escapeHTML(row.label)}</th><td>${row.success.toFixed(1)}</td><td>${row.latency.toFixed(1)}</td><td>${row.speedup.toFixed(2)}×</td></tr>`).join("");
}
function renderResults() {
  if (!results) return;
  const selected = results.policies.find((item) => item.id === policy);
  const rows = selected.benchmarks[benchmark].main;
  const dense = rows[0];
  const avatar = rows.at(-1);
  const benchmarkName = benchmark === "libero" ? "LIBERO" : "RoboTwin 2.0";
  $("#dense-latency").textContent = dense.latency.toFixed(1);
  $("#avatar-latency").textContent = avatar.latency.toFixed(1);
  $("#result-speedup").textContent = `${avatar.speedup.toFixed(2)}×`;
  $("#results-body").innerHTML = rowsHTML(rows);
  $("#ablation-body").innerHTML = rowsHTML(selected.benchmarks[benchmark].ablation);
  $("#results-caption").textContent = `${benchmarkName} · ${selected.label}`;
  $("#ablation-caption").textContent = `${benchmarkName} · ${selected.label} · component ablations`;
  $("#benchmark-note").textContent = benchmark === "libero" ? "LIBERO reports the unweighted mean over its four official suites." : "RoboTwin 2.0 reports mean task success over clean and randomized conditions.";
  $("#latency-chart").innerHTML = rows.map((row) => `<div class="chart-row${row.id === "avatar" ? " ours" : ""}"><span>${escapeHTML(row.label)}</span><div class="bar-track"><div class="bar-fill" style="--bar:${(100 * row.latency / dense.latency).toFixed(2)}%"></div></div><span class="chart-value">${row.latency.toFixed(1)} ms</span></div>`).join("");
  $("#latency-chart").setAttribute("aria-label", `${benchmarkName}, ${selected.label}. ` + rows.map((row) => `${row.label}: ${row.latency.toFixed(1)} milliseconds`).join(". "));
}
$$("#benchmark-controls button").forEach((button) => button.addEventListener("click", () => {
  benchmark = button.dataset.benchmark;
  $$("#benchmark-controls button").forEach((item) => { const active = item === button; item.classList.toggle("selected", active); item.setAttribute("aria-pressed", String(active)); });
  renderResults();
}));
$("#policy-select").addEventListener("change", (event) => { policy = event.target.value; renderResults(); });
fetch("assets/results.json").then((response) => { if (!response.ok) throw new Error("Results unavailable"); return response.json(); }).then((data) => { results = data; renderResults(); }).catch(() => {
  $("#data-status").textContent = "The default LIBERO results are shown. Additional benchmark data could not be loaded; please reload the page.";
  $("#policy-select").disabled = true;
  $$("#benchmark-controls button").forEach((button) => { button.disabled = true; });
  $("#results .ablation-details").hidden = true;
});

fetch("assets/real-robot.json").then((response) => { if (!response.ok) throw new Error("Real-robot results unavailable"); return response.json(); }).then((data) => {
  $("#real-robot-body").innerHTML = data.results.map((row) => `<tr${row.id === "avatar" ? ' class="ours-row"' : ""}><th scope="row">${escapeHTML(row.label)}</th><td>${row.speedup.toFixed(2)}×</td><td>${row.success.toFixed(1)}</td></tr>`).join("");
  const avatar = data.results.find((row) => row.id === "avatar");
  $("#robot-speedup").textContent = `${avatar.speedup.toFixed(2)}×`;
  $("#robot-success").textContent = `${avatar.success.toFixed(1)}%`;
}).catch(() => { /* The manuscript-backed task table remains available in HTML. */ });

const figureDialog = $("#figure-dialog");
$$(".figure-button").forEach((button) => button.addEventListener("click", () => {
  $("#expanded-figure").src = button.dataset.figure;
  $("#expanded-figure").alt = button.querySelector("img").alt;
  figureDialog.showModal();
  document.body.classList.add("no-scroll");
}));
$("#close-figure").addEventListener("click", () => figureDialog.close());
figureDialog.addEventListener("click", (event) => { if (event.target === figureDialog) figureDialog.close(); });
figureDialog.addEventListener("close", () => document.body.classList.remove("no-scroll"));
$("#copy-citation").addEventListener("click", async () => {
  const citation = $("#bibtex").textContent;
  try {
    await navigator.clipboard.writeText(citation);
    $("#copy-status").textContent = "BibTeX copied.";
    $("#copy-citation").textContent = "Copied";
    setTimeout(() => { $("#copy-citation").textContent = "Copy BibTeX"; }, 2400);
  } catch {
    const range = document.createRange();range.selectNodeContents($("#bibtex"));
    const selection = getSelection();selection.removeAllRanges();selection.addRange(range);
    $("#copy-status").textContent = "Citation selected. Use your browser’s copy command.";
  }
});
