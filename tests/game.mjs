import fs from "node:fs";
import vm from "node:vm";
import assert from "node:assert/strict";
import { noInputBot, lineBot, runBot, botTable } from "./bots.mjs";
const context = vm.createContext({ console });
for (const n of ["core", "tracks", "game", "vehicle"])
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
// Scripted players. For now their results are only recorded and printed;
// Phase 2 turns them into pass/fail rules.
{
  const rows = [];
  for (const [name, bot] of [
    ["noInputBot", noInputBot],
    ["lineBot", lineBot],
  ])
    for (let i = 0; i < TR.courses.length; i++) {
      const r = runBot(TR, i, bot);
      check(Number.isFinite(r.timeLeft), "bot run completes " + name + " " + i);
      rows.push({ bot: name, ...r });
    }
  console.log(botTable(rows));
}
console.log(`${count} checks passed`);
