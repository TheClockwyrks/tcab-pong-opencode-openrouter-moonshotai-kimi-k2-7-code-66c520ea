export type Action = 'up1' | 'down1' | 'up2' | 'down2' | 'select' | 'back' | 'mute';

export class InputHandler {
  private keys = new Set<string>();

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
    this.keys.add(e.code);
  };

  private onKeyUp = (e: KeyboardEvent) => {
    this.keys.delete(e.code);
  };

  private onBlur = () => {
    this.keys.clear();
  };

  isDown(action: Action): boolean {
    switch (action) {
      case 'up1':
        return this.keys.has('KeyW');
      case 'down1':
        return this.keys.has('KeyS');
      case 'up2':
        return this.keys.has('ArrowUp');
      case 'down2':
        return this.keys.has('ArrowDown');
      case 'select':
        return this.keys.has('Enter') || this.keys.has('Space');
      case 'back':
        return this.keys.has('Escape') || this.keys.has('KeyP');
      case 'mute':
        return this.keys.has('KeyM');
      default:
        return false;
    }
  }

  consume(action: Action): boolean {
    if (!this.isDown(action)) return false;
    switch (action) {
      case 'up1':
        this.keys.delete('KeyW');
        break;
      case 'down1':
        this.keys.delete('KeyS');
        break;
      case 'up2':
        this.keys.delete('ArrowUp');
        break;
      case 'down2':
        this.keys.delete('ArrowDown');
        break;
      case 'select':
        this.keys.delete('Enter');
        this.keys.delete('Space');
        break;
      case 'back':
        this.keys.delete('Escape');
        this.keys.delete('KeyP');
        break;
      case 'mute':
        this.keys.delete('KeyM');
        break;
    }
    return true;
  }
}
