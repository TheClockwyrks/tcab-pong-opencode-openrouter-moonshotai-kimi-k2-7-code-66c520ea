import { FIELD_WIDTH, FIELD_HEIGHT, COLORS, type Ball, type Paddle, type Obstacle, type TrailPoint, type Mode } from './types';

const FONT = 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, "Liberation Mono", "Courier New", monospace';

export class Renderer {
  private ctx: CanvasRenderingContext2D;

  constructor(private canvas: HTMLCanvasElement) {
    const ctx = canvas.getContext('2d');
    if (!ctx) throw new Error('Could not create 2D context');
    this.ctx = ctx;
    this.resize();
    window.addEventListener('resize', this.resize);
  }

  destroy() {
    window.removeEventListener('resize', this.resize);
  }

  private resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    this.canvas.width = Math.floor(window.innerWidth * dpr);
    this.canvas.height = Math.floor(window.innerHeight * dpr);
    // CSS size handled by styles
  };

  private getScale(): { scale: number; offsetX: number; offsetY: number } {
    const aspect = FIELD_WIDTH / FIELD_HEIGHT;
    const windowAspect = window.innerWidth / window.innerHeight;
    let scale: number;
    let offsetX = 0;
    let offsetY = 0;
    if (windowAspect > aspect) {
      scale = window.innerHeight / FIELD_HEIGHT;
      offsetX = (window.innerWidth - FIELD_WIDTH * scale) / 2;
    } else {
      scale = window.innerWidth / FIELD_WIDTH;
      offsetY = (window.innerHeight - FIELD_HEIGHT * scale) / 2;
    }
    return { scale, offsetX, offsetY };
  }

  private screenX(x: number, scale: number, offsetX: number): number {
    return offsetX + x * scale;
  }

  private screenY(y: number, scale: number, offsetY: number): number {
    return offsetY + y * scale;
  }

  private clear() {
    const { ctx } = this;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.fillStyle = COLORS.fieldBg;
    ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }

  drawField(
    p1: Paddle,
    p2: Paddle,
    ball: Ball,
    obstacles: Obstacle[],
    trail: TrailPoint[],
    modeLabel: string,
    p1Score: number,
    p2Score: number,
    muted = false
  ) {
    this.clear();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Field background
    ctx.fillStyle = COLORS.fieldBg;
    ctx.fillRect(offsetX, offsetY, FIELD_WIDTH * scale, FIELD_HEIGHT * scale);

    // Center net
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([12 * scale, 16 * scale]);
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 2 * scale;
    const netX = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    ctx.moveTo(netX, this.screenY(0, scale, offsetY));
    ctx.lineTo(netX, this.screenY(FIELD_HEIGHT, scale, offsetY));
    ctx.stroke();
    ctx.restore();

    // Obstacles
    for (const obs of obstacles) {
      this.drawRoundedRect(obs.x, obs.y, obs.width, obs.height, 8, COLORS.obstacles, scale, offsetX, offsetY, true);
    }

    // Trail
    if (trail.length > 1) {
      ctx.save();
      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      for (let i = 0; i < trail.length - 1; i++) {
        const t0 = trail[i];
        const t1 = trail[i + 1];
        const ageRatio = Math.max(0, Math.min(1, t1.age / 0.15));
        const alpha = (1 - ageRatio) * 0.85;
        const width = (1 - ageRatio) * ball.radius * 2.2 * scale;
        ctx.strokeStyle = `${COLORS.ball}${Math.floor(alpha * 255).toString(16).padStart(2, '0')}`;
        ctx.lineWidth = Math.max(1, width);
        ctx.beginPath();
        ctx.moveTo(this.screenX(t0.x, scale, offsetX), this.screenY(t0.y, scale, offsetY));
        ctx.lineTo(this.screenX(t1.x, scale, offsetX), this.screenY(t1.y, scale, offsetY));
        ctx.stroke();
      }
      ctx.restore();
    }

    // Paddles
    this.drawRoundedRect(p1.x - p1.width / 2, p1.y - p1.height / 2, p1.width, p1.height, 8, p1.color, scale, offsetX, offsetY, true);
    this.drawRoundedRect(p2.x - p2.width / 2, p2.y - p2.height / 2, p2.width, p2.height, 8, p2.color, scale, offsetX, offsetY, true);

    // Ball
    const ballScreenX = this.screenX(ball.x, scale, offsetX);
    const ballScreenY = this.screenY(ball.y, scale, offsetY);
    const ballScreenR = ball.radius * scale;
    ctx.save();
    ctx.shadowBlur = 18 * scale;
    ctx.shadowColor = COLORS.ball;
    ctx.fillStyle = COLORS.ball;
    ctx.beginPath();
    ctx.arc(ballScreenX, ballScreenY, ballScreenR, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Scores
    ctx.fillStyle = COLORS.primaryText;
    ctx.font = `bold ${76 * scale}px ${FONT}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'top';
    ctx.fillText(String(p1Score).padStart(2, '0'), this.screenX(520, scale, offsetX), this.screenY(40, scale, offsetY));
    ctx.fillText(String(p2Score).padStart(2, '0'), this.screenX(760, scale, offsetX), this.screenY(40, scale, offsetY));

    // Mode label
    ctx.fillStyle = COLORS.secondaryText;
    ctx.font = `${18 * scale}px ${FONT}`;
    ctx.textAlign = 'left';
    ctx.textBaseline = 'top';
    ctx.fillText(modeLabel.toUpperCase(), this.screenX(40, scale, offsetX), this.screenY(30, scale, offsetY));

    if (muted) {
      ctx.textAlign = 'right';
      ctx.fillText('MUTED', this.screenX(1240, scale, offsetX), this.screenY(30, scale, offsetY));
    }
  }

  private drawRoundedRect(
    x: number,
    y: number,
    width: number,
    height: number,
    radius: number,
    color: string,
    scale: number,
    offsetX: number,
    offsetY: number,
    glow: boolean
  ) {
    const { ctx } = this;
    const sx = this.screenX(x, scale, offsetX);
    const sy = this.screenY(y, scale, offsetY);
    const sw = width * scale;
    const sh = height * scale;
    const sr = Math.min(radius * scale, sw / 2, sh / 2);

    ctx.save();
    if (glow) {
      ctx.shadowBlur = 20 * scale;
      ctx.shadowColor = color;
    }
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.roundRect(sx, sy, sw, sh, sr);
    ctx.fill();
    ctx.restore();
  }

  drawTitle(selectedIndex: number) {
    this.clear();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    // Dim field furniture behind the menu
    this.drawFieldBackground(scale, offsetX, offsetY);

    const cx = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    const cy = this.screenY(FIELD_HEIGHT / 2, scale, offsetY);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    // Title
    ctx.save();
    ctx.fillStyle = COLORS.playerOne;
    ctx.shadowBlur = 40 * scale;
    ctx.shadowColor = COLORS.playerOne;
    ctx.font = `bold ${120 * scale}px ${FONT}`;
    ctx.fillText('CAROM', cx, cy - 120 * scale);
    ctx.restore();

    // Tagline
    const spacedTagline = 'NEON PADDLE DUEL'.split('').join(' ');
    ctx.fillStyle = COLORS.secondaryText;
    ctx.font = `${24 * scale}px ${FONT}`;
    ctx.fillText(spacedTagline, cx, cy - 45 * scale);

    // Menu
    const items = ['SOLO', 'VERSUS', 'HOW TO PLAY'];
    ctx.font = `${32 * scale}px ${FONT}`;
    for (let i = 0; i < items.length; i++) {
      const isSelected = i === selectedIndex;
      ctx.fillStyle = isSelected ? COLORS.playerOne : COLORS.secondaryText;
      if (isSelected) {
        ctx.shadowBlur = 20 * scale;
        ctx.shadowColor = COLORS.playerOne;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillText(items[i], cx, cy + 30 * scale + i * 55 * scale);

      if (isSelected) {
        ctx.fillStyle = COLORS.playerOne;
        ctx.beginPath();
        ctx.moveTo(cx - 140 * scale, cy + 30 * scale + i * 55 * scale);
        ctx.lineTo(cx - 150 * scale, cy + 22 * scale + i * 55 * scale);
        ctx.lineTo(cx - 150 * scale, cy + 38 * scale + i * 55 * scale);
        ctx.fill();
        ctx.beginPath();
        ctx.moveTo(cx + 140 * scale, cy + 30 * scale + i * 55 * scale);
        ctx.lineTo(cx + 150 * scale, cy + 22 * scale + i * 55 * scale);
        ctx.lineTo(cx + 150 * scale, cy + 38 * scale + i * 55 * scale);
        ctx.fill();
      }
    }
    ctx.shadowBlur = 0;

    // Hint
    ctx.fillStyle = COLORS.secondaryText;
    ctx.font = `${14 * scale}px ${FONT}`;
    ctx.fillText('▲ ▼ MOVE          ENTER SELECT', cx, cy + 230 * scale);
  }

  drawHowToPlay() {
    this.clear();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.drawFieldBackground(scale, offsetX, offsetY);

    const cx = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    const cy = this.screenY(FIELD_HEIGHT / 2, scale, offsetY);

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = COLORS.primaryText;
    ctx.font = `bold ${48 * scale}px ${FONT}`;
    ctx.fillText('HOW TO PLAY', cx, cy - 180 * scale);

    ctx.fillStyle = COLORS.secondaryText;
    ctx.font = `${20 * scale}px ${FONT}`;
    const lines = [
      'Move your paddle up and down to block the ball.',
      'Hit the ball with a moving paddle to add spin.',
      'Spin curves the ball around obstacles.',
      'Score by sending the ball past your opponent.',
      'First to 11 points wins (must lead by 2).',
      '',
      'SOLO:  W/S  or  ↑/↓',
      'VERSUS:  P1 W/S  |  P2 ↑/↓',
      'Pause: Esc or P',
      '',
      'Press ENTER to return to menu.'
    ];
    for (let i = 0; i < lines.length; i++) {
      ctx.fillText(lines[i], cx, cy - 90 * scale + i * 34 * scale);
    }
  }

  drawPause(menuIndex: number) {
    // The caller has already drawn the frozen field; just overlay the menu.
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    const cy = this.screenY(FIELD_HEIGHT / 2, scale, offsetY);

    // Backdrop
    ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
    ctx.beginPath();
    ctx.roundRect(cx - 260 * scale, cy - 220 * scale, 520 * scale, 440 * scale, 16 * scale);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.primaryText;
    ctx.font = `bold ${48 * scale}px ${FONT}`;
    ctx.fillText('PAUSED', cx, cy - 140 * scale);

    const items = ['RESUME', 'RESTART', 'QUIT TO MENU'];
    ctx.font = `${28 * scale}px ${FONT}`;
    for (let i = 0; i < items.length; i++) {
      ctx.fillStyle = i === menuIndex ? COLORS.playerOne : COLORS.secondaryText;
      if (i === menuIndex) {
        ctx.shadowBlur = 20 * scale;
        ctx.shadowColor = COLORS.playerOne;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillText(items[i], cx, cy - 30 * scale + i * 60 * scale);
    }
    ctx.shadowBlur = 0;
  }

  drawMatchOver(winner: 'p1' | 'p2' | 'human' | 'cpu', p1Score: number, p2Score: number, menuIndex: number) {
    this.clear();
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    this.drawFieldBackground(scale, offsetX, offsetY);

    const cx = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    const cy = this.screenY(FIELD_HEIGHT / 2, scale, offsetY);

    // Backdrop
    ctx.fillStyle = 'rgba(11, 14, 20, 0.9)';
    ctx.beginPath();
    ctx.roundRect(cx - 280 * scale, cy - 230 * scale, 560 * scale, 460 * scale, 16 * scale);
    ctx.fill();

    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = COLORS.secondaryText;
    ctx.font = `${18 * scale}px ${FONT}`;
    ctx.fillText('MATCH OVER', cx, cy - 170 * scale);

    const titleText = winner === 'p1' || winner === 'human' ? 'PLAYER ONE WINS' : 'PLAYER TWO WINS';
    ctx.save();
    ctx.fillStyle = COLORS.playerOne;
    ctx.shadowBlur = 30 * scale;
    ctx.shadowColor = COLORS.playerOne;
    ctx.font = `bold ${56 * scale}px ${FONT}`;
    ctx.fillText(titleText, cx, cy - 90 * scale);
    ctx.restore();

    ctx.fillStyle = COLORS.primaryText;
    ctx.font = `bold ${48 * scale}px ${FONT}`;
    ctx.fillText(`${p1Score}  —  ${p2Score}`, cx, cy - 5 * scale);

    const items = ['PLAY AGAIN', 'MENU'];
    ctx.font = `${32 * scale}px ${FONT}`;
    for (let i = 0; i < items.length; i++) {
      ctx.fillStyle = i === menuIndex ? COLORS.playerOne : COLORS.secondaryText;
      if (i === menuIndex) {
        ctx.shadowBlur = 20 * scale;
        ctx.shadowColor = COLORS.playerOne;
      } else {
        ctx.shadowBlur = 0;
      }
      ctx.fillText(items[i], cx, cy + 80 * scale + i * 60 * scale);
    }
    ctx.shadowBlur = 0;
  }

  drawCountdown(
    countdown: number,
    p1: Paddle,
    p2: Paddle,
    ball: Ball,
    obstacles: Obstacle[],
    modeLabel: string,
    p1Score: number,
    p2Score: number,
    muted = false
  ) {
    // Draw field first so the countdown number is overlaid.
    this.drawField(p1, p2, ball, obstacles, [], modeLabel, p1Score, p2Score, muted);

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const { scale, offsetX, offsetY } = this.getScale();
    const { ctx } = this;

    // Number overlay
    const cx = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    const cy = this.screenY(FIELD_HEIGHT / 2, scale, offsetY);
    const displayNumber = Math.max(1, Math.ceil(countdown));

    ctx.save();
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = COLORS.primaryText;
    ctx.shadowBlur = 30 * scale;
    ctx.shadowColor = COLORS.primaryText;
    ctx.font = `bold ${120 * scale}px ${FONT}`;
    ctx.fillText(String(displayNumber), cx, cy);
    ctx.restore();
  }

  private drawFieldBackground(scale: number, offsetX: number, offsetY: number) {
    const { ctx } = this;

    // Field background
    ctx.fillStyle = COLORS.fieldBg;
    ctx.fillRect(offsetX, offsetY, FIELD_WIDTH * scale, FIELD_HEIGHT * scale);

    // Center net (dimmed)
    ctx.save();
    ctx.beginPath();
    ctx.setLineDash([12 * scale, 16 * scale]);
    ctx.strokeStyle = COLORS.net;
    ctx.lineWidth = 2 * scale;
    const netX = this.screenX(FIELD_WIDTH / 2, scale, offsetX);
    ctx.moveTo(netX, this.screenY(0, scale, offsetY));
    ctx.lineTo(netX, this.screenY(FIELD_HEIGHT, scale, offsetY));
    ctx.stroke();
    ctx.restore();

    // Dim paddles and obstacles
    ctx.save();
    ctx.globalAlpha = 0.25;
    this.drawRoundedRect(48, 360 - 55, 16, 110, 8, COLORS.playerOne, scale, offsetX, offsetY, true);
    this.drawRoundedRect(1216, 360 - 55, 16, 110, 8, COLORS.playerTwo, scale, offsetX, offsetY, true);
    this.drawRoundedRect(480, 150, 20, 140, 8, COLORS.obstacles, scale, offsetX, offsetY, true);
    this.drawRoundedRect(780, 430, 20, 140, 8, COLORS.obstacles, scale, offsetX, offsetY, true);
    ctx.restore();
  }
}
