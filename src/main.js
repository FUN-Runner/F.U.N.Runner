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
  // Gamepad: polled every frame. The stick steers as a float from -1 to 1
  // with the deadzone removed; buttons act on the frame they go down.
  const PAD = TR.TUNING.input;
  const pad = { steer: 0, fire: false, was: {}, connected: false };
  const pauseOrBack = () => {
    if (["play", "countdown", "paused"].includes(game.mode)) game.pause();
    else if (["garage", "options", "map"].includes(game.mode)) game.back();
    else if (game.mode === "retry") game.giveUp();
  };
  function pollPad() {
    pad.steer = 0;
    pad.fire = false;
    const list = navigator.getGamepads ? navigator.getGamepads() : [];
    const gp = Array.from(list || []).find((g) => g && g.connected);
    pad.connected = !!gp;
    if (!gp) {
      pad.was = {};
      return;
    }
    const down = (i) =>
      !!(gp.buttons[i] && (gp.buttons[i].pressed || gp.buttons[i].value > 0.5));
    const x = gp.axes[0] || 0,
      y = gp.axes[1] || 0;
    const now = {
      confirm: down(PAD.buttons.fire),
      back: down(PAD.buttons.back),
      shock: down(PAD.buttons.shock),
      pause: down(PAD.buttons.pause),
      up: down(12) || y < -PAD.menuThreshold,
      down: down(13) || y > PAD.menuThreshold,
      left: down(14) || x < -PAD.menuThreshold,
      right: down(15) || x > PAD.menuThreshold,
    };
    const hit = (k) => now[k] && !pad.was[k];
    if (Object.values(now).some(Boolean)) audio.init();
    if (hit("pause")) pauseOrBack();
    else if (game.mode === "play") {
      pad.steer = down(14) ? -1 : down(15) ? 1 : TR.deadzone(x, PAD.deadzone);
      pad.fire = now.confirm || down(PAD.buttons.fireAlt);
      if (hit("shock")) game.shock();
    } else if (game.mode === "garage") {
      if (hit("left")) game.cycle(-1);
      else if (hit("right")) game.cycle(1);
      else if (hit("confirm")) game.confirmShip();
      else if (hit("back")) game.back();
    } else if (game.mode !== "countdown") {
      if (hit("up")) game.move(-1);
      else if (hit("down")) game.move(1);
      else if (hit("confirm")) game.action();
      else if (hit("back")) pauseOrBack();
    }
    pad.was = now;
  }
  let last = performance.now(),
    acc = 0;
  function tick(now) {
    let dt = Math.min(0.1, Math.max(0, (now - last) / 1000));
    last = now;
    acc += dt;
    pollPad();
    // Steering is one float in -1..1: keys give the ends, the mouse and the
    // stick anything between.
    let control = keyControl();
    if (game.mouse && !control)
      control = TR.clamp((pointer - 320) / 110, -1, 1);
    if (!control) control = pad.steer;
    while (acc >= TR.STEP) {
      game.update(
        TR.STEP,
        control,
        activePointer || held.has("Space") || held.has("KeyZ") || pad.fire,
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
    pad,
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
