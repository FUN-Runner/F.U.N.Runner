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
  // Every gameplay tuning number lives here so it can be changed in one place.
  // Units: track units (u), seconds (s), radians (rad). Angles in the tunnel are
  // measured from the floor.
  const TUNING = {
    startSpeed: 220, // u/s at launch
    tunnel: {
      steerForce: 11, // rad/s^2 at full steer, times ship handling
      floorPull: 7.5, // rad/s^2 pulling the craft back to the floor
      dampCoast: 3.5, // angular damping with no steering input
      dampSteer: 2.1, // angular damping while steering
      bendForce: 1.2, // rad/s^2 from a full-strength bend at cruise
      bendScale: 3200, // turns path curvature into a -1..1 bend strength
      maxSpin: 3.8, // rad/s cap on angular speed
      angleClamp: 1.62, // rad from the floor the craft may climb
      clampEdge: 1.61, // rad; past this the spin is cut by clampBounce
      clampBounce: 0.55,
      entrySpin: 0.55, // share of sideways road speed kept on entering a tube
      entryMinY: 6,
      bank: 0.075, // visual bank per rad/s of spin
      bankRate: 10,
      laneAngle: 1.48, // rad from the floor for lane +/-1 (objects and gates)
    },
    insideLine: {
      // speed penalty for being away from the ideal line in a bend
      ideal: 1.12,
      deadband: 0.3,
      factor: 0.14,
    },
    flat: {
      steerAccel: 1550, // u/s^2 at full steer on the road, times handling
      airSteerAccel: 850, // same while airborne
      airborneAbove: 1, // u of height that counts as airborne for steering
      dampCoast: 8,
      dampSteer: 4.5,
      maxSideSpeed: 290, // u/s, times handling
      wallMargin: 10, // u kept between the craft and the road edge
      wallHitSpeed: 90, // sideways u/s above which a wall scrape does damage
      wallRebound: 0.1,
      bank: 0.001, // visual bank per u/s of sideways speed
      bankRate: 9,
    },
    ramp: {
      catchMargin: 8, // u added to the ramp half-width when catching the craft
      catchHeight: 5, // u above the ramp top that still counts as on it
      launchFactor: 0.22, // launch speed = v * launchFactor + launchBase ...
      launchBase: 150,
      launchMin: 270, // ... clamped to launchMin..launchMax (u/s upward)
      launchMax: 440,
      gravity: 580, // u/s^2
      hardLanding: -220, // vertical u/s below which the landing sound plays
    },
    speed: {
      brake: 850, // u/s^2 the craft can lose when above its target speed
    },
    boost: {
      duration: 2.1, // s, times the ship boost factor
      multiplier: 1.65, // times top speed
      accel: 2200, // u/s^2 while boosted
      score: 100,
    },
    damage: {
      invulnerable: 0.75, // s of immunity after a hit
      defaultSlow: 0.6, // speed kept after a hit
      wall: 8,
      wallSlow: 0.83,
      gate: 25,
      gateSlow: 0.58,
      obstacle: 24, // drones and plain blocks
      armored: 34,
      obstacleSlow: 0.6,
      breachRefill: 0.35, // share of hull restored after it reaches zero
      breachSpeed: 120, // u/s after a hull breach
      breachTime: 3, // s taken off the clock by a hull breach
    },
    radius: {
      // collision distances between the craft and an object, in u
      star: 32,
      boost: 44,
      shock: 35,
      drone: 29,
      block: 39, // plain and armored blocks
      bulletDrone: 22, // laser bolt against a drone
      bulletBlock: 32,
      gateClearHeight: 62, // a craft higher than this clears a gate
      obstacleClearHeight: 45,
      starMissed: 35, // u behind the craft before a star counts as missed
    },
    laser: {
      speed: 2700, // u/s added to the craft's speed
      life: 0.75, // s
      offset: 7, // u either side of the centre line
      muzzle: 20, // u ahead of the craft
    },
    shock: {
      duration: 1.05, // s
      speed: 3000, // u/s the wave front travels ahead of the craft
      maxCharges: 5,
    },
    camera: {
      rollRate: 7, // 1/s follow rates
      flatRoll: 0.45, // share of the craft's bank the camera rolls on flats
      sideRate: 9,
      sideFollow: 0.82, // share of the craft's sideways position followed
      liftRate: 6,
      liftFollow: 0.5, // share of jump height followed
    },
    track: {
      portalBlend: 650, // u over which a road blends into a tunnel mouth
      starSpacing: 132, // u between stars in a row
      droneSpacing: 210,
      ramp: { len: 155, width: 38, height: 34 },
      boostPad: { len: 180, width: 35 },
      gateGap: 0.46, // half-width of a gate opening, in lane units
      block: { len: 75, width: 23 },
    },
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
    TUNING,
    freshUp,
    stats,
    safeRead,
    safeWrite,
  };
})();
