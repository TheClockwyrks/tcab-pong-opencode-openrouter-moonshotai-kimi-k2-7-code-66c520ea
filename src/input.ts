export type Action = 'up1' | 'down1' | 'up2' | 'down2' | 'select' | 'back' | 'mute';

const ACTION_KEYS: Record<Action, string[]> = {
  up1: ['KeyW'],
  down1: ['KeyS'],
  up2: ['ArrowUp'],
  down2: ['ArrowDown'],
  select: ['Enter', 'Space'],
  back: ['Escape', 'KeyP'],
  mute: ['KeyM'],
};

export class InputHandler {
  private held = new Set<string>();
  private pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
    window.addEventListener('blur', this.onBlur);
  }

  destroy() {
    window.removeEventListener('keydown', this.onKeyDown);
    window.removeEventListener('keyup', this.onKeyUp);
    window.removeEventListener('blur', this.onBlur);
  }

  private onKeyDown = (e: KeyboardEvent) => {
    if (e.repeat) return;
    this.held.add(e.code);
    this.pressed.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.held.delete(e.code);
    // Note: do not remove from `pressed` here; it is cleared each frame after
    // the game logic has had a chance to consume the event.
  };

  private onBlur = () => {
    this.held.clear();
    this.pressed.clear();
  };

  isDown(action: Action): boolean {
    return ACTION_KEYS[action].some((code) => this.held.has(code));
  }

  consume(action: Action): boolean {
    const codes = ACTION_KEYS[action];
    if (!codes.some((code) => this.pressed.has(code))) return false;
    codes.forEach((code) => this.pressed.delete(code));
    return true;
  }

  clearPressed() {
    this.pressed.clear();
  }
}
