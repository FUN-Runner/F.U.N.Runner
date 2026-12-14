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
const HAZARDS = ["block", "armored", "drone", "gate"];
const ROAD_ROOM = 75; // u kept from the centre of a road obstacle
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
  // On the road: head for the star, or hold position, but keep out of the
  // way of obstacles and inside gate openings.
  let targetX = star && star.env === "flat" ? star.x : null;
  const half = game.track.roadProfile(p.z).w - 16;
  const hazard = game.objects.find(
    (o) =>
      HAZARDS.includes(o.kind) &&
      !o.dead &&
      o.env === "flat" &&
      o.z + (o.len || 0) > p.z - 20 &&
      o.z < p.z + HAZARD_AHEAD,
  );
  if (hazard) {
    const heading = targetX ?? p.sx;
    if (hazard.kind === "gate") {
      const room = hazard.gap * (half + 16 - 20) - ROAD_GATE_MARGIN;
      if (Math.abs(heading - hazard.x) > room)
        targetX = hazard.x + clamp(heading - hazard.x, -room, room);
    } else if (
      Math.abs(heading - hazard.x) < ROAD_ROOM ||
      Math.abs(p.sx - hazard.x) < ROAD_ROOM ||
      Math.sign(heading - hazard.x) !== Math.sign(p.sx - hazard.x)
    ) {
      let side = Math.sign(p.sx - hazard.x) || 1;
      if (Math.abs(hazard.x + side * ROAD_ROOM) > half) side = -side;
      targetX =
        Math.sign(heading - hazard.x) === side &&
        Math.abs(heading - hazard.x) >= ROAD_ROOM
          ? heading
          : hazard.x + side * ROAD_ROOM;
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
    credits: game.reward ? game.reward.credits : 0,
    lines: game.reward ? game.reward.lines : [],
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
