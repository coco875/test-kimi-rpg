import { PlayerState, Vector2, TILE_SIZE, MOVE_SPEED } from './types.js';

export class Player {
  state: PlayerState;
  private lastUpdate: number = 0;

  constructor(id: string, x: number, y: number, isLocal: boolean = false) {
    this.state = {
      id,
      position: { x, y },
      targetPosition: { x, y },
      direction: 'down',
      isMoving: false,
      moveProgress: 0,
      sprite: isLocal ? 'red' : 'blue',
      name: isLocal ? 'You' : `Trainer ${id.substr(0, 4)}`,
      isInBattle: false
    };
  }

  update(deltaTime: number): void {
    if (this.state.isMoving) {
      this.state.moveProgress += (MOVE_SPEED * deltaTime);
      
      if (this.state.moveProgress >= 1) {
        this.state.position = { ...this.state.targetPosition };
        this.state.isMoving = false;
        this.state.moveProgress = 0;
      }
    }
  }

  move(direction: 'up' | 'down' | 'left' | 'right', mapData: number[][]): boolean {
    if (this.state.isMoving || this.state.isInBattle) return false;

    const directions = {
      up: { x: 0, y: -1 },
      down: { x: 0, y: 1 },
      left: { x: -1, y: 0 },
      right: { x: 1, y: 0 }
    };

    const dir = directions[direction];
    const newX = this.state.position.x + dir.x;
    const newY = this.state.position.y + dir.y;

    // Boundary check
    if (newX < 0 || newX >= mapData[0].length || newY < 0 || newY >= mapData.length) {
      return false;
    }

    // Collision check (1 = wall, 2 = water)
    if (mapData[newY][newX] === 1 || mapData[newY][newX] === 2) {
      return false;
    }

    this.state.direction = direction;
    this.state.targetPosition = { x: newX, y: newY };
    this.state.isMoving = true;
    this.state.moveProgress = 0;
    
    return true;
  }

  getRenderPosition(): Vector2 {
    if (!this.state.isMoving) {
      return {
        x: this.state.position.x * TILE_SIZE,
        y: this.state.position.y * TILE_SIZE
      };
    }

    const t = this.state.moveProgress;
    const startX = this.state.position.x * TILE_SIZE;
    const startY = this.state.position.y * TILE_SIZE;
    const endX = this.state.targetPosition.x * TILE_SIZE;
    const endY = this.state.targetPosition.y * TILE_SIZE;

    // Smooth interpolation
    return {
      x: startX + (endX - startX) * t,
      y: startY + (endY - startY) * t
    };
  }

  updateFromNetwork(update: Partial<PlayerState>): void {
    // For remote players, we update target and let interpolation handle the rest
    if (update.position && !this.state.isMoving) {
      this.state.targetPosition = update.position;
      this.state.isMoving = true;
      this.state.moveProgress = 0;
    }
    if (update.direction) this.state.direction = update.direction;
  }
}