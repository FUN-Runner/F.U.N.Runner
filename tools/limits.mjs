// Time limits: each vehicle's scripted finishing time plus spare seconds,
// the slack share (TUNING.limits) of the Vector's scripted time, for every
// campaign course and the first endless sectors.
//   node tools/limits.mjs            print the table
//   node tools/limits.mjs --write    also store it in src/tracks.js
// Rerun with --write after any change to the courses, the handling, the
// boost, or lineBot, then rebuild. A test fails if the stored table is stale.
import fs from "node:fs";
import vm from "node:vm";
import { lineBot, runBot } from "../tests/bots.mjs";

const ENDLESS_SECTORS = 12;
const root = new URL("../", import.meta.url);
const context = vm.createContext({ console });
for (const n of ["core", "tracks", "game", "vehicle"])
  vm.runInContext(
    fs.readFileSync(new URL(`src/${n}.js`, root), "utf8"),
    context,
  );
const TR = vm.runInContext("TR", context);

const pad = (v, n) => String(v).padStart(n);
const tracks = [
  ...TR.courses.map((_, i) => ({ label: String(i + 1), i, endless: false })),
  ...Array.from({ length: ENDLESS_SECTORS }, (_, i) => ({
    label: "E" + (i + 1),
    i,
    endless: true,
  })),
];
// table[ship][track]
const table = TR.SHIPS.map((_, ship) =>
  tracks.map((track) => {
    const r = runBot(TR, track.i, lineBot, ship, track.endless, false);
    if (!r.finished)
      throw new Error(
        `lineBot did not finish ${track.label} in ${TR.SHIPS[ship].name}`,
      );
    return {
      ...track,
      length: r.length,
      seconds: r.seconds,
      slack: TR.slackFor(track.i, track.endless),
      stored: r.limit,
    };
  }),
);
// Spare seconds come from the Vector's time (row 0) for every vehicle.
for (const row of table)
  row.forEach((r, k) => {
    r.limit = TR.limitFrom(r.seconds, r.i, r.endless, table[0][k].seconds);
  });
console.log(
  "track   slack   spare   length" +
    TR.SHIPS.map((s) => pad(s.name + " time", 14) + pad("limit", 7)).join(""),
);
tracks.forEach((track, k) =>
  console.log(
    pad(track.label, 5) +
      pad(Math.round(table[0][k].slack * 100) + "%", 8) +
      pad((table[0][k].seconds * table[0][k].slack).toFixed(1) + " s", 8) +
      pad(Math.round(table[0][k].length), 9) +
      table
        .map(
          (row) =>
            pad(row[k].seconds.toFixed(1) + " s", 14) +
            pad(row[k].limit + (row[k].limit === row[k].stored ? " " : "*"), 7),
        )
        .join(""),
  ),
);
const stale = table.some((row) => row.some((r) => r.limit !== r.stored));
if (stale) console.log("\n* differs from the limit stored in src/tracks.js");
const paces = table.map((row) => {
  // Only sectors already at the floor slack set the pace for the rest.
  const floor = TR.TUNING.limits.endlessSlack.floor;
  const e = row.filter((r) => r.endless && r.slack <= floor + 1e-9);
  return (
    Math.round(
      (e.reduce((a, r) => a + (r.limit / r.length) * 1000, 0) / e.length) *
        1000,
    ) / 1000
  );
});
const list = (pick) =>
  table
    .map(
      (row) =>
        `      [${row
          .filter(pick)
          .map((r) => r.limit)
          .join(", ")}],`,
    )
    .join("\n");
const block = `const LIMITS = {
    campaign: [
${list((r) => !r.endless)}
    ],
    endless: [
${list((r) => r.endless)}
    ],
    pace: [${paces.join(", ")}],
  };`;
console.log(
  `\npace for other endless sectors, s per 1000 units: ${paces.join(", ")}`,
);
if (process.argv.includes("--write")) {
  const file = new URL("src/tracks.js", root);
  const source = fs.readFileSync(file, "utf8");
  const next = source.replace(
    /(\/\/ BEGIN LIMITS[^\n]*\n)[\s\S]*?(\n\s*\/\/ END LIMITS)/,
    (_, a, b) => `${a}  ${block}${b}`,
  );
  if (next === source && stale)
    throw new Error("LIMITS block not found in src/tracks.js");
  fs.writeFileSync(file, next);
  console.log("stored in src/tracks.js; now run node build.mjs");
} else if (stale) console.log("stored limits are stale: rerun with --write");
