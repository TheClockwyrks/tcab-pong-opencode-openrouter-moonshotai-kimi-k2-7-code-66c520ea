export const FIELD_WIDTH = 1280;
export const FIELD_HEIGHT = 720;

export const COLORS = {
  fieldBg: '#0b0e14',
  playerOne: '#3ae7c4',
  playerTwo: '#ff5c8a',
  ball: '#f2f5f7',
  obstacles: '#ffb454',
  net: '#243044',
  primaryText: '#e6edf3',
  secondaryText: '#8a94a6',
} as const;

export type Mode = 'solo' | 'versus';

export interface Paddle {
  x: number;
  y: number; // center y
  vy: number;
  width: number;
  height: number;
  color: string;
  score: number;
  isHuman: boolean;
}

export interface Ball {
  x: number;
  y: number;
  vx: number;
  vy: number;
  radius: number;
  spin: number;
}

export interface Obstacle {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TrailPoint {
  x: number;
  y: number;
  age: number;
}

export type GameStateType = 'title' | 'howToPlay' | 'countdown' | 'playing' | 'paused' | 'matchOver';

export interface GameModeSpec {
  speedMultiplier: number;
  speedCap: number;
}

export const MODE_SPECS: Record<Mode, GameModeSpec> = {
  solo: { speedMultiplier: 1.04, speedCap: 980 },
  versus: { speedMultiplier: 1.04, speedCap: 980 },
};
