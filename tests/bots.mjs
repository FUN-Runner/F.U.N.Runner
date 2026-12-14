// Scripted players used by the tests (and later by the time-limit tool).
// A bot is a function (game) => ({ control, fire }) with control in -1..1,
// positive steering right.

const clamp = (x, a, b) => Math.min(b, Math.max(a, x));
const wrap = (a) => a - 2 * Math.PI * Math.round(a / (2 * Math.PI));

// Never steers, always fires.
export const noInputBot = () => ({ control: 0, fire: true });

// Steers toward the next star still ahead and always fires. In tunnels it also
// steers round an obstacle or through a gate opening that is in its way, as
// any player who can see the track would. With no star within LOOKAHEAD and
// nothing to avoid it lets go and rides wherever the track puts it.
const LOOKAHEAD = 900;
const HAZARD_AHEAD = 650; // u; how early it reacts to a tunnel hazard
const HAZARD_ROOM = 0.8; // rad kept from the centre of a tunnel obstacle
const GATE_MARGIN = 0.3; // rad kept inside the edge of a gate opening
const HAZARDS = ["block", "armored", "drone", "gate"];
export const lineBot = (game) => {
  const p = game.p;
  const found = game.objects.find(
    (o) => o.kind === "star" && !o.dead && o.z > p.z + 5,
  );
  const star = found && found.z <= p.z + LOOKAHEAD ? found : null;
  if (p.tube) {
    // Where the bot is heading: the star, or the line it would ride anyway.
    let target = star && star.env === "tube" ? star.a : null;
    const hazard = game.objects.find(
      (o) =>
        HAZARDS.includes(o.kind) &&
        !o.dead &&
        o.env === "tube" &&
        o.z + (o.len || 0) > p.z - 20 &&
        o.z < p.z + HAZARD_AHEAD,
    );
    if (hazard) {
      const heading = target ?? Math.PI / 2 + game.track.naturalAngle(hazard.z);
      const ahead = wrap(heading - hazard.a); // where it wants to be
      const now = wrap(p.a - hazard.a); // where it is
      if (hazard.kind === "gate") {
        const room = hazard.gapAngle - GATE_MARGIN;
        if (Math.abs(ahead) > room)
          target = hazard.a + clamp(ahead, -room, room);
      } else if (
        Math.abs(ahead) < HAZARD_ROOM ||
        Math.abs(now) < HAZARD_ROOM ||
        Math.sign(ahead) !== Math.sign(now)
      ) {
        // Pass on the side it is already on, never across the obstacle. If
        // that side is out of reach up the wall, pass on the floor side.
        const floorSide = -Math.sign(wrap(hazard.a - Math.PI / 2)) || 1;
        let side = Math.abs(now) > 0.05 ? Math.sign(now) : floorSide;
        if (Math.abs(wrap(hazard.a + side * HAZARD_ROOM - Math.PI / 2)) > 1.4)
          side = floorSide;
        target =
          Math.sign(ahead) === side && Math.abs(ahead) >= HAZARD_ROOM
            ? heading
            : hazard.a + side * HAZARD_ROOM;
      }
    }
    if (target === null) return { control: 0, fire: true };
    // Positive control lowers the tunnel angle, so steer by the angle error
    // and damp with the current spin.
    return {
      control: clamp(4 * wrap(p.a - target) + 0.3 * p.w, -1, 1),
      fire: true,
    };
  }
  if (!star) return { control: 0, fire: true };
  return {
    control: clamp((star.x - p.sx) * 0.05 - p.vx * 0.004, -1, 1),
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
