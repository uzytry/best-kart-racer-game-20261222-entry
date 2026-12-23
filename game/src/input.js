// Keyboard + mouse input: arrows/WASD to drive, SHIFT to drift, SPACE or a
// mouse click to fire the held item, 1/2 to pick a circuit, M for the menu.
export function makeInput(canvas, hooks) {
  const input = { up: false, down: false, left: false, right: false, drift: false };
  const keys = {
    ArrowUp: 'up', KeyW: 'up', ArrowDown: 'down', KeyS: 'down',
    ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right',
    ShiftLeft: 'drift', ShiftRight: 'drift',
  };
  window.addEventListener('keydown', (e) => {
    if (keys[e.code]) { input[keys[e.code]] = true; e.preventDefault(); }
    if (e.code === 'Space') { hooks.onItem(); e.preventDefault(); }
    if (e.code === 'Enter') hooks.onConfirm();
    if (e.code === 'Digit1') hooks.onTrack(0);
    if (e.code === 'Digit2') hooks.onTrack(1);
    if (e.code === 'KeyM') hooks.onMenu();
    if (e.code === 'KeyR') hooks.onRestart();
  });
  window.addEventListener('keyup', (e) => {
    if (keys[e.code]) input[keys[e.code]] = false;
  });
  const toGame = (e) => {
    const r = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - r.left) / r.width) * canvas.width,
      y: ((e.clientY - r.top) / r.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (e) => hooks.onHover(toGame(e)));
  canvas.addEventListener('mousedown', (e) => hooks.onClick(toGame(e)));
  // Holding the mouse steers toward the pointer — handy on a trackpad.
  canvas.addEventListener('mousedown', () => { input.mouseDown = true; });
  window.addEventListener('mouseup', () => { input.mouseDown = false; input.left = input.right = false; });
  canvas.addEventListener('mousemove', (e) => {
    if (!input.mouseDown || !hooks.isRacing()) return;
    const p = toGame(e);
    input.left = p.x < canvas.width * 0.42;
    input.right = p.x > canvas.width * 0.58;
    input.up = true;
  });
  return input;
}
