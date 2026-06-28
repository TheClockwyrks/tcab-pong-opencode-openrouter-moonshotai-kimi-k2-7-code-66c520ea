import { FIELD_WIDTH, FIELD_HEIGHT, type Ball, type Paddle, type Obstacle, type Mode, MODE_SPECS, type TrailPoint } from './types';

const PADDLE_HALF_HEIGHT = 55;
const PADDLE_Y_MIN = 55;
const PADDLE_Y_MAX = 665;
const PADDLE_SPEED = 720;
const INITIAL_SERVE_SPEED = 520;
const SPIN_DECAY_TAU = 0.8;
const TRAIL_DURATION = 0.15;
const FIXED_STEP = 1 / 120;

export type CollisionEvent = 'wall' | 'paddle' | 'obstacle' | 'goalP1' | 'goalP2';

export class PhysicsEngine {
  mode: Mode = 'solo';
  trail: TrailPoint[] = [];

  constructor(
    public p1: Paddle,
    public p2: Paddle,
    public ball: Ball,
    public obstacles: Obstacle[]
  ) {}

  resetPaddles() {
    this.p1.y = FIELD_HEIGHT / 2;
    this.p1.vy = 0;
    this.p2.y = FIELD_HEIGHT / 2;
    this.p2.vy = 0;
  }

  resetBall(directionTo: 'left' | 'right', speed: number = INITIAL_SERVE_SPEED) {
    this.ball.x = FIELD_WIDTH / 2;
    this.ball.y = FIELD_HEIGHT / 2;
    this.ball.spin = 0;
    this.trail = [];

    const halfSpread = Math.PI / 6; // +/-30 deg
    let angle: number;
    if (directionTo === 'left') {
      angle = Math.PI + (Math.random() - 0.5) * 2 * halfSpread;
    } else {
      angle = (Math.random() - 0.5) * 2 * halfSpread;
    }

    // Small fixed vertical component so first volley is never perfectly flat.
    if (Math.abs(Math.sin(angle)) < 0.1) {
      angle += 0.12 * (Math.random() < 0.5 ? 1 : -1);
    }
    this.ball.vx = Math.cos(angle) * speed;
    this.ball.vy = Math.sin(angle) * speed;
  }

  private clampPaddle(paddle: Paddle) {
    paddle.y = Math.max(PADDLE_Y_MIN, Math.min(PADDLE_Y_MAX, paddle.y));
  }

  updatePaddleV1(dt: number, up: boolean, down: boolean) {
    if (up && down) {
      this.p1.vy = 0;
    } else {
      this.p1.vy = up ? -PADDLE_SPEED : down ? PADDLE_SPEED : 0;
    }
    this.p1.y += this.p1.vy * dt;
    this.clampPaddle(this.p1);
  }

  updatePaddleV2(dt: number, up: boolean, down: boolean) {
    if (up && down) {
      this.p2.vy = 0;
    } else {
      this.p2.vy = up ? -PADDLE_SPEED : down ? PADDLE_SPEED : 0;
    }
    this.p2.y += this.p2.vy * dt;
    this.clampPaddle(this.p2);
  }

  step(dt: number, aiControl: { up: boolean; down: boolean } | null = null): CollisionEvent[] {
    const steps = Math.max(1, Math.ceil(dt / FIXED_STEP));
    const stepDt = dt / steps;
    const events: CollisionEvent[] = [];
    for (let i = 0; i < steps; i++) {
      const e = this.substep(stepDt, aiControl);
      if (e) events.push(e);
    }
    return events;
  }

  private substep(dt: number, aiControl: { up: boolean; down: boolean } | null): CollisionEvent | null {
    // Update AI-controlled paddle if applicable
    if (!this.p2.isHuman && aiControl) {
      if (aiControl.up && aiControl.down) {
        this.p2.vy = 0;
      } else {
        this.p2.vy = aiControl.up ? -560 : aiControl.down ? 560 : 0;
      }
      this.p2.y += this.p2.vy * dt;
      this.clampPaddle(this.p2);
    }

    // Apply spin acceleration perpendicular to velocity
    if (this.ball.spin !== 0) {
      const speed = Math.hypot(this.ball.vx, this.ball.vy);
      if (speed > 0.001) {
        const perpX = -this.ball.vy / speed;
        const perpY = this.ball.vx / speed;
        this.ball.vx += perpX * this.ball.spin * dt;
        this.ball.vy += perpY * this.ball.spin * dt;
      }
    }

    // Decay spin
    this.ball.spin *= Math.pow(0.5, dt / SPIN_DECAY_TAU);

    // Advance ball
    this.ball.x += this.ball.vx * dt;
    this.ball.y += this.ball.vy * dt;

    // Trail recording
    this.trail.push({ x: this.ball.x, y: this.ball.y, age: 0 });

    // Wall collisions
    if (this.ball.y - this.ball.radius < 0) {
      this.ball.y = this.ball.radius;
      this.ball.vy *= -1;
      return 'wall';
    }
    if (this.ball.y + this.ball.radius > FIELD_HEIGHT) {
      this.ball.y = FIELD_HEIGHT - this.ball.radius;
      this.ball.vy *= -1;
      return 'wall';
    }

    // Paddle collisions
    if (this.resolvePaddle(this.p1, this.ball, 1)) return 'paddle';
    if (this.resolvePaddle(this.p2, this.ball, -1)) return 'paddle';

    // Obstacle collisions
    for (const obs of this.obstacles) {
      if (this.resolveObstacle(obs, this.ball)) return 'obstacle';
    }

    // Goal detection
    if (this.ball.x < -this.ball.radius) return 'goalP2';
    if (this.ball.x > FIELD_WIDTH + this.ball.radius) return 'goalP1';

    return null;
  }

  private resolvePaddle(paddle: Paddle, ball: Ball, sideSign: number): boolean {
    const halfW = paddle.width / 2;
    const halfH = paddle.height / 2;
    const closestX = Math.max(paddle.x - halfW, Math.min(ball.x, paddle.x + halfW));
    const closestY = Math.max(paddle.y - halfH, Math.min(ball.y, paddle.y + halfH));
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    const distSq = dx * dx + dy * dy;

    if (distSq > ball.radius * ball.radius) return false;
    // Ensure ball is approaching the paddle from the correct side
    if (sideSign === 1 && ball.vx > 0) return false;
    if (sideSign === -1 && ball.vx < 0) return false;

    // Reflection angle from contact point
    const offset = Math.max(-1, Math.min(1, (ball.y - paddle.y) / PADDLE_HALF_HEIGHT));
    const theta = offset * (55 * Math.PI / 180);
    const spec = MODE_SPECS[this.mode];
    const speed = Math.min(Math.hypot(ball.vx, ball.vy) * spec.speedMultiplier, spec.speedCap);

    ball.vx = sideSign * speed * Math.cos(theta);
    ball.vy = speed * Math.sin(theta);

    // Spin from paddle motion
    ball.spin += paddle.vy * 0.85;
    ball.spin = Math.max(-900, Math.min(900, ball.spin));

    // Push ball out of paddle
    if (sideSign === 1) {
      ball.x = paddle.x + halfW + ball.radius + 1;
    } else {
      ball.x = paddle.x - halfW - ball.radius - 1;
    }
    return true;
  }

  private resolveObstacle(obstacle: Obstacle, ball: Ball): boolean {
    const obsLeft = obstacle.x;
    const obsRight = obstacle.x + obstacle.width;
    const obsTop = obstacle.y;
    const obsBottom = obstacle.y + obstacle.height;

    // Bounding-box early-out
    if (
      ball.x + ball.radius < obsLeft ||
      ball.x - ball.radius > obsRight ||
      ball.y + ball.radius < obsTop ||
      ball.y - ball.radius > obsBottom
    ) {
      return false;
    }

    // Closest point on the rectangle
    const closestX = Math.max(obsLeft, Math.min(ball.x, obsRight));
    const closestY = Math.max(obsTop, Math.min(ball.y, obsBottom));
    const dx = ball.x - closestX;
    const dy = ball.y - closestY;
    const dist = Math.hypot(dx, dy);

    if (dist === 0) {
      // Center is inside obstacle; push left/outward
      ball.vx = -Math.abs(ball.vx);
      ball.x = obsLeft - ball.radius;
      return true;
    }

    const nx = dx / dist;
    const ny = dy / dist;
    const overlap = ball.radius - dist;

    // Push out
    ball.x += nx * overlap;
    ball.y += ny * overlap;

    // Reflect velocity about the collision normal
    const dot = ball.vx * nx + ball.vy * ny;
    ball.vx -= 2 * dot * nx;
    ball.vy -= 2 * dot * ny;

    // Preserve speed and nudge if nearly stopped
    const newSpeed = Math.hypot(ball.vx, ball.vy);
    if (newSpeed < 50) {
      ball.vx = nx * 520;
      ball.vy = ny * 520;
    }

    return true;
  }

  updateTrail(dt: number) {
    for (let i = this.trail.length - 1; i >= 0; i--) {
      this.trail[i].age += dt;
      if (this.trail[i].age > TRAIL_DURATION) {
        this.trail.splice(i, 1);
      }
    }
  }
}
