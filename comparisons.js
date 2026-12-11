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
            this.setStatus();
          }
        });
        video.addEventListener("error", () => {
          if (!video.getAttribute("src")) return;
          this.pause();
          this.setStatus("Video unavailable. Please try again.");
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
        action.catch(() => { this.setStatus("Full screen is unavailable."); });
      });
      new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting && !root.matches(":fullscreen")) this.pause();
      }, {threshold: 0.02}).observe(root);
      this.updateClock();
    }

    setStatus(message = "") {
      this.status.textContent = message;
      this.status.hidden = !message;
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
      this.setStatus("Loading videos…");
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
        this.setStatus();
      } catch {
        if (generation !== this.generation) return;
        this.pause();
        this.setStatus("Playback unavailable. Please try again.");
      } finally {
        if (generation === this.generation) {
          this.loading = false;
          this.playButton.disabled = false;
        }
      }
    }

    pause() {
      if (this.loading) {
        this.generation += 1;
        this.loading = false;
        this.playButton.disabled = false;
      }
      this.videos.forEach((video) => video.pause());
      this.playButton.textContent = this.videos.every((video) => video.ended) ? "Replay both" : "Play both";
      this.playButton.setAttribute("aria-pressed", "false");
      this.setStatus();
    }

  }

  const players = [...document.querySelectorAll(".comparison-player")].map((root) => new PairPlayer(root));
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) players.forEach((player) => player.pause());
  });
})();
