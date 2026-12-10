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

let allocationMode = "avatar";
let allocationRunning = !reducedMotion.matches;
let allocationVisible = false;
let currentStep = -1;
function renderLattice() {
  const budget = Number($("#budget").value);
  const selected = new Set([0, ...Array.from({length: budget - 1}, (_, i) => 11 - budget + i)]);
  const anchors = new Set([4, 7, 10, 13]);
  let fresh = 0;
  const cells = [];
  for (let k = 0; k < 10; k++) {
    for (let h = 0; h < 16; h++) {
      let category;
      if (allocationMode === "dense" || k === 0) category = "fresh";
      else if (!selected.has(k)) category = "integration";
      else if (h < 4) category = "cross";
      else category = anchors.has(h) ? "fresh" : "within";
      if (category === "fresh") fresh++;
      cells.push(`<span class="lattice-cell ${category}" data-step="${k}"></span>`);
    }
  }
  $("#lattice").innerHTML = cells.join("");
  $("#budget-value").textContent = allocationMode === "dense" ? "10 / 10" : `${budget} / 10`;
  $("#budget").disabled = allocationMode === "dense";
  $("#lattice-summary").innerHTML = `<strong>${fresh} / 160</strong> fresh action-position evaluations in this illustration`;
  $("#allocation-play").textContent = allocationRunning ? "Pause" : "Play";
  $("#allocation-play").setAttribute("aria-pressed", String(allocationRunning));
  currentStep = -1;
}
$$("#allocation-mode button").forEach((button) => button.addEventListener("click", () => {
  allocationMode = button.dataset.mode;
  $$("#allocation-mode button").forEach((item) => { const active = item === button; item.classList.toggle("selected", active); item.setAttribute("aria-pressed", String(active)); });
  renderLattice();
}));
$("#budget").addEventListener("input", renderLattice);
$("#allocation-play").addEventListener("click", () => { allocationRunning = !allocationRunning; renderLattice(); });
new IntersectionObserver(([entry]) => { allocationVisible = entry.isIntersecting; }, {threshold: 0.1}).observe($(".lattice-panel"));
setInterval(() => {
  if (!allocationRunning || !allocationVisible || document.hidden) return;
  $$(".lattice-cell.current-step").forEach((cell) => cell.classList.remove("current-step"));
  currentStep = (currentStep + 1) % 10;
  $$(`.lattice-cell[data-step="${currentStep}"]`).forEach((cell) => cell.classList.add("current-step"));
}, 650);
renderLattice();
reducedMotion.addEventListener("change", (event) => {
  if (event.matches) { backgroundEnabled = false; allocationRunning = false; updateBackground(); renderLattice(); $$(".reveal").forEach((element) => element.classList.add("visible")); }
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

const analyses = {
  regularity: {alt:"Action trajectories and similarity heatmaps along integration time, neighboring action positions, and overlapping chunks.", caption:"Neighboring action positions become more similar in later integration steps, complementing the declining similarity between integration steps."},
  probe: {alt:"Integration trajectory regularity, gripper-based prediction of high-refinement chunks, and comparison with translation and rotation probes.", caption:"The standard deviation of the first-step gripper-velocity profile is an inexpensive online cue for subsequent refinement demand."},
  reuse: {alt:"Cross-chunk reuse rates across LIBERO suites and representative RoboTwin tasks.", caption:"Cross-chunk reuse is substantial but task-dependent. AVATAR validates overlapping predictions rather than copying them unconditionally."}
};
$$(".analysis-tabs button").forEach((button) => button.addEventListener("click", () => {
  const key = button.dataset.analysis;
  const data = analyses[key];
  $("#analysis-image").src = `assets/figures/${key}.webp`;
  $("#analysis-image").alt = data.alt;
  $("#analysis-figure").dataset.figure = `assets/figures/${key}.webp`;
  $("#analysis-caption").textContent = data.caption;
  $$(".analysis-tabs button").forEach((item) => { const active = item === button; item.classList.toggle("selected", active); item.setAttribute("aria-pressed", String(active)); });
}));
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
