export interface Vector2 {
  x: number;
  y: number;
}

export interface PlayerState {
  id: string;
  position: Vector2;
  targetPosition: Vector2;
  direction: 'up' | 'down' | 'left' | 'right';
  isMoving: boolean;
  moveProgress: number;
  sprite: string;
  name: string;
  isInBattle: boolean;
}

export interface GameState {
  players: Map<string, PlayerState>;
  localPlayerId: string | null;
  mapData: number[][];
}

export interface InputState {
  up: boolean;
  down: boolean;
  left: boolean;
  right: boolean;
  action: boolean;
}

export interface NetworkMessage {
  type: 'player-update' | 'battle-request' | 'battle-accept' | 'chat';
  payload: any;
  timestamp: number;
}

export const TILE_SIZE = 32;
export const MOVE_SPEED = 4; // tiles per second
export const MAP_WIDTH = 20;
export const MAP_HEIGHT = 15;