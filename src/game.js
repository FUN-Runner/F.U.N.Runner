(() => {
  const {
    PI,
    TAU,
    R,
    RS,
    clamp,
    lerp,
    angle,
    stats,
    SHIPS,
    UPGRADES,
    freshUp,
    makeTrack,
  } = TR;
  class Game {
    constructor() {
      this.mode = "menu";
      this.selection = 0;
      this.shipIndex = clamp(
        TR.safeRead("tr2-ship", 0) | 0,
        0,
        SHIPS.length - 1,
      );
      this.endless = false;
      this.index = 0;
      this.up = freshUp();
      this.score = 0;
      this.credits = 0;
      this.high = TR.safeRead("tr2-high", 0);
      this.best = TR.safeRead("tr2-best", 0);
      this.sound = TR.safeRead("tr2-sound", true);
      this.voice = TR.safeRead("tr2-voice", true);
      this.mouse = TR.safeRead("tr2-mouse", false);
      this.time = 0;
      this.events = [];
      this.fx = [];
      this.clock = 0;
      this.demo = 0;
      this.seed = 1989;
      this.held = { left: false, right: false, fire: false };
      this.loadTrack();
      this.mode = "menu";
    }
    emit(type, text) {
      this.events.push({ type, text });
    }
    say(text, type = "info") {
      this.message = text;
      this.messageT = 1.7;
      this.emit(type, text);
    }
    get ship() {
      return SHIPS[this.shipIndex];
    }
    get stat() {
      return stats(this.ship, this.up);
    }
    loadTrack() {
      this.track = makeTrack(this.index, this.endless, this.seed);
      this.objects = this.track.objects.map((o) => ({ ...o }));
      this.bullets = [];
      this.fx = [];
      this.install = null;
      this.serviceT = 0;
      this.p = {
        z: 0,
        x: 0,
        a: PI / 2,
        w: 0,
        vx: 0,
        h: 0,
        vh: 0,
        v: 220,
        armor: this.stat.armor,
        boost: 0,
        inv: 0,
        cool: 0,
        bank: 0,
        tube: false,
        sx: 0,
        sy: RS,
      };
      this.time = this.track.time;
      this.stars = 0;
      this.chain = 0;
      this.kills = 0;
      this.boosts = 0;
      this.shocks = 0;
      this.shockT = 0;
      this.flash = 0;
      this.shake = 0;
      this.message = "";
      this.messageT = 0;
      this.camRoll = 0;
      this.camX = 0;
      this.camLift = 0;
      this.count = 2.8;
      this.prevCount = 3;
      this.savedScore = this.score;
      this.savedCredits = this.credits;
      this.savedCharges = this.charges || 0;
    }
    newRun(endless) {
      this.endless = endless;
      this.index = 0;
      this.up = freshUp();
      this.score = 0;
      this.credits = 0;
      this.charges = 1;
      this.seed = 1989;
      this.loadTrack();
      this.mode = "map";
      this.selection = 0;
    }
    launch() {
      this.mode = "countdown";
      this.count = 2.8;
      this.prevCount = 3;
      this.emit("count", "READY");
    }
    restart() {
      this.score = this.savedScore;
      this.credits = this.savedCredits;
      this.charges = this.savedCharges;
      this.loadTrack();
      this.mode = "map";
    }
    next() {
      if (this.install) return;
      if (!this.endless && this.index === TR.courses.length - 1) {
        this.mode = "victory";
        this.selection = 0;
        return;
      }
      this.index++;
      this.loadTrack();
      this.mode = "map";
      this.selection = 0;
    }
    save() {
      if (this.score > this.high) {
        this.high = Math.floor(this.score);
        TR.safeWrite("tr2-high", this.high);
      }
      if (this.endless && this.index > this.best) {
        this.best = this.index;
        TR.safeWrite("tr2-best", this.best);
      }
    }
    cost(i) {
      const u = UPGRADES[i];
      return Math.round(u.cost * (1 + this.up[u.key] * 0.65));
    }
    buy(i) {
      const u = UPGRADES[i];
      if (
        this.install ||
        !u ||
        this.up[u.key] >= 3 ||
        this.credits < this.cost(i)
      ) {
        this.emit("deny");
        return false;
      }
      this.credits -= this.cost(i);
      this.up[u.key]++;
      this.install = { key: u.key, level: this.up[u.key], t: 0 };
      this.emit("install");
      return true;
    }
    action(i = this.selection) {
      if (this.mode === "menu") {
        if (i < 2) {
          this.newRun(i === 1);
        } else {
          this.mode = i === 2 ? "garage" : "options";
          this.selection = 0;
        }
      } else if (this.mode === "garage") {
        this.confirmShip();
      } else if (this.mode === "map") {
        this.launch();
      } else if (this.mode === "service") {
        if (this.serviceT < 1.15 || this.install) return;
        if (i === 5) this.next();
        else this.buy(i);
      } else if (this.mode === "options") {
        if (i < 3) this.toggle(["sound", "voice", "mouse"][i]);
        else this.back();
      } else if (this.mode === "paused") {
        if (i === 0) this.resume();
        else if (i === 1) this.restart();
        else this.back();
      } else if (this.mode === "over") {
        if (i === 0) this.restart();
        else this.back();
      } else if (this.mode === "victory") this.back();
    }
    cycle(d) {
      this.shipIndex = (this.shipIndex + d + SHIPS.length) % SHIPS.length;
      this.emit("select");
    }
    confirmShip() {
      TR.safeWrite("tr2-ship", this.shipIndex);
      this.back();
    }
    toggle(k) {
      this[k] = !this[k];
      TR.safeWrite("tr2-" + k, this[k]);
    }
    back() {
      this.mode = "menu";
      this.selection = 0;
    }
    resume() {
      this.mode = this.beforePause || "play";
      this.selection = 0;
    }
    pause() {
      if (this.mode === "paused") {
        this.resume();
        return;
      }
      if (["play", "countdown"].includes(this.mode)) {
        this.beforePause = this.mode;
        this.mode = "paused";
        this.selection = 0;
      }
    }
    move(d) {
      const n = {
        menu: 4,
        options: 4,
        service: 6,
        paused: 3,
        over: 2,
        victory: 1,
      }[this.mode];
      if (n) {
        this.selection = (this.selection + d + n) % n;
        this.emit("select");
      }
    }
    burst(z, x, y, col, n = 14) {
      for (let i = 0; i < n; i++) {
        let a = Math.random() * TAU,
          s = 35 + Math.random() * 160;
        this.fx.push({
          z,
          x,
          y,
          vx: Math.cos(a) * s,
          vy: Math.sin(a) * s,
          vz: (Math.random() - 0.5) * 250,
          t: 0.25 + Math.random() * 0.6,
          col,
        });
      }
      if (this.fx.length > 240) this.fx.splice(0, this.fx.length - 240);
    }
    damage(o, d, slow = 0.6) {
      const p = this.p;
      if (p.boost > 0) {
        if (o.kind !== "wall") this.destroy(o, true);
        return;
      }
      if (p.inv > 0) return;
      p.inv = 0.75;
      p.armor = Math.max(0, p.armor - d);
      p.v *= slow;
      this.chain = 0;
      this.flash = 0.35;
      this.shake = 5;
      this.burst(p.z, p.sx, p.sy, "#ffac52", 22);
      this.emit("hit");
      if (p.armor === 0) {
        p.armor = this.stat.armor * 0.35;
        p.v = 120;
        this.time = Math.max(0, this.time - 3);
        this.say("HULL BREACH  -3 SEC", "warning");
      }
    }
    destroy(o, force = false) {
      if (o.dead) return;
      if (o.kind === "armored" && !force) return;
      o.dead = true;
      this.score += o.kind === "drone" ? 250 : 100;
      if (o.kind === "drone") this.kills++;
      this.burst(o.z, o.x || 0, o.y || 0, "#ff9d39", 18);
      this.emit("explode");
    }
    shock() {
      if (this.mode !== "play" || this.charges <= 0 || this.shockT > 0.1)
        return false;
      this.charges--;
      this.shocks++;
      this.shockT = 1.05;
      this.emit("shock", "SHOCKWAVE");
      return true;
    }
    fire() {
      const p = this.p;
      if (p.cool > 0) return;
      p.cool = this.stat.fire;
      for (const offset of [-7, 7]) {
        let tx = p.tube ? Math.sin(p.a) : 1,
          ty = p.tube ? -Math.cos(p.a) : 0;
        this.bullets.push({
          z: p.z + 20,
          x: p.sx + tx * offset,
          y: p.sy + ty * offset,
          v: p.v + 2700,
          t: 0.75,
        });
      }
      this.emit("laser");
    }
    finish() {
      this.mode = "service";
      this.serviceT = 0;
      this.install = null;
      this.p.boost = 0;
      this.p.inv = 0;
      this.p.v = 0;
      this.serviceStart = { x: this.p.sx, y: this.p.sy, roll: this.camRoll };
      this.messageT = 0;
      let bonus =
        Math.floor(this.time) * 35 + this.stars * 15 + this.kills * 35 + 400;
      let earned = 0;
      if (this.stars >= this.track.target) {
        earned = 1;
        this.charges = Math.min(5, this.charges + 1);
        bonus += 300;
      }
      this.reward = {
        bonus,
        earned,
        medal:
          this.stars >= this.track.target && this.time >= 5
            ? "GOLD"
            : this.stars >= this.track.target * 0.65
              ? "SILVER"
              : "BRONZE",
      };
      this.score += bonus;
      this.credits += bonus;
      this.save();
      this.emit("finish", "COURSE COMPLETE");
      this.selection = 0;
    }
    fail() {
      this.mode = "over";
      this.selection = 0;
      this.save();
      this.emit("fail", "TIME EXPIRED");
    }
    update(dt, control = 0, fire = false) {
      this.clock += dt;
      if (this.mode === "service") {
        this.serviceT += dt;
        const approach = TR.smooth(this.serviceT / 0.95);
        this.p.z = this.track.len + 210 * approach;
        this.p.sx = lerp(this.serviceStart.x, 0, approach);
        this.p.sy = lerp(this.serviceStart.y, RS, approach);
        this.p.bank *= Math.exp(-dt * 8);
        if (this.install) {
          let a = this.install;
          a.t += dt;
          if (a.t >= 1.85) {
            this.install = null;
            this.emit("pickup");
          } else if (a.t >= 1.1 && !a.bolted) {
            a.bolted = true;
            this.emit("bolt");
          }
        }
        return;
      }
      if (this.mode === "countdown") {
        this.count -= dt;
        const n = Math.ceil(this.count);
        if (n > 0 && n !== this.prevCount) {
          this.prevCount = n;
          this.emit("count");
        }
        if (this.count <= 0) {
          this.mode = "play";
          this.say("GO!", "go");
        }
        return;
      }
      if (this.mode !== "play") return;
      const p = this.p,
        s = this.stat,
        t = this.track;
      const seg = t.segAt(p.z);
      let want = seg.type === "tube";
      if (want && !p.tube) {
        p.a = Math.atan2(Math.max(6, p.sy), p.x);
        p.w = (-p.vx / RS) * 0.55;
        p.tube = true;
        p.h = 0;
        p.vh = 0;
      }
      if (!want && p.tube) {
        p.x = clamp(
          RS * Math.cos(p.a),
          -t.roadProfile(p.z).w + 10,
          t.roadProfile(p.z).w - 10,
        );
        p.vx = -RS * Math.sin(p.a) * p.w;
        p.h = Math.max(
          0,
          t.roadSurface(p.z, p.x) - (R - RS) - RS * Math.sin(p.a),
        );
        p.vh = -RS * Math.cos(p.a) * p.w;
        p.tube = false;
      }
      const path = t.path(p.z),
        speedRatio = p.v / s.speed;
      let penalty = 0;
      if (p.tube) {
        const bend = clamp(path.bend * 3200, -1, 1);
        const ideal = bend * 1.12;
        const lane = angle(PI / 2, p.a);
        penalty =
          Math.abs(bend) * Math.max(0, Math.abs(lane - ideal) - 0.3) * 0.14;
        let a =
          -control * 11 * s.handling -
          7.5 * Math.sin(p.a - PI / 2) -
          p.w * (control === 0 ? 3.5 : 2.1);
        a += bend * 1.2 * speedRatio;
        p.w = clamp(p.w + a * dt, -3.8, 3.8);
        p.a = clamp(p.a + p.w * dt, PI / 2 - 1.62, PI / 2 + 1.62);
        if (Math.abs(p.a - PI / 2) > 1.61) p.w *= 0.55;
        p.sx = RS * Math.cos(p.a);
        p.sy = RS * Math.sin(p.a);
        p.bank = lerp(p.bank, -p.w * 0.075, dt * 10);
      } else {
        p.vx += control * (p.h > 1 ? 850 : 1550) * s.handling * dt;
        p.vx *= Math.exp(-(control === 0 ? 8 : 4.5) * dt);
        p.vx = clamp(p.vx, -290 * s.handling, 290 * s.handling);
        p.x += p.vx * dt;
        const limit = t.roadProfile(p.z).w - 10;
        if (Math.abs(p.x) > limit) {
          p.x = clamp(p.x, -limit, limit);
          if (Math.abs(p.vx) > 90 && p.inv <= 0)
            this.damage({ kind: "wall" }, 8, 0.83);
          p.vx *= 0.1;
        }
        let ramp = this.objects.find(
          (o) =>
            o.kind === "ramp" &&
            p.z >= o.z &&
            p.z <= o.z + o.len &&
            Math.abs(p.x - o.x) < o.width + 8 &&
            p.h < o.height + 5,
        );
        if (ramp) {
          if (!ramp.used) {
            ramp.used = true;
            this.emit("jump");
          }
          p.h = ((p.z - ramp.z) / ramp.len) * ramp.height;
          p.vh = clamp(p.v * 0.22 + 150, 270, 440);
        } else if (p.h > 0 || p.vh > 0) {
          p.vh -= 580 * dt;
          p.h += p.vh * dt;
          if (p.h <= 0) {
            if (p.vh < -220) this.emit("land");
            p.h = 0;
            p.vh = 0;
          }
        }
        p.sx = p.x;
        p.sy = t.roadSurface(p.z, p.x) - (R - RS) - p.h;
        p.bank = lerp(p.bank, p.vx * 0.001, dt * 9);
      }
      const boosted = p.boost > 0;
      p.boost = Math.max(0, p.boost - dt);
      p.inv = Math.max(0, p.inv - dt);
      p.cool -= dt;
      const target = s.speed * (boosted ? 1.65 : 1 - penalty);
      p.v += clamp(target - p.v, -850 * dt, (boosted ? 2200 : s.accel) * dt);
      const old = p.z;
      p.z += p.v * dt;
      this.time -= dt;
      this.score += p.v * dt * 0.025;
      this.camRoll = lerp(
        this.camRoll,
        p.tube ? -(p.a - PI / 2) : p.bank * 0.45,
        1 - Math.exp(-dt * 7),
      );
      this.camX = lerp(
        this.camX,
        p.tube ? 0 : p.x * 0.82,
        1 - Math.exp(-dt * 9),
      );
      this.camLift = lerp(
        this.camLift,
        p.tube ? 0 : p.h * 0.5,
        1 - Math.exp(-dt * 6),
      );
      if (fire) this.fire();
      const shockStart = this.shockT;
      this.shockT = Math.max(0, this.shockT - dt);
      if (shockStart > 0) {
        const front = p.z + (1.05 - this.shockT) * 3000;
        for (const o of this.objects)
          if (
            !o.dead &&
            o.z >= old - 30 &&
            o.z < front &&
            ["drone", "block", "armored"].includes(o.kind)
          )
            this.destroy(o, true);
      }
      for (const o of this.objects) {
        if (o.dead) continue;
        if (o.kind === "drone" && o.z - p.z < 2200 && o.z > p.z - 200) {
          o.x +=
            (o.env === "flat" ? Math.cos(this.clock * 2 + o.phase) * 13 : 0) *
            dt;
          o.y +=
            (o.env === "flat" ? Math.sin(this.clock * 2.3 + o.phase) * 8 : 0) *
            dt;
        }
        if (o.z > p.z + 10 || o.z + (o.len || 0) < old - 10) {
          if (o.kind === "star" && o.z < old - 35 && !o.missed) {
            o.missed = true;
            this.chain = 0;
          }
          continue;
        }
        const dist = Math.hypot(p.sx - o.x, p.sy - o.y),
          same = p.tube === (o.env === "tube");
        switch (o.kind) {
          case "star":
            if (dist < 32) {
              o.dead = true;
              this.stars++;
              this.chain++;
              this.score += 50 * (1 + Math.min(3, Math.floor(this.chain / 8)));
              this.emit("star");
            }
            break;
          case "boost":
            if (!o.used && same && dist < 44) {
              o.used = true;
              p.boost = 2.1 * s.boost;
              this.boosts++;
              this.score += 100;
              this.say("HYPERSPEED", "boost");
            }
            break;
          case "shock":
            if (dist < 35) {
              o.dead = true;
              this.charges = Math.min(5, this.charges + 1);
              this.say("SHOCKWAVE +1", "pickup");
            }
            break;
          case "checkpoint":
            if (!o.used) {
              o.used = true;
              this.time += o.seconds;
              this.say("CHECKPOINT  +" + o.seconds + " SEC", "checkpoint");
            }
            break;
          case "gate":
            if (!o.used) {
              o.used = true;
              const lane = p.tube
                ? angle(PI / 2, p.a) / 1.48
                : p.x / Math.max(1, t.roadProfile(p.z).w - 16);
              if (same && Math.abs(lane - o.lane) > o.gap && p.h < 62) {
                if (p.boost <= 0) this.damage(o, 25, 0.58);
              } else this.score += 100;
            }
            break;
          case "drone":
          case "block":
          case "armored":
            if (
              !o.used &&
              same &&
              dist < (o.kind === "drone" ? 29 : 39) &&
              p.h < 45
            ) {
              o.used = true;
              if (p.boost > 0) this.destroy(o, true);
              else {
                this.damage(o, o.kind === "armored" ? 34 : 24, 0.6);
                if (o.kind !== "armored") o.dead = true;
              }
            }
            break;
        }
      }
      for (const b of this.bullets) {
        const old = b.z;
        b.z += b.v * dt;
        b.t -= dt;
        if (b.t <= 0) continue;
        for (const o of this.objects) {
          if (
            o.dead ||
            !["drone", "block", "armored"].includes(o.kind) ||
            o.z < old - 10 ||
            o.z > b.z + 10
          )
            continue;
          if (
            Math.hypot(b.x - o.x, b.y - o.y) < (o.kind === "drone" ? 22 : 32)
          ) {
            b.t = 0;
            if (o.kind !== "armored") {
              o.hp -= s.damage;
              if (o.hp <= 0) this.destroy(o);
              else this.emit("hitlight");
            } else {
              this.burst(o.z, o.x, o.y, "#e7e8c9", 5);
              this.emit("hitlight");
            }
            break;
          }
        }
      }
      this.bullets = this.bullets.filter((b) => b.t > 0);
      for (const f of this.fx) {
        f.t -= dt;
        f.z += f.vz * dt;
        f.x += f.vx * dt;
        f.y += f.vy * dt;
      }
      this.fx = this.fx.filter((f) => f.t > 0);
      this.messageT = Math.max(0, this.messageT - dt);
      this.flash = Math.max(0, this.flash - dt * 1.8);
      this.shake *= Math.exp(-dt * 8);
      if (this.time <= 0) {
        this.time = 0;
        this.fail();
      } else if (p.z >= t.len) {
        p.z = t.len;
        this.finish();
      }
    }
  }
  Object.assign(TR, { Game });
})();
