/* F.U.N. Runner: original dependency-free arcade homage. */
"use strict";
const TR = (() => {
  const W = 640,
    H = 400,
    PI = Math.PI,
    TAU = PI * 2,
    R = 100,
    RS = 84,
    STEP = 1 / 120;
  const clamp = (x, a, b) => Math.min(b, Math.max(a, x)),
    lerp = (a, b, t) => a + (b - a) * t,
    mod = (x, n) => ((x % n) + n) % n;
  const angle = (a, b) => mod(a - b + PI, TAU) - PI;
  const rng = (seed) => () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  const SHIPS = [
    {
      name: "VECTOR",
      role: "BALANCED STREET TRANSPORT",
      color: "#df3830",
      trim: "#e4cbb0",
      speed: 1200,
      accel: 700,
      handling: 1.0,
      armor: 115,
      fire: 0.2,
      boost: 1.0,
      shape: 0,
    },
    {
      name: "VIPER",
      role: "LIGHT AERODYNAMIC RACER",
      color: "#e9bd28",
      trim: "#5f9daa",
      speed: 1460,
      accel: 970,
      handling: 1.52,
      armor: 55,
      fire: 0.43,
      boost: 1.16,
      shape: 1,
    },
    {
      name: "BULWARK",
      role: "ARMORED WEAPONS TRANSPORT",
      color: "#6aab76",
      trim: "#e7ac55",
      speed: 1040,
      accel: 430,
      handling: 0.65,
      armor: 205,
      fire: 0.105,
      boost: 0.83,
      shape: 2,
    },
  ];
  const UPGRADES = [
    {
      key: "engine",
      name: "ENGINE",
      desc: "TOP SPEED +6% / ACCEL +8%",
      cost: 300,
    },
    {
      key: "steering",
      name: "CONTROL",
      desc: "STEERING RESPONSE +12%",
      cost: 250,
    },
    { key: "armor", name: "ARMOR", desc: "HULL CAPACITY +25", cost: 250 },
    { key: "laser", name: "LASER", desc: "FIRE RATE + / DAMAGE +", cost: 350 },
    {
      key: "boost",
      name: "BOOST",
      desc: "HYPERSPEED DURATION +20%",
      cost: 300,
    },
  ];
  const THEMES = [
    {
      name: "DESERT",
      sky: "#477da9",
      horizon: "#c5a77e",
      land: "#a47850",
      mount: "#775b69",
      road: ["#c0aa8c", "#b49d80"],
      wall: ["#ac4930", "#95623c"],
      stripe: "#d6b58a",
      rim: "#bdb1a0",
    },
    {
      name: "VIOLET",
      sky: "#35264b",
      horizon: "#c17e91",
      land: "#73526d",
      mount: "#4f395f",
      road: ["#777d98", "#686982"],
      wall: ["#704586", "#503564"],
      stripe: "#c385d0",
      rim: "#f1b5de",
    },
    {
      name: "INDUSTRIAL",
      sky: "#526b80",
      horizon: "#b3c6bc",
      land: "#687b70",
      mount: "#50616b",
      road: ["#8b9696", "#76858a"],
      wall: ["#427f75", "#315b58"],
      stripe: "#79c7a0",
      rim: "#c8e9b4",
    },
    {
      name: "NIGHT",
      sky: "#10182f",
      horizon: "#525a88",
      land: "#303d58",
      mount: "#242f50",
      road: ["#626b91", "#535c7e"],
      wall: ["#344479", "#263357"],
      stripe: "#a15eae",
      rim: "#d3a5d9",
    },
    {
      name: "CANYON",
      sky: "#a66b66",
      horizon: "#e6b27e",
      land: "#aa6949",
      mount: "#845356",
      road: ["#b5a192", "#96857e"],
      wall: ["#8a4e40", "#653a39"],
      stripe: "#e4a35b",
      rim: "#ffdb8b",
    },
    {
      name: "FINAL",
      sky: "#243a4e",
      horizon: "#8fa6ae",
      land: "#425e61",
      mount: "#3c5367",
      road: ["#87989c", "#6c828c"],
      wall: ["#514a7b", "#383655"],
      stripe: "#73bcbf",
      rim: "#c4f3e9",
    },
  ];
  const freshUp = () => ({
    engine: 0,
    steering: 0,
    armor: 0,
    laser: 0,
    boost: 0,
  });
  const stats = (ship, u) => ({
    speed: ship.speed * (1 + u.engine * 0.06),
    accel: ship.accel * (1 + u.engine * 0.08),
    handling: ship.handling * (1 + u.steering * 0.12),
    armor: ship.armor + 25 * u.armor,
    fire: ship.fire / (1 + u.laser * 0.21),
    damage: 1 + Math.floor(u.laser / 2),
    boost: ship.boost * (1 + u.boost * 0.2),
  });
  const safeRead = (key, def) => {
    try {
      return JSON.parse(localStorage.getItem(key)) ?? def;
    } catch {
      return def;
    }
  };
  const safeWrite = (key, val) => {
    try {
      localStorage.setItem(key, JSON.stringify(val));
    } catch {}
  };
  return {
    W,
    H,
    PI,
    TAU,
    R,
    RS,
    STEP,
    clamp,
    lerp,
    mod,
    angle,
    rng,
    SHIPS,
    UPGRADES,
    THEMES,
    freshUp,
    stats,
    safeRead,
    safeWrite,
  };
})();
