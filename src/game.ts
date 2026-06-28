import { FIELD_WIDTH, FIELD_HEIGHT, COLORS, type Ball, type Paddle, type Obstacle, type Mode, type GameStateType } from './types';
import { InputHandler } from './input';
import { PhysicsEngine, type CollisionEvent } from './physics';
import { Renderer } from './renderer';
import { AudioSystem } from './audio';
import { AIController } from './ai';

const WINNING_SCORE = 11;
const COUNTDOWN_DURATION = 1.0;

type Winner = 'p1' | 'p2' | 'human' | 'cpu';

export class Game {
  private canvas: HTMLCanvasElement;
  private input: InputHandler;
  private renderer: Renderer;
  private audio: AudioSystem;
  private physics: PhysicsEngine;
  private ai: AIController;

  private state: GameStateType | 'countdown' = 'title';
  private prevState: GameStateType | 'countdown' = 'title';
  private mode: Mode = 'solo';

  private menuIndex = 0;
  private pauseIndex = 0;
  private matchOverIndex = 0;
  private lastTime = performance.now();

  private countdown = COUNTDOWN_DURATION;
  private serveToward: 'left' | 'right' = 'left';

  private p1: Paddle;
  private p2: Paddle;
  private ball: Ball;
  private obstacles: Obstacle[];

  private audioUnlocked = false;

  constructor() {
    this.canvas = document.getElementById('game-canvas') as HTMLCanvasElement;
    if (!this.canvas) throw new Error('Canvas not found');

    this.obstacles = [
      { x: 480, y: 150, width: 20, height: 140 },
      { x: 780, y: 430, width: 20, height: 140 },
    ];

    this.p1 = {
      x: 56,
      y: FIELD_HEIGHT / 2,
      width: 16,
      height: 110,
      vy: 0,
      color: COLORS.playerOne,
      score: 0,
      isHuman: true,
    };
    this.p2 = {
      x: 1224,
      y: FIELD_HEIGHT / 2,
      width: 16,
      height: 110,
      vy: 0,
      color: COLORS.playerTwo,
      score: 0,
      isHuman: false,
    };
    this.ball = {
      x: FIELD_WIDTH / 2,
      y: FIELD_HEIGHT / 2,
      vx: 0,
      vy: 0,
      radius: 11,
      spin: 0,
    };

    this.input = new InputHandler();
    this.renderer = new Renderer(this.canvas);
    this.audio = new AudioSystem();
    this.physics = new PhysicsEngine(this.p1, this.p2, this.ball, this.obstacles);
    this.ai = new AIController();

    this.renderer.drawTitle(this.menuIndex);
    requestAnimationFrame(this.loop);
  }

  private unlockAudio() {
    if (!this.audioUnlocked) {
      this.audio.unlock();
      this.audioUnlocked = true;
    }
  }

  private loop = () => {
    const now = performance.now();
    const dt = Math.min((now - this.lastTime) / 1000, 0.05);
    this.lastTime = now;

    this.update(dt);
    this.render();
    this.physics.updateTrail(dt);
    this.input.clearPressed();

    requestAnimationFrame(this.loop);
  };

  private update(dt: number) {
    this.handleInput();

    if (this.state === 'playing') {
      this.updateMatch(dt);
    } else if (this.state === 'countdown') {
      this.countdown -= dt;
      if (this.countdown <= 0) {
        this.countdown = 0;
        this.state = 'playing';
        this.prevState = 'playing';
      }
    }
  }

  private handleInput() {
    switch (this.state) {
      case 'title': {
        let moved = false;
        if (this.input.consume('up1') || this.input.consume('up2')) {
          this.menuIndex = (this.menuIndex + 2) % 3;
          moved = true;
        }
        if (this.input.consume('down1') || this.input.consume('down2')) {
          this.menuIndex = (this.menuIndex + 1) % 3;
          moved = true;
        }
        if (moved) {
          this.unlockAudio();
          this.audio.playMenuSelect();
        }
        if (this.input.consume('select')) {
          this.unlockAudio();
          this.audio.playMenuConfirm();
          if (this.menuIndex === 2) {
            this.state = 'howToPlay';
          } else {
            const mode = this.menuIndex === 0 ? 'solo' : 'versus';
            this.startMatch(mode);
          }
        }
        break;
      }
      case 'howToPlay': {
        if (this.input.consume('select') || this.input.consume('back')) {
          this.unlockAudio();
          this.audio.playMenuConfirm();
          this.state = 'title';
        }
        break;
      }
      case 'countdown': {
        if (this.input.consume('back')) {
          this.unlockAudio();
          this.prevState = 'countdown';
          this.state = 'paused';
          this.pauseIndex = 0;
        }
        if (this.input.consume('mute')) {
          this.audio.toggleMute();
        }
        break;
      }
      case 'playing': {
        if (this.input.consume('back')) {
          this.unlockAudio();
          this.prevState = 'playing';
          this.state = 'paused';
          this.pauseIndex = 0;
        }
        if (this.input.consume('mute')) {
          this.audio.toggleMute();
        }
        break;
      }
      case 'paused': {
        let moved = false;
        if (this.input.consume('up1') || this.input.consume('up2')) {
          this.pauseIndex = (this.pauseIndex + 2) % 3;
          moved = true;
        }
        if (this.input.consume('down1') || this.input.consume('down2')) {
          this.pauseIndex = (this.pauseIndex + 1) % 3;
          moved = true;
        }
        if (moved) {
          this.unlockAudio();
          this.audio.playMenuSelect();
        }
        if (this.input.consume('mute')) {
          this.audio.toggleMute();
        }
        if (this.input.consume('select')) {
          this.unlockAudio();
          this.audio.playMenuConfirm();
          if (this.pauseIndex === 0) {
            this.state = this.prevState;
          } else if (this.pauseIndex === 1) {
            this.startMatch(this.mode);
          } else {
            this.state = 'title';
            this.menuIndex = 0;
          }
        }
        if (this.input.consume('back')) {
          this.unlockAudio();
          this.state = this.prevState;
        }
        break;
      }
      case 'matchOver': {
        let moved = false;
        if (this.input.consume('up1') || this.input.consume('up2')) {
          this.matchOverIndex = (this.matchOverIndex + 1) % 2;
          moved = true;
        }
        if (this.input.consume('down1') || this.input.consume('down2')) {
          this.matchOverIndex = (this.matchOverIndex + 1) % 2;
          moved = true;
        }
        if (moved) {
          this.unlockAudio();
          this.audio.playMenuSelect();
        }
        if (this.input.consume('select')) {
          this.unlockAudio();
          this.audio.playMenuConfirm();
          if (this.matchOverIndex === 0) {
            this.startMatch(this.mode);
          } else {
            this.state = 'title';
            this.menuIndex = 0;
          }
        }
        break;
      }
    }
  }

  private startMatch(mode: Mode) {
    this.mode = mode;
    this.physics.mode = mode;
    this.p1.score = 0;
    this.p2.score = 0;
    this.physics.resetPaddles();
    this.serveToward = 'left';
    this.state = 'countdown';
    this.prevState = 'countdown';
    this.countdown = COUNTDOWN_DURATION;
    this.physics.resetBall(this.serveToward);
    this.p1.isHuman = true;
    this.p2.isHuman = mode === 'versus';
  }

  private updateMatch(dt: number) {
    if (!this.ball.vx && !this.ball.vy) return;

    const up1 = this.input.isDown('up1');
    const down1 = this.input.isDown('down1');
    const up2 = this.mode === 'versus' ? this.input.isDown('up2') : false;
    const down2 = this.mode === 'versus' ? this.input.isDown('down2') : false;

    this.physics.updatePaddleV1(dt, up1, down1);
    this.physics.updatePaddleV2(dt, up2, down2);

    let aiControl: { up: boolean; down: boolean } | null = null;
    if (this.mode === 'solo') {
      aiControl = this.ai.update(dt, this.ball.x, this.ball.y, this.ball.vx, this.p2.y);
    }

    const events = this.physics.step(dt, aiControl);
    this.handleCollisionSounds(events);

    if (this.ball.x < -this.ball.radius) {
      this.scorePoint('p1');
      return;
    }
    if (this.ball.x > FIELD_WIDTH + this.ball.radius) {
      this.scorePoint('p2');
      return;
    }
  }

  private handleCollisionSounds(events: CollisionEvent[]) {
    let paddleHit = false;
    let wallHit = false;
    let obstacleHit = false;
    for (const e of events) {
      if (e === 'paddle') paddleHit = true;
      else if (e === 'wall') wallHit = true;
      else if (e === 'obstacle') obstacleHit = true;
    }
    if (paddleHit) this.audio.playPaddleHit();
    if (obstacleHit) this.audio.playObstacleBounce();
    if (!paddleHit && !obstacleHit && wallHit) this.audio.playWallBounce();
  }

  private scorePoint(scorer: 'p1' | 'p2') {
    this.audio.playScore();
    if (scorer === 'p1') this.p1.score++;
    else this.p2.score++;

    if (this.checkWin()) {
      this.state = 'matchOver';
      this.matchOverIndex = 0;
      return;
    }

    this.serveToward = scorer === 'p1' ? 'right' : 'left';
    this.physics.resetPaddles();
    this.state = 'countdown';
    this.prevState = 'countdown';
    this.countdown = COUNTDOWN_DURATION;
    this.physics.resetBall(this.serveToward);
  }

  private checkWin(): boolean {
    if (this.p1.score >= WINNING_SCORE && this.p1.score - this.p2.score >= 2) return true;
    if (this.p2.score >= WINNING_SCORE && this.p2.score - this.p1.score >= 2) return true;
    return false;
  }

  private computeWinner(): Winner {
    return this.p1.score > this.p2.score
      ? this.mode === 'solo' ? 'human' : 'p1'
      : this.mode === 'solo' ? 'cpu' : 'p2';
  }

  private render() {
    switch (this.state) {
      case 'title':
        this.renderer.drawTitle(this.menuIndex);
        break;
      case 'howToPlay':
        this.renderer.drawHowToPlay();
        break;
      case 'countdown':
        this.renderer.drawCountdown(
          this.countdown,
          this.p1,
          this.p2,
          this.ball,
          this.obstacles,
          this.mode,
          this.p1.score,
          this.p2.score,
          this.audio.isMuted()
        );
        break;
      case 'playing':
      case 'paused':
        this.renderer.drawField(
          this.p1,
          this.p2,
          this.ball,
          this.obstacles,
          this.physics.trail,
          this.mode,
          this.p1.score,
          this.p2.score,
          this.audio.isMuted()
        );
        if (this.state === 'paused') {
          this.renderer.drawPause(this.pauseIndex);
        }
        break;
      case 'matchOver':
        this.renderer.drawMatchOver(this.computeWinner(), this.p1.score, this.p2.score, this.matchOverIndex);
        break;
    }
  }
}
