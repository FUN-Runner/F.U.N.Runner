// Scripted players used by the tests (and later by the time-limit tool).
// A bot is a function (game) => ({ control, fire }) with control in -1..1,
// positive steering right.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// Never steers, always fires.
export const noInputBot = () => ({ control: 0, fire: true });

// Steers toward the next star still ahead, always fires. It does not dodge.
// With no star within LOOKAHEAD it lets go and rides wherever the track puts it.
const LOOKAHEAD = 900;
export const lineBot = (game) => {
  const p = game.p;
  const star = game.objects.find(
    (o) => o.kind === "star" && !o.dead && o.z > p.z + 5,
  );
  if (!star || star.z > p.z + LOOKAHEAD) return { control: 0, fire: true };
  if (p.tube && star.env === "tube") {
    // Positive control lowers the tunnel angle, so steer by the angle error
    // and damp with the current spin.
    return {
      control: clamp(4 * wrap(p.a - star.a) + 0.3 * p.w, -1, 1),
      fire: true,
    };
  }
  const targetX = star.x;
  return {
    control: clamp((targetX - p.sx) * 0.05 - p.vx * 0.004, -1, 1),
    fire: true,
  };
};

// Play one campaign course from the start line with the given bot.
export function runBot(TR, course, bot, ship = 0) {
  const game = new TR.Game();
  game.shipIndex = ship;
  game.newRun(false);
  game.index = course;
  game.loadTrack();
  game.mode = "play";
  const limit = game.track.time;
  let hits = 0;
  let steps = 0;
  const maxSteps = Math.ceil((limit + 60) / TR.STEP);
  while (game.mode === "play" && steps < maxSteps) {
    const { control, fire } = bot(game);
    game.update(TR.STEP, control, fire);
    for (const e of game.events) if (e.type === "hit") hits++;
    game.events.length = 0;
    steps++;
  }
  return {
    course: course + 1,
    name: game.track.name,
    finished: game.mode === "service",
    limit,
    seconds: steps * TR.STEP,
    timeLeft: game.time,
    stars: game.stars,
    starTotal: game.track.starTotal,
    target: game.track.target,
    hits,
  };
}

export function botTable(rows) {
  const lines = [
    "bot        course  finished  time left  stars (target/total)  hits",
  ];
  for (const r of rows)
    lines.push(
      [
        r.bot.padEnd(10),
        String(r.course).padEnd(7),
        (r.finished ? "yes" : "NO").padEnd(9),
        (r.timeLeft.toFixed(1) + " s").padEnd(10),
        `${r.stars} (${r.target}/${r.starTotal})`.padEnd(22),
        r.hits,
      ].join(" "),
    );
  return lines.join("\n");
}
