import { Player } from './Player.js';
import { TILE_SIZE, MAP_WIDTH, MAP_HEIGHT } from './types.js';

export class Renderer {
  private canvas: HTMLCanvasElement;
  private ctx: CanvasRenderingContext2D;
  private tileImages: Map<string, HTMLImageElement> = new Map();
  private spritesheet: HTMLImageElement | null = null;

  constructor(canvasId: string) {
    this.canvas = document.getElementById(canvasId) as HTMLCanvasElement;
    this.ctx = this.canvas.getContext('2d')!;
    this.canvas.width = MAP_WIDTH * TILE_SIZE;
    this.canvas.height = MAP_HEIGHT * TILE_SIZE;
    
    // Disable smoothing for pixel-art look
    this.ctx.imageSmoothingEnabled = false;
    
    this.loadAssets();
  }

  private loadAssets(): void {
    // In a real game, load actual sprite sheets
    // For now, we'll use canvas-generated sprites
  }

  render(mapData: number[][], players: Map<string, Player>, localId: string): void {
    // Clear
    this.ctx.fillStyle = '#87CEEB'; // Sky blue background
    this.ctx.fillRect(0, 0, this.canvas.width, this.canvas.height);

    // Render map
    this.renderMap(mapData);

    // Render players sorted by Y for depth
    const playerList = Array.from(players.values()).sort((a, b) => {
      return a.state.position.y - b.state.position.y;
    });

    playerList.forEach(player => {
      this.renderPlayer(player, player.state.id === localId);
    });
  }

  private renderMap(mapData: number[][]): void {
    for (let y = 0; y < mapData.length; y++) {
      for (let x = 0; x < mapData[y].length; x++) {
        const tile = mapData[y][x];
        const px = x * TILE_SIZE;
        const py = y * TILE_SIZE;

        switch (tile) {
          case 0: // Grass
            this.ctx.fillStyle = '#7CFC00';
            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            this.ctx.fillStyle = '#32CD32';
            this.ctx.fillRect(px + 4, py + 20, 4, 8);
            this.ctx.fillRect(px + 20, py + 16, 4, 8);
            break;
          case 1: // Wall/Obstacle
            this.ctx.fillStyle = '#8B4513';
            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            this.ctx.fillStyle = '#A0522D';
            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE - 4);
            break;
          case 2: // Water
            this.ctx.fillStyle = '#4682B4';
            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            this.ctx.fillStyle = '#87CEEB';
            this.ctx.fillRect(px + 4, py + 8, 8, 4);
            break;
          case 3: // Path
            this.ctx.fillStyle = '#D2691E';
            this.ctx.fillRect(px, py, TILE_SIZE, TILE_SIZE);
            break;
        }

        // Grid lines (subtle)
        this.ctx.strokeStyle = 'rgba(0,0,0,0.1)';
        this.ctx.strokeRect(px, py, TILE_SIZE, TILE_SIZE);
      }
    }
  }

  private renderPlayer(player: Player, isLocal: boolean): void {
    const pos = player.getRenderPosition();
    const x = pos.x;
    const y = pos.y;

    // Shadow
    this.ctx.fillStyle = 'rgba(0,0,0,0.3)';
    this.ctx.beginPath();
    this.ctx.ellipse(x + 16, y + 28, 10, 4, 0, 0, Math.PI * 2);
    this.ctx.fill();

    // Character body (Gen 4/5 style chibi proportions)
    const bobOffset = player.state.isMoving ? 
      Math.sin(player.state.moveProgress * Math.PI * 4) * 2 : 0;

    // Body color
    this.ctx.fillStyle = isLocal ? '#FF6B6B' : '#4ECDC4';
    
    // Head
    this.ctx.fillRect(x + 8, y + 4 + bobOffset, 16, 14);
    
    // Body
    this.ctx.fillRect(x + 6, y + 18, 20, 12);
    
    // Direction indicator (hat/eyes)
    this.ctx.fillStyle = '#FFF';
    if (player.state.direction === 'down') {
      this.ctx.fillRect(x + 10, y + 10 + bobOffset, 4, 4);
      this.ctx.fillRect(x + 18, y + 10 + bobOffset, 4, 4);
    } else if (player.state.direction === 'up') {
      // Back of head - no eyes
    } else if (player.state.direction === 'left') {
      this.ctx.fillRect(x + 10, y + 10 + bobOffset, 4, 4);
    } else if (player.state.direction === 'right') {
      this.ctx.fillRect(x + 18, y + 10 + bobOffset, 4, 4);
    }

    // Name tag
    this.ctx.fillStyle = 'rgba(0,0,0,0.6)';
    this.ctx.font = '10px Arial';
    const textWidth = this.ctx.measureText(player.state.name).width;
    this.ctx.fillRect(x + 16 - textWidth/2 - 2, y - 12, textWidth + 4, 12);
    this.ctx.fillStyle = '#FFF';
    this.ctx.textAlign = 'center';
    this.ctx.fillText(player.state.name, x + 16, y - 3);

    // Battle indicator
    if (player.state.isInBattle) {
      this.ctx.fillStyle = '#FFD700';
      this.ctx.beginPath();
      this.ctx.arc(x + 24, y - 8, 4, 0, Math.PI * 2);
      this.ctx.fill();
    }
  }
}