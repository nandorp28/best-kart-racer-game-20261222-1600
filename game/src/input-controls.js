// input-controls.js — keyboard driving (arrows/WASD, Shift or Space to
// drift, E or Enter to fire an item, P pause, M mute) plus mouse clicks
// on the on-canvas buttons the HUD registers each frame.

export function createInputControls(canvas, viewWidth, viewHeight) {
  const keysDown = new Set();
  let buttons = [];
  const pressedQueue = [];

  const DRIVE_KEYS = ['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '];

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (DRIVE_KEYS.includes(key)) event.preventDefault();
    if (!event.repeat) pressedQueue.push(key);
    keysDown.add(key);
  });
  window.addEventListener('keyup', (event) => keysDown.delete(event.key.toLowerCase()));
  window.addEventListener('blur', () => keysDown.clear());

  canvas.addEventListener('click', (event) => {
    const rect = canvas.getBoundingClientRect();
    const x = (event.clientX - rect.left) * (viewWidth / rect.width);
    const y = (event.clientY - rect.top) * (viewHeight / rect.height);
    for (const button of buttons) {
      if (x >= button.x && x <= button.x + button.w && y >= button.y && y <= button.y + button.h) {
        pressedQueue.push('button:' + button.id);
        return;
      }
    }
    pressedQueue.push('canvas-click');
  });

  function held(...names) {
    return names.some((name) => keysDown.has(name));
  }

  return {
    registerButtons(nextButtons) { buttons = nextButtons; },
    takePresses() { return pressedQueue.splice(0, pressedQueue.length); },
    readDrivingInput() {
      return {
        accelerate: held('arrowup', 'w'),
        brake: held('arrowdown', 's'),
        steerLeft: held('arrowleft', 'a'),
        steerRight: held('arrowright', 'd'),
        drift: held('shift', ' '),
        useItem: held('e', 'enter', 'x'),
      };
    },
  };
}
