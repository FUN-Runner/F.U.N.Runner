// Prints what lineBot earns on each course against what upgrades cost.
// Rerun after changing TUNING.economy, the upgrade costs, the courses or the
// time limits:  node tools/economy.mjs
import fs from "node:fs";
import vm from "node:vm";
import { lineBot, runBot } from "../tests/bots.mjs";

const root = new URL("../", import.meta.url);
const context = vm.createContext({ console });
for (const n of ["core", "tracks", "game", "vehicle"])
  vm.runInContext(
    fs.readFileSync(new URL(`src/${n}.js`, root), "utf8"),
    context,
  );
const TR = vm.runInContext("TR", context);
const E = TR.TUNING.economy;

const pad = (v, n) => String(v).padStart(n);
console.log("lineBot earnings per course (Vector, no upgrades)\n");
console.log(
  "course  time left  stars/target  kills   time  stars  kills  course  target   total  without target",
);
let campaign = 0,
  bare = 0;
const runs = TR.courses.map((_, i) => runBot(TR, i, lineBot));
for (const r of runs) {
  const by = Object.fromEntries(r.lines.map((l) => [l.key, l.credits]));
  const without = r.credits - (by.target || 0);
  campaign += r.credits;
  bare += without;
  console.log(
    pad(r.course, 6) +
      pad(Math.floor(r.timeLeft) + " s", 11) +
      pad(`${r.stars}/${r.target}`, 14) +
      pad(r.kills, 7) +
      pad(by.time, 7) +
      pad(by.stars, 7) +
      pad(by.kills, 7) +
      pad(by.course, 8) +
      pad(by.target || "-", 8) +
      pad(r.credits, 8) +
      pad(without, 16),
  );
}
console.log(
  `\ncampaign total ${campaign}   (${bare} with no star targets met)`,
);

console.log("\nupgrade costs\n");
console.log("upgrade     level 1  level 2  level 3    all 3");
let all = 0;
const prices = [];
for (const u of TR.UPGRADES) {
  const levels = [0, 1, 2].map((n) =>
    Math.round(u.cost * (1 + n * E.costStep)),
  );
  const sum = levels.reduce((a, b) => a + b, 0);
  all += sum;
  prices.push(...levels);
  console.log(
    u.name.padEnd(10) + levels.map((c) => pad(c, 9)).join("") + pad(sum, 9),
  );
}
const mean = all / prices.length;
const perCourse = campaign / runs.length;
console.log(`\nall 15 levels cost ${all}; average price ${Math.round(mean)}`);
console.log(`\naims`);
console.log(
  `  all 15 levels / campaign pay      ${(all / campaign).toFixed(2)}   (aim about 2)`,
);
console.log(
  `  average course pay / first-level price   ${(bare / runs.length / (TR.UPGRADES.reduce((a, u) => a + u.cost, 0) / TR.UPGRADES.length)).toFixed(2)} without target, ${(perCourse / (TR.UPGRADES.reduce((a, u) => a + u.cost, 0) / TR.UPGRADES.length)).toFixed(2)} with   (aim about 1 and 1.5)`,
);
console.log(
  `  average course pay / average price       ${(bare / runs.length / mean).toFixed(2)} without target, ${(perCourse / mean).toFixed(2)} with`,
);
