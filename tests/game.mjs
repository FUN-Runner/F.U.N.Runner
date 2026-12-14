import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { noInputBot, lineBot, runBot, botTable } from "./bots.mjs";
const context = vm.createContext({ console });
for (const n of ["core", "tracks", "game", "vehicle", "render"])
  vm.runInContext(fs.readFileSync(`src/${n}.js`, "utf8"), context);
const TR = vm.runInContext("TR", context);
let count = 0;
const check = (v, msg) => {
  assert.ok(v, msg);
  count++;
};
for (let i = 0; i < 6; i++) {
  const t = TR.makeTrack(i);
  check(t.starTotal >= t.target, "reachable target");
  check(t.segs.at(-1).type === "flat", "flat service approach");
  check(
    t.objects.every((o) => o.z <= t.len || o.kind === "servicepad"),
    "objects in bounds",
  );
  for (const s of t.segs.slice(1)) {
    let a = t.path(s.z0 - 0.001),
      b = t.path(s.z0 + 0.001);
    check(Math.hypot(a.x - b.x, a.y - b.y) < 0.01, "continuous track");
  }
}
for (let i = 0; i < 12; i++) {
  let a = TR.makeTrack(i, true, 123),
    b = TR.makeTrack(i, true, 123);
  check(
    JSON.stringify(a.objects) === JSON.stringify(b.objects),
    "endless deterministic",
  );
  check(a.starTotal >= a.target, "endless goal");
}
for (let ship = 0; ship < 3; ship++) {
  const g = new TR.Game();
  g.shipIndex = ship;
  g.newRun(false);
  g.launch();
  for (let i = 0; i < 350; i++) g.update(TR.STEP);
  check(g.mode === "play", "countdown");
  let p = g.p;
  for (let i = 0; i < Math.ceil(90 / TR.STEP) && g.mode === "play"; i++) {
    g.update(TR.STEP, 0, true);
  }
  check(g.mode === "service", "training can be finished on autopilot " + ship);
  const s = g.stat.speed;
  g.credits = 10000;
  g.update(2);
  check(g.buy(0), "purchase engine");
  check(g.stat.speed > s, "upgrade stat");
  check(!g.buy(1), "installation lock");
  g.update(2);
  check(!g.install, "installation completion");
  for (let i = 1; i < 5; i++) {
    check(g.buy(i), "purchase " + i);
    g.update(2);
  }
  const mesh = TR.mesh(g.ship, g.up, null, 0, false);
  check(
    mesh.length > TR.mesh(g.ship, TR.freshUp(), null, 0, false).length,
    "visible parts",
  );
  g.next();
  check(
    g.mode === "map" && g.index === 1 && g.up.engine === 1,
    "persist upgrades",
  );
  g.launch();
  for (let i = 0; i < 350; i++) g.update(TR.STEP);
  g.time = 0.001;
  g.update(TR.STEP);
  check(g.mode === "over", "timeout");
  g.restart();
  check(g.mode === "map" && g.up.engine === 1, "retry retains upgrades");
}
// Road/tunnel joins share the exact low-poly floor and rail vertices.
for (let i = 0; i < 6; i++) {
  const t = TR.makeTrack(i);
  for (let j = 1; j < t.segs.length; j++) {
    const a = t.segs[j - 1],
      b = t.segs[j],
      z = b.z0;
    if (a.type === b.type) {
      if (a.type === "flat") {
        const l = t.roadCross(z, a),
          r = t.roadCross(z, b);
        check(
          l.pts.every(
            (p, k) => Math.hypot(p[0] - r.pts[k][0], p[1] - r.pts[k][1]) < 1e-7,
          ),
          "flat seam",
        );
      }
      continue;
    }
    const road = a.type === "flat" ? a : b,
      q = t.roadCross(z, road);
    check(
      [...q.pts, q.rail(-1), q.rail(1)].every(
        ([x, y]) => Math.abs(Math.hypot(x, y) - TR.R) < 1e-7,
      ),
      "portal exact ring vertices",
    );
  }
}
// Measure unobstructed runs (without boost) for each base vehicle.
for (let i = 0; i < 6; i++) {
  for (let j = 0; j < 3; j++) {
    const g = new TR.Game();
    g.shipIndex = j;
    g.newRun(false);
    g.index = i;
    g.loadTrack();
    g.mode = "play";
    g.objects = g.objects.filter((o) => o.kind === "checkpoint");
    let n = 0;
    while (g.mode === "play" && n < 120 * 95) {
      g.update(TR.STEP);
      n++;
    }
    check(
      g.mode === "service" && n * TR.STEP >= 30 && n * TR.STEP <= 90,
      "base duration in range " + i + "/" + j,
    );
  }
}
// Aggressive idealized Viper run, collecting every boost, with progressively upgraded engine.
for (let i = 0; i < 6; i++) {
  const g = new TR.Game();
  g.shipIndex = 1;
  g.newRun(false);
  g.index = i;
  g.up.engine = Math.min(i, 3);
  g.up.boost = Math.min(i, 3);
  g.loadTrack();
  g.mode = "play";
  const pads = g.objects.filter((o) => o.kind === "boost");
  g.objects = g.objects.filter((o) => o.kind === "checkpoint");
  let n = 0,
    k = 0;
  while (g.mode === "play" && n < 120 * 95) {
    if (pads[k] && g.p.z >= pads[k].z) {
      g.p.boost = TR.TUNING.boost.duration * g.stat.boost;
      k++;
    }
    g.update(TR.STEP);
    n++;
  }
  check(
    g.mode === "service" && n * TR.STEP >= 30 && n * TR.STEP <= 90,
    "boosted duration in range " + i,
  );
}
// The standalone page must be exactly what build.mjs makes from the source.
{
  const template = fs.readFileSync("index.template.html", "utf8");
  const scripts = [
    "core",
    "tracks",
    "game",
    "audio",
    "vehicle",
    "render",
    "main",
  ]
    .map((n) => fs.readFileSync(`src/${n}.js`, "utf8"))
    .join("\n");
  check(
    fs.readFileSync("index.html", "utf8") ===
      template.replace("<!-- SCRIPTS -->", `<script>\n${scripts}\n</script>`),
    "index.html matches the source (run node build.mjs)",
  );
}
// Effects draw from a seeded stream, so two runs are identical in every detail.
{
  const play = () => {
    const g = new TR.Game();
    g.newRun(false);
    g.mode = "play";
    for (let i = 0; i < 120 * 12; i++)
      g.update(TR.STEP, Math.sin(i / 40), true);
    return JSON.stringify([g.p, g.fx, g.score]);
  };
  check(play() === play(), "deterministic simulation including effects");
}
// ---- Phase 1: tunnel model and camera ----
const DEG = Math.PI / 180;
const around = (g) => TR.angle(g.p.a, Math.PI / 2); // rad from the floor, + = left wall
// A game in play on a course with nothing to hit.
const clearCourse = (course, ship = 0) => {
  const g = new TR.Game();
  g.shipIndex = ship;
  g.newRun(false);
  g.index = course;
  g.loadTrack();
  g.mode = "play";
  g.objects = [];
  return g;
};
// The same, held on a straight piece of tunnel at cruise speed: the path's
// bend is zeroed and the craft is put back at the same spot every step.
const straightTube = (ship = 0, up = {}) => {
  const g = clearCourse(0, ship);
  Object.assign(g.up, up);
  const tube = g.track.segs.find((s) => s.type === "tube");
  const z = (tube.z0 + tube.z1) / 2;
  const path = g.track.path;
  g.track.path = (at) => ({ ...path(at), bend: 0 });
  Object.assign(g.p, { z, tube: true, a: Math.PI / 2, w: 0, v: g.stat.speed });
  g.hold = (control, boosted = false) => {
    g.p.z = z;
    g.time = 99;
    if (boosted) g.p.boost = 1;
    g.update(TR.STEP, control);
  };
  return g;
};
let highStars = 0;
for (let i = 0; i < TR.courses.length; i++) {
  // Hands-off, the tightest bend of each course carries the craft at least
  // 75 degrees up the OUTSIDE wall: left in a right-hand bend.
  const g = clearCourse(i);
  const t = g.track;
  const peak = (s) => Math.abs(t.bendAt((s.z0 + s.z1) / 2));
  const tight = t.segs
    .filter((s) => s.type === "tube")
    .reduce((a, b) => (peak(b) > peak(a) ? b : a));
  const side = Math.sign(t.bendAt((tight.z0 + tight.z1) / 2));
  let high = 0,
    roll = 0;
  while (g.mode === "play" && g.p.z < tight.z1) {
    g.time = 99;
    g.update(TR.STEP);
    if (g.p.z > tight.z0 && g.p.tube) {
      high = Math.max(high, around(g) * side);
      roll = Math.max(roll, Math.abs(g.camRoll));
    }
  }
  check(
    high >= 75 * DEG,
    `course ${i + 1}: hands-off craft rides the outside wall`,
  );
  check(
    high < 90 * DEG,
    `course ${i + 1}: the bend alone stops short of vertical`,
  );
  check(roll < 0.05, `course ${i + 1}: level camera does not roll in the tube`);
  // Tunnel stars sit on the natural line, offset by their authored lane.
  const stars = t.objects.filter((o) => o.kind === "star" && o.env === "tube");
  const q = TR.TUNING.tunnel;
  check(
    stars.every(
      (o) =>
        Math.abs(
          TR.angle(o.a, Math.PI / 2) -
            TR.clamp(
              t.naturalAngle(o.z) + (o.offLine ?? -o.lane * q.laneOffset),
              -q.objectMaxAngle,
              q.objectMaxAngle,
            ),
        ) < 1e-9,
    ),
    `course ${i + 1}: tunnel stars are placed from the natural line`,
  );
  highStars += stars.filter(
    (o) => TR.angle(o.a, Math.PI / 2) * Math.sign(t.bendAt(o.z)) >= 45 * DEG,
  ).length;
  check(
    stars.every(
      (o) =>
        Math.abs(TR.angle(o.a, Math.PI / 2)) <=
        TR.TUNING.tunnel.objectMaxAngle + 1e-9,
    ),
    `course ${i + 1}: every tunnel star is within reach`,
  );
}
check(highStars > 100, "bends put stars high on the outside wall");
{
  // Released at vertical on a straight, the craft is back within 10 degrees
  // of the floor inside a second and stays there.
  const g = straightTube();
  g.p.a = Math.PI;
  for (let i = 0; i < 120; i++) g.hold(0);
  let worst = 0;
  for (let i = 0; i < 120; i++) {
    worst = Math.max(worst, Math.abs(around(g)));
    g.hold(0);
  }
  check(worst < 10 * DEG, "craft falls back to the floor within a second");
}
for (const [ship, up, label] of [
  [0, {}, "Vector"],
  [1, {}, "Viper"],
  [2, {}, "Bulwark"],
  [1, { steering: 3, engine: 3 }, "fully upgraded Viper"],
]) {
  // Full steer on a straight without boost stalls short of the ceiling ...
  let g = straightTube(ship, up);
  let top = 0;
  for (let i = 0; i < 120 * 4; i++) {
    g.hold(1);
    top = Math.max(top, Math.abs(around(g)));
  }
  check(top > 30 * DEG, `${label}: steering climbs the wall`);
  check(
    top < 150 * DEG,
    `${label}: unboosted craft stalls short of the ceiling`,
  );
  // ... and a boosted one goes over the top and down the other side.
  g = straightTube(ship, up);
  for (let i = 0; i < 120 * 1.5; i++) g.hold(0, true);
  let turned = 0,
    last = around(g);
  for (let i = 0; i < 120 * 3 && Math.abs(turned) < 2 * Math.PI; i++) {
    g.hold(1, true);
    turned += TR.angle(around(g), last);
    last = around(g);
  }
  check(
    Math.abs(turned) >= 2 * Math.PI,
    `${label}: boosted craft crosses the ceiling and comes back to the floor`,
  );
}
{
  // Leaving a tube above horizontal drops the craft onto the road.
  const g = clearCourse(0);
  const tube = g.track.segs.find((s) => s.type === "tube");
  Object.assign(g.p, {
    z: tube.z1 - 40,
    tube: true,
    a: Math.PI / 2 + 120 * DEG,
    w: 0,
    v: g.stat.speed,
  });
  while (g.p.tube) g.update(TR.STEP);
  const drop = g.p.h;
  check(drop > TR.RS, "craft leaves the tube in the air");
  let steps = 0;
  while (g.p.h > 0 && steps++ < 240) g.update(TR.STEP);
  check(
    g.p.h === 0 && steps > 20,
    "and falls to the road instead of snapping to it",
  );
}
{
  // camRollFactor 1 restores the old camera that rolls with the craft.
  const saved = TR.TUNING.camRollFactor;
  TR.TUNING.camRollFactor = 1;
  const g = straightTube();
  for (let i = 0; i < 120 * 2; i++) g.hold(1);
  check(
    Math.abs(g.camRoll + around(g)) < 0.1 && Math.abs(g.camRoll) > 0.3,
    "camRollFactor 1 rolls the camera with the craft",
  );
  TR.TUNING.camRollFactor = saved;
}
// The craft stays fully on screen, between the HUD bars, at both road rails
// and at the highest wall angles, for every vehicle.
{
  const renderer = new TR.Renderer({ getContext: () => ({}) });
  const VIEW = { left: 0, top: 36, right: TR.W, bottom: 350 };
  const onScreen = (g, label) => {
    const b = renderer.craftBounds(g);
    check(
      b &&
        b[0] >= VIEW.left &&
        b[1] >= VIEW.top &&
        b[2] <= VIEW.right &&
        b[3] <= VIEW.bottom,
      `${label}: craft fully on screen (bounds ${b && b.map(Math.round)})`,
    );
  };
  TR.SHIPS.forEach((ship, index) => {
    for (const side of [-1, 1]) {
      // Held against a rail on the narrowest road of the campaign.
      const g = clearCourse(2, index);
      const road = g.track.segs
        .filter((s) => s.type === "flat")
        .reduce((a, b) => (b.w < a.w ? b : a));
      const z = (road.z0 + road.z1) / 2;
      for (let i = 0; i < 240; i++) {
        Object.assign(g.p, { z, v: g.stat.speed, tube: false });
        g.time = 99;
        g.update(TR.STEP, side);
      }
      g.p.z = z;
      check(
        Math.abs(
          Math.abs(g.p.x) -
            (g.track.roadProfile(z).w - TR.TUNING.flat.wallMargin),
        ) < 1,
        `${ship.name}: reached the rail`,
      );
      onScreen(g, `${ship.name} at the ${side < 0 ? "left" : "right"} rail`);
      // Held on the wall: where a bend alone carries it, and at vertical.
      for (const theta of [TR.TUNING.tunnel.naturalMaxAngle, Math.PI / 2]) {
        const t = straightTube(index);
        for (let i = 0; i < 240; i++) {
          Object.assign(t.p, { a: Math.PI / 2 + side * theta, w: 0 });
          t.hold(0);
        }
        Object.assign(t.p, {
          a: Math.PI / 2 + side * theta,
          sx: TR.RS * Math.cos(Math.PI / 2 + side * theta),
          sy: TR.RS * Math.sin(Math.PI / 2 + side * theta),
        });
        onScreen(
          t,
          `${ship.name} ${Math.round(theta / DEG)} degrees up the ${side > 0 ? "left" : "right"} wall`,
        );
      }
    }
  });
}
// Scripted players. lineBot must finish every course without being hit.
// noInputBot shows that the hands-off line is not the safe line: from course 2
// on it is hit at least 3 times and collects under 60% of lineBot's stars.
// Time limits become pass/fail rules in Phase 2.
{
  const rows = [];
  const results = {};
  for (const [name, bot] of [
    ["noInputBot", noInputBot],
    ["lineBot", lineBot],
  ])
    results[name] = TR.courses.map((_, i) => {
      const r = runBot(TR, i, bot);
      check(Number.isFinite(r.timeLeft), "bot run completes " + name + " " + i);
      rows.push({ bot: name, ...r });
      return r;
    });
  console.log(botTable(rows));
  TR.courses.forEach((_, i) => {
    const line = results.lineBot[i],
      none = results.noInputBot[i];
    check(line.finished, `lineBot finishes course ${i + 1}`);
    check(line.hits === 0, `nothing blocks the star line on course ${i + 1}`);
    if (i === 0) return;
    check(
      none.hits >= 3,
      `course ${i + 1}: a craft that never steers is hit at least 3 times`,
    );
    check(
      none.stars < 0.6 * line.stars,
      `course ${i + 1}: never steering collects under 60% of lineBot's stars`,
    );
  });
}
// About half of the tunnel obstacles and gates block the natural line.
for (let i = 0; i < TR.courses.length; i++) {
  const hazards = TR.makeTrack(i).objects.filter(
    (o) =>
      o.env === "tube" &&
      ["block", "armored", "drone", "gate"].includes(o.kind),
  );
  const share = hazards.filter((o) => o.onLine).length / hazards.length;
  check(
    share >= 0.25 && share <= 0.6,
    `course ${i + 1}: about half the tunnel hazards are on the natural line`,
  );
}
console.log(`${count} checks passed`);
