"use strict";

(() => {
  const clock = (seconds) => {
    if (!Number.isFinite(seconds)) return "0:00";
    const whole = Math.max(0, Math.floor(seconds));
    return `${Math.floor(whole / 60)}:${String(whole % 60).padStart(2, "0")}`;
  };

  class PairPlayer {
    constructor(root) {
      this.root = root;
      this.videos = [...root.querySelectorAll("video")];
      this.playButton = root.querySelector(".pair-play");
      this.seek = root.querySelector(".pair-seek");
      this.status = root.querySelector(".pair-status");
      this.generation = 0;
      this.loading = false;
      this.videos.forEach((video) => {
        video.controls = false;
        video.muted = true;
        video.playbackRate = 1;
        video.addEventListener("timeupdate", () => this.updateClock());
        video.addEventListener("loadedmetadata", () => this.updateClock());
        video.addEventListener("ended", () => {
          video.parentElement.querySelector(".pair-end").hidden = false;
          if (this.videos.every((item) => item.ended)) {
            this.playButton.textContent = "Replay both";
            this.playButton.setAttribute("aria-pressed", "false");
            this.status.textContent = "Both clips finished. Replay to compare again.";
          }
        });
        video.addEventListener("error", () => {
          if (!video.getAttribute("src")) return;
          this.pause();
          this.status.textContent = "A video could not be loaded. Retry playback or choose another scene.";
        });
      });
      this.playButton.addEventListener("click", () => {
        if (this.videos.some((video) => !video.paused)) this.pause();
        else this.play();
      });
      root.querySelector(".pair-restart").addEventListener("click", () => {
        this.pause();
        this.resetTime();
        this.play();
      });
      this.seek.addEventListener("input", () => {
        const time = Number(this.seek.value);
        this.videos.forEach((video) => {
          if (video.readyState > 0) video.currentTime = Math.min(time, video.duration);
          video.parentElement.querySelector(".pair-end").hidden = time < this.duration(video);
        });
        this.updateClock(time);
      });
      const fullScreen = root.querySelector(".pair-fullscreen");
      if (!root.requestFullscreen) fullScreen.hidden = true;
      else fullScreen.addEventListener("click", () => {
        const action = document.fullscreenElement ? document.exitFullscreen() : root.requestFullscreen();
        action.catch(() => { this.status.textContent = "Full screen is unavailable in this browser."; });
      });
      document.addEventListener("visibilitychange", () => { if (document.hidden) this.pause(); });
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting && !root.matches(":fullscreen")) this.pause();
      }, {threshold: 0.02}).observe(root);
      this.updateClock();
    }

    duration(video) {
      return Number.isFinite(video.duration) ? video.duration : Number(video.dataset.duration) || 0;
    }

    updateClock(explicitTime) {
      const duration = Math.max(...this.videos.map((video) => this.duration(video)));
      const time = explicitTime ?? Math.max(...this.videos.map((video) => video.currentTime));
      this.seek.disabled = this.videos.some((video) => video.readyState === 0);
      this.seek.max = String(duration || 1);
      this.seek.value = String(Math.min(time, duration));
      this.root.querySelector(".pair-time").textContent = `${clock(time)} / ${clock(duration)}`;
    }

    resetTime() {
      this.videos.forEach((video) => {
        if (video.readyState > 0) video.currentTime = 0;
        video.parentElement.querySelector(".pair-end").hidden = true;
      });
      this.updateClock(0);
    }

    ready(video) {
      if (video.readyState >= 3) return Promise.resolve();
      return new Promise((resolve, reject) => {
        const done = (error) => {
          clearTimeout(timeout);
          video.removeEventListener("canplay", success);
          video.removeEventListener("error", failure);
          error ? reject(error) : resolve();
        };
        const success = () => done();
        const failure = () => done(new Error("Video loading failed"));
        const timeout = setTimeout(() => done(new Error("Video loading timed out")), 30000);
        video.addEventListener("canplay", success, {once: true});
        video.addEventListener("error", failure, {once: true});
        video.preload = "auto";
        if (video.readyState === 0) video.load();
      });
    }

    async play() {
      if (this.loading) return;
      if (this.videos.every((video) => video.ended)) this.resetTime();
      const generation = this.generation;
      this.loading = true;
      this.playButton.disabled = true;
      this.playButton.textContent = "Loading…";
      this.status.textContent = "Loading both clips…";
      try {
        await Promise.all(this.videos.map((video) => this.ready(video)));
        if (generation !== this.generation) return;
        await Promise.all(this.videos.filter((video) => !video.ended).map((video) => {
          video.playbackRate = 1;
          return video.play();
        }));
        if (generation !== this.generation) {
          this.videos.forEach((video) => video.pause());
          return;
        }
        this.playButton.textContent = "Pause both";
        this.playButton.setAttribute("aria-pressed", "true");
        this.status.textContent = "Playing together at 1×. A finished clip holds its final frame.";
      } catch {
        if (generation !== this.generation) return;
        this.pause();
        this.status.textContent = "Playback could not start. Press Play both to retry.";
      } finally {
        if (generation === this.generation) {
          this.loading = false;
          this.playButton.disabled = false;
        }
      }
    }

    pause() {
      const wasActive = this.loading || this.videos.some((video) => !video.paused);
      if (this.loading) {
        this.generation += 1;
        this.loading = false;
        this.playButton.disabled = false;
      }
      this.videos.forEach((video) => video.pause());
      this.playButton.textContent = this.videos.every((video) => video.ended) ? "Replay both" : "Play both";
      this.playButton.setAttribute("aria-pressed", "false");
      if (wasActive) this.status.textContent = "Paused. Resume both clips or restart from the beginning.";
    }

    setPair(pair, prefix = "") {
      this.generation += 1;
      this.loading = false;
      this.pause();
      this.root.querySelector(".pair-title").textContent = prefix + pair.label;
      this.videos.forEach((video) => {
        const side = video.dataset.side;
        const clip = pair[side];
        video.preload = "none";
        video.src = clip.src;
        video.poster = clip.poster;
        video.dataset.duration = String(clip.duration);
        video.setAttribute("aria-label", `${side === "after" ? "After" : "Before"} acceleration: ${prefix}${pair.label}`);
        video.parentElement.querySelector(".pair-end").hidden = true;
        video.load();
      });
      this.playButton.disabled = false;
      this.status.textContent = "Start both clips together. The shorter clip holds its final frame.";
      this.updateClock(0);
    }
  }

  const real = new PairPlayer(document.querySelector("#real-comparison"));
  const simulation = new PairPlayer(document.querySelector("#simulation-comparison"));
  const sceneSelect = document.querySelector("#real-scene-select");
  const policySelect = document.querySelector("#simulation-policy-select");
  const taskSelect = document.querySelector("#simulation-task-select");

  fetch("assets/comparisons.json?v=video-pairs-20261211-2").then((response) => {
    if (!response.ok) throw new Error("Comparison catalog unavailable");
    return response.json();
  }).then((catalog) => {
    sceneSelect.replaceChildren(...catalog.real.pairs.map((pair) => new Option(pair.label, pair.id)));
    sceneSelect.disabled = false;
    sceneSelect.addEventListener("change", () => real.setPair(catalog.real.pairs.find((pair) => pair.id === sceneSelect.value)));
    policySelect.replaceChildren(...catalog.simulation.models.map((model) => new Option(model.label, model.id)));
    taskSelect.replaceChildren();
    const suites = new Map();
    catalog.simulation.tasks.forEach((task) => {
      if (!suites.has(task.suite)) {
        const group = document.createElement("optgroup");
        group.label = task.suite;
        suites.set(task.suite, group);
        taskSelect.append(group);
      }
      suites.get(task.suite).append(new Option(task.label, task.id));
    });
    const updateSimulation = () => {
      const model = catalog.simulation.models.find((item) => item.id === policySelect.value);
      simulation.setPair(model.pairs.find((pair) => pair.id === taskSelect.value), `${model.label} · `);
    };
    policySelect.disabled = false;
    taskSelect.disabled = false;
    policySelect.addEventListener("change", updateSimulation);
    taskSelect.addEventListener("change", updateSimulation);
    real.setPair(catalog.real.pairs[0]);
    updateSimulation();
  }).catch(() => {
    [real, simulation].forEach((player) => {
      player.status.textContent = "The default pair is available. Reload to browse the full comparison catalog.";
    });
  });
})();
