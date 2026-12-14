(() => {
  const cv = document.querySelector("canvas"),
    game = new TR.Game(),
    renderer = new TR.Renderer(cv),
    audio = new TR.Audio(),
    held = new Set();
  let pointer = 320,
    activePointer = false;
  const keyControl = () =>
    (held.has("ArrowRight") || held.has("KeyD") ? 1 : 0) -
    (held.has("ArrowLeft") || held.has("KeyA") ? 1 : 0);
  const coord = (e) => {
    const r = cv.getBoundingClientRect();
    return [
      ((e.clientX - r.left) * 640) / r.width,
      ((e.clientY - r.top) * 400) / r.height,
    ];
  };
  addEventListener("keydown", (e) => {
    const k = e.code;
    if (
      [
        "ArrowLeft",
        "ArrowRight",
        "ArrowUp",
        "ArrowDown",
        "Space",
        "Enter",
        "Escape",
        "KeyP",
        "KeyX",
        "ShiftLeft",
        "ShiftRight",
      ].includes(k)
    )
      e.preventDefault();
    held.add(k);
    audio.init();
    if (e.repeat) return;
    if (k === "KeyM") {
      game.toggle("sound");
      return;
    }
    if (k === "Escape" || k === "KeyP") {
      if (["play", "countdown", "paused"].includes(game.mode)) game.pause();
      else if (["garage", "options", "map"].includes(game.mode)) game.back();
      else if (game.mode === "retry" && k === "Escape") game.giveUp();
      return;
    }
    if (game.mode === "play") {
      if (["KeyX", "ShiftLeft", "ShiftRight"].includes(k)) game.shock();
      return;
    }
    if (game.mode === "countdown") return;
    if (game.mode === "garage") {
      if (k === "ArrowLeft" || k === "KeyA") game.cycle(-1);
      else if (k === "ArrowRight" || k === "KeyD") game.cycle(1);
      else if (k === "Enter" || k === "Space") game.confirmShip();
      return;
    }
    if (k === "ArrowUp" || k === "KeyW") game.move(-1);
    else if (k === "ArrowDown" || k === "KeyS") game.move(1);
    else if (k === "Enter" || k === "Space") game.action();
  });
  addEventListener("keyup", (e) => held.delete(e.code));
  addEventListener("blur", () => {
    held.clear();
    activePointer = false;
    if (game.mode === "play" || game.mode === "countdown") game.pause();
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) {
      held.clear();
      activePointer = false;
      if (game.mode === "play" || game.mode === "countdown") game.pause();
    }
  });
  cv.addEventListener("pointermove", (e) => {
    const [x, y] = coord(e);
    pointer = x;
    const i = renderer.buttons.findIndex(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
    );
    cv.style.cursor = i >= 0 ? "pointer" : "default";
  });
  cv.addEventListener("pointerdown", (e) => {
    audio.init();
    const [x, y] = coord(e);
    pointer = x;
    if (game.mode === "play") {
      if (e.button === 2) game.shock();
      else {
        activePointer = true;
        cv.setPointerCapture(e.pointerId);
      }
      return;
    }
    if (e.button !== 0) return;
    const b = renderer.buttons.find(
      (b) => x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h,
    );
    if (b) b.action();
    // During the credit tally a click anywhere skips it, then opens the shop.
    else if (game.mode === "service" && !game.shopOpen) game.action();
    // A click anywhere takes the retry offer.
    else if (game.mode === "retry") game.action();
  });
  for (const event of ["pointerup", "pointercancel", "lostpointercapture"])
    cv.addEventListener(event, () => (activePointer = false));
  cv.addEventListener("contextmenu", (e) => e.preventDefault());
  let last = performance.now(),
    acc = 0;
  function tick(now) {
    let dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    acc += dt;
    let control = keyControl();
    if (game.mouse && !control)
      control = TR.clamp((pointer - 320) / 110, -1, 1);
    while (acc >= TR.STEP) {
      game.update(
        TR.STEP,
        control,
        activePointer || held.has("Space") || held.has("KeyZ"),
      );
      acc -= TR.STEP;
    }
    audio.update(game);
    renderer.render(game);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
  window.__tr = {
    game,
    renderer,
    step(n, control = 0, fire = false) {
      for (let i = 0; i < n; i++) game.update(TR.STEP, control, fire);
      renderer.render(game);
    },
    start(i = 0) {
      game.newRun(false);
      game.index = i;
      game.loadTrack();
      game.mode = "play";
      renderer.render(game);
    },
  };
})();
