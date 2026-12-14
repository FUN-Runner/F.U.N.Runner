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
const LOOKAHEAD = 1300;
const HAZARD_AHEAD = 650; // u; how early it reacts to a tunnel hazard
const HAZARD_ROOM = 0.8; // rad kept from the centre of a tunnel obstacle
const GATE_MARGIN = 0.3; // rad kept inside the edge of a gate opening
const HOLD_REACH = 0.95; // rad from the natural line that steering can hold
const HAZARDS = ["block", "armored", "drone", "gate"];
const ROAD_ROOM = 75; // u kept from the centre of a road obstacle
const SHOT_ROOM = 45; // u kept from the line of a flyer's shot
const ROAD_GATE_MARGIN = 30; // u kept inside the edge of a road gate opening
export const lineBot = (game) => {
  const p = game.p;
  const found = game.objects.find(
    (o) => o.kind === "star" && !o.dead && o.z > p.z + 5,
  );
  const star = found && found.z <= p.z + LOOKAHEAD ? found : null;
  if (p.tube) {
    // Where the bot is heading: the star, or the line it would ride anyway.
    let target = star && star.env === "tube" ? star.a : null;
    const hazard = game.objects
      .filter(
        (o) =>
          HAZARDS.includes(o.kind) &&
          !o.dead &&
          o.env === "tube" &&
          o.z + (o.len || 0) > p.z - 20 &&
          o.z < p.z + HAZARD_AHEAD,
      )
      .reduce((a, o) => (!a || o.z < a.z ? o : a), null);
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
        // Pass on the side it is already on, never across the obstacle,
        // unless that side cannot be held against the bend: then pass on
        // the side the bend pushes toward.
        const line = Math.PI / 2 + game.track.naturalAngle(hazard.z);
        const spot = (side) => hazard.a + side * HAZARD_ROOM;
        const holdable = (side) =>
          Math.abs(wrap(spot(side) - Math.PI / 2)) <= 1.4 &&
          Math.abs(wrap(spot(side) - line)) <= HOLD_REACH;
        let side = Math.abs(now) > 0.05 ? Math.sign(now) : 1;
        if (!holdable(side)) {
          if (holdable(-side)) side = -side;
          else if (
            Math.abs(wrap(spot(-side) - line)) <
            Math.abs(wrap(spot(side) - line))
          )
            side = -side;
        }
        target =
          Math.sign(ahead) === side && Math.abs(ahead) >= HAZARD_ROOM
            ? heading
            : spot(side);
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
  // On the road: head for the star, or hold position, but keep out of the
  // way of obstacles and inside gate openings.
  let targetX = star && star.env === "flat" ? star.x : null;
  const half = game.track.roadProfile(p.z).w - 16;
  // The nearest thing in the way: traffic, a gate, or a flyer's shot.
  const hazard = game.objects
    .filter(
      (o) =>
        (HAZARDS.includes(o.kind) || o.kind === "shot") &&
        !o.dead &&
        o.env === "flat" &&
        o.z + (o.len || 0) > p.z - 20 &&
        o.z < p.z + HAZARD_AHEAD,
    )
    .reduce((a, o) => (!a || o.z < a.z ? o : a), null);
  if (hazard) {
    const heading = targetX ?? p.sx;
    if (hazard.kind === "gate") {
      const room = hazard.gap * (half + 16 - 20) - ROAD_GATE_MARGIN;
      if (Math.abs(heading - hazard.x) > room)
        targetX = hazard.x + clamp(heading - hazard.x, -room, room);
    } else {
      const room = hazard.kind === "shot" ? SHOT_ROOM : ROAD_ROOM;
      if (
        Math.abs(heading - hazard.x) < room ||
        Math.abs(p.sx - hazard.x) < room ||
        Math.sign(heading - hazard.x) !== Math.sign(p.sx - hazard.x)
      ) {
        let side = Math.sign(p.sx - hazard.x) || 1;
        if (Math.abs(hazard.x + side * room) > half) side = -side;
        targetX =
          Math.sign(heading - hazard.x) === side &&
          Math.abs(heading - hazard.x) >= room
            ? heading
            : hazard.x + side * room;
      }
    }
  }
  if (targetX === null) return { control: 0, fire: true };
  // Stop short of the rails: a star near one can be taken from beside it.
  const reach = game.roadLimit(p.z) - 6;
  targetX = clamp(targetX, -reach, reach);
  return {
    control: clamp((targetX - p.sx) * 0.05 - p.vx * 0.004, -1, 1),
    fire: true,
  };
};

// Play one campaign course from the start line with the given bot.
// With `clock` false the run is not timed: it shows how long the bot needs.
export function runBot(
  TR,
  course,
  bot,
  ship = 0,
  endless = false,
  clock = true,
) {
  const game = new TR.Game();
  game.shipIndex = ship;
  game.newRun(endless);
  game.index = course;
  game.loadTrack();
  game.mode = "play";
  const limit = game.track.time;
  let hits = 0;
  let steps = 0;
  const maxSteps = Math.ceil((clock ? limit + 60 : 600) / TR.STEP);
  while (game.mode === "play" && steps < maxSteps) {
    if (!clock) game.time = 999;
    const { control, fire } = bot(game);
    game.update(TR.STEP, control, fire);
    for (const e of game.events) if (e.type === "hit") hits++;
    game.events.length = 0;
    steps++;
  }
  return {
    course: String(course + 1),
    name: game.track.name,
    finished: game.mode === "service",
    limit,
    length: game.track.len,
    seconds: steps * TR.STEP,
    timeLeft: game.time,
    stars: game.stars,
    starTotal: game.track.starTotal,
    target: game.track.target,
    hits,
    kills: game.kills,
    credits: game.mode === "service" ? game.reward.credits : 0,
    medal: game.mode === "service" ? game.reward.medal : null,
    lines: game.mode === "service" ? game.reward.lines : [],
  };
}

// One line per run. A row may carry `versus`, another run's credits to
// show this run's against (noInputBot against lineBot).
export function botTable(rows) {
  const lines = [
    "bot        course  finished  time left  stars (target/total)  hits  medal   credits",
  ];
  for (const r of rows)
    lines.push(
      [
        r.bot.padEnd(10),
        String(r.course).padEnd(7),
        (r.finished ? "yes" : "NO").padEnd(9),
        (r.timeLeft.toFixed(1) + " s").padEnd(10),
        `${r.stars} (${r.target}/${r.starTotal})`.padEnd(22),
        String(r.hits).padEnd(5),
        (r.medal || "-").padEnd(7),
        r.versus
          ? `${r.credits} of lineBot's ${r.versus} (${Math.round((100 * r.credits) / r.versus)}%)`
          : r.credits,
      ].join(" "),
    );
  return lines.join("\n");
}
