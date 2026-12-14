(() => {
  class Audio {
    constructor() {
      this.ctx = null;
      this.enabled = true;
      this.voice = true;
      this.lastStar = 0;
      this.musicTick = -1;
      this.musicStep = 0;
    }
    init() {
      if (this.ctx) {
        this.ctx.resume().catch(() => {});
        return;
      }
      try {
        this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        this.master = this.ctx.createGain();
        this.master.gain.value = 0.2;
        this.master.connect(this.ctx.destination);
        this.engine = this.ctx.createOscillator();
        this.engine.type = "sawtooth";
        this.eg = this.ctx.createGain();
        this.eg.gain.value = 0;
        const lp = this.ctx.createBiquadFilter();
        lp.type = "lowpass";
        lp.frequency.value = 260;
        this.engine.connect(lp);
        lp.connect(this.eg);
        this.eg.connect(this.master);
        this.engine.start();
      } catch {}
    }
    tone(a, b, d = 0.13, vol = 0.15, type = "square", delay = 0) {
      if (!this.ctx || !this.enabled) return;
      const c = this.ctx,
        t = c.currentTime + delay,
        o = c.createOscillator(),
        g = c.createGain();
      o.type = type;
      o.frequency.setValueAtTime(a, t);
      o.frequency.exponentialRampToValueAtTime(Math.max(20, b), t + d);
      g.gain.setValueAtTime(vol, t);
      g.gain.exponentialRampToValueAtTime(0.001, t + d);
      o.connect(g);
      g.connect(this.master);
      o.start(t);
      o.stop(t + d + 0.01);
    }
    speak(text) {
      if (!this.enabled || !this.voice || !text || !window.speechSynthesis)
        return;
      try {
        const u = new SpeechSynthesisUtterance(
          text.replace(/\+\d+ SEC/, "").replace(/!/g, ""),
        );
        u.rate = 1.13;
        u.pitch = 0.65;
        u.volume = 0.58;
        speechSynthesis.cancel();
        speechSynthesis.speak(u);
      } catch {}
    }
    event(e, g) {
      switch (e.type) {
        case "laser":
          this.tone(850, 210, 0.07, 0.055);
          break;
        case "star":
          this.tone(
            600 + Math.min(g.chain, 24) * 32,
            1050 + g.chain * 25,
            0.09,
            0.11,
            "triangle",
          );
          break;
        case "boost":
          this.tone(120, 850, 0.45, 0.19, "sawtooth");
          this.speak("Hyperspeed");
          break;
        case "shock":
          this.tone(110, 40, 0.55, 0.24, "sawtooth");
          this.tone(1800, 80, 0.4, 0.1, "triangle");
          this.speak("Shockwave");
          break;
        case "hit":
        case "explode":
          this.tone(150, 40, 0.24, 0.18, "sawtooth");
          break;
        case "hitlight":
          this.tone(340, 160, 0.05, 0.07);
          break;
        case "count":
          this.tone(420, 420, 0.15);
          break;
        case "go":
          this.tone(820, 820, 0.25);
          this.speak("Go");
          break;
        case "jump":
          this.tone(180, 580, 0.2, 0.12, "triangle");
          break;
        case "land":
          this.tone(110, 50, 0.1, 0.1, "triangle");
          break;
        case "finish":
          for (let i = 0; i < 4; i++)
            this.tone(
              440 * 1.26 ** i,
              440 * 1.26 ** i,
              0.2,
              0.12,
              "triangle",
              i * 0.12,
            );
          this.speak("Course complete");
          break;
        case "fail":
          this.tone(350, 45, 0.8, 0.15, "sawtooth");
          this.speak("Time expired");
          break;
        case "checkpoint":
        case "pickup":
          this.tone(530, 1060, 0.14, 0.13, "triangle");
          this.speak(e.text);
          break;
        case "warning":
          this.speak(e.text);
          break;
        case "install":
          this.tone(130, 240, 0.38, 0.1, "sawtooth");
          break;
        case "bolt":
          for (let i = 0; i < 4; i++)
            this.tone(260, 100, 0.07, 0.13, "square", i * 0.075);
          break;
        case "tick": // a tally line counting up
          this.tone(1250, 1250, 0.022, 0.045, "square");
          break;
        case "chime": // the star target bonus
          this.tone(880, 880, 0.14, 0.11, "triangle");
          this.tone(1320, 1320, 0.22, 0.11, "triangle", 0.11);
          break;
        case "total": // the total landing in the balance
          this.tone(196, 98, 0.4, 0.2, "sawtooth");
          this.tone(392, 392, 0.3, 0.09, "triangle");
          break;
        case "deny":
          this.tone(160, 120, 0.1);
          break;
        default:
          this.tone(500, 650, 0.065, 0.06, "triangle");
      }
    }
    update(g) {
      this.enabled = g.sound;
      this.voice = g.voice;
      if (this.master) {
        this.master.gain.setTargetAtTime(
          g.sound ? 0.2 : 0,
          this.ctx.currentTime,
          0.05,
        );
        this.eg.gain.setTargetAtTime(
          g.mode === "play" ? 0.1 : 0,
          this.ctx.currentTime,
          0.08,
        );
        this.engine.frequency.setTargetAtTime(
          35 + g.p.v * 0.075,
          this.ctx.currentTime,
          0.04,
        );
      }
      if (this.ctx && g.sound && g.mode === "play") {
        const tick = Math.floor(g.clock * 8);
        if (tick !== this.musicTick) {
          this.musicTick = tick;
          const step = this.musicStep++ % 32,
            notes = [
              55, 55, 65.41, 55, 82.41, 55, 73.42, 65.41, 49, 49, 58.27, 49,
              73.42, 49, 65.41, 58.27,
            ];
          const f = notes[Math.floor(step / 2)];
          if (step % 2 === 0) this.tone(f, f, 0.11, 0.045, "triangle");
          if (step % 4 === 0) this.tone(95, 38, 0.09, 0.055, "sine");
          if (step % 4 === 2) this.tone(f * 4, f * 4, 0.06, 0.018, "square");
        }
      } else this.musicTick = -1;
      for (const e of g.events) this.event(e, g);
      g.events.length = 0;
    }
  }
  TR.Audio = Audio;
})();
