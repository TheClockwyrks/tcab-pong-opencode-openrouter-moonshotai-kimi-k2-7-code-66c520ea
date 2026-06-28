import { FIELD_HEIGHT, FIELD_WIDTH } from './types';

export class AIController {
  private targetY = FIELD_HEIGHT / 2;
  private reactionTimer = 0;
  private readonly reactionDelay = 0.12;
  private readonly deadzone = 10;
  private readonly speed = 560;

  constructor() {}

  update(dt: number, ballX: number, ballY: number, ballVx: number, paddleY: number): { up: boolean; down: boolean } {
    const ballComingTowardAI = ballVx > 0;

    if (ballComingTowardAI) {
      this.reactionTimer += dt;
      if (this.reactionTimer >= this.reactionDelay) {
        this.targetY = ballY;
      }
    } else {
      this.reactionTimer = 0;
      this.targetY = FIELD_HEIGHT / 2;
    }

    const diff = this.targetY - paddleY;
    if (Math.abs(diff) < this.deadzone) {
      return { up: false, down: false };
    }

    if (diff > 0) {
      return { up: false, down: true };
    } else {
      return { up: true, down: false };
    }
  }
}
