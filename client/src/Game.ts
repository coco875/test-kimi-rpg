import { NetworkManager } from './NetworkManager.js';
import { Renderer } from './Renderer.js';
import { Player } from './Player.js';
import { InputState, PlayerState, NetworkMessage, MAP_WIDTH, MAP_HEIGHT } from './types.js';

export class Game {
  private network: NetworkManager;
  private renderer: Renderer;
  private players: Map<string, Player> = new Map();
  private localPlayerId: string | null = null;
  private lastTime: number = 0;
  private input: InputState = {
    up: false, down: false, left: false, right: false, action: false
  };
  private keysPressed: Set<string> = new Set();
  
  private mapData: number[][] = [
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1],
    [1,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,1],
    [1,0,1,1,1,0,0,1,0,1,1,1,0,1,0,1,1,1,0,1],
    [1,0,1,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,1],
    [1,0,1,0,1,1,1,3,3,1,0,1,1,1,1,1,0,1,0,1],
    [1,0,0,0,0,0,0,3,3,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,0,1,1,3,3,1,1,0,1,1,1,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1],
    [1,0,1,1,1,1,0,1,1,0,1,1,1,1,0,1,1,1,0,1],
    [1,0,0,0,0,1,0,1,0,0,0,0,0,1,0,0,0,1,0,1],
    [1,1,1,1,0,1,0,1,0,1,1,1,0,1,0,1,0,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1],
    [1,0,1,1,1,1,1,1,1,1,1,1,1,1,0,1,1,1,0,1],
    [1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1],
    [1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1,1]
  ];

  constructor(roomId: string) {
    this.renderer = new Renderer('gameCanvas');
    this.network = new NetworkManager(
      roomId,
      this.handlePlayerUpdate.bind(this),
      this.handlePeerConnected.bind(this),
      this.handlePeerDisconnected.bind(this)
    );

    this.setupInput();
    requestAnimationFrame(this.gameLoop.bind(this));
  }

  private setupInput(): void {
    window.addEventListener('keydown', (e) => {
      this.keysPressed.add(e.key);
      this.updateInputState();
      
      // Prevent scrolling with arrow keys
      if(['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) {
        e.preventDefault();
      }
    });

    window.addEventListener('keyup', (e) => {
      this.keysPressed.delete(e.key);
      this.updateInputState();
    });
  }

  private updateInputState(): void {
    this.input = {
      up: this.keysPressed.has('ArrowUp') || this.keysPressed.has('w'),
      down: this.keysPressed.has('ArrowDown') || this.keysPressed.has('s'),
      left: this.keysPressed.has('ArrowLeft') || this.keysPressed.has('a'),
      right: this.keysPressed.has('ArrowRight') || this.keysPressed.has('d'),
      action: this.keysPressed.has(' ') || this.keysPressed.has('Enter')
    };
  }

  private gameLoop(timestamp: number): void {
    const deltaTime = (timestamp - this.lastTime) / 1000;
    this.lastTime = timestamp;

    this.update(deltaTime);
    this.render();

    requestAnimationFrame(this.gameLoop.bind(this));
  }

  private update(deltaTime: number): void {
    // Check if local player exists yet
    const localId = this.network.getLocalId();
    if (!localId) return;

    if (!this.localPlayerId) {
      this.localPlayerId = localId;
      const startPos = this.findFreePosition();
      const player = new Player(localId, startPos.x, startPos.y, true);
      this.players.set(localId, player);
    }

    const localPlayer = this.players.get(localId)!;
    const prevState = { ...localPlayer.state };

    // Handle input
    let moved = false;
    if (this.input.up) moved = localPlayer.move('up', this.mapData);
    else if (this.input.down) moved = localPlayer.move('down', this.mapData);
    else if (this.input.left) moved = localPlayer.move('left', this.mapData);
    else if (this.input.right) moved = localPlayer.move('right', this.mapData);

    // Update all players
    this.players.forEach(player => player.update(deltaTime));

    // Broadcast update if moved or direction changed
    if (moved || prevState.direction !== localPlayer.state.direction) {
      this.broadcastPlayerUpdate(localPlayer.state);
    }

    // Check for encounters with other players
    if (this.input.action) {
      this.checkPlayerInteraction(localPlayer);
    }
  }

  private findFreePosition(): { x: number; y: number } {
    while (true) {
      const x = Math.floor(Math.random() * MAP_WIDTH);
      const y = Math.floor(Math.random() * MAP_HEIGHT);
      if (this.mapData[y][x] === 0 || this.mapData[y][x] === 3) {
        return { x, y };
      }
    }
  }

  private broadcastPlayerUpdate(state: PlayerState): void {
    const message: NetworkMessage = {
      type: 'player-update',
      payload: {
        position: state.position,
        targetPosition: state.targetPosition,
        direction: state.direction,
        isMoving: state.isMoving,
        moveProgress: state.moveProgress
      },
      timestamp: Date.now()
    };
    this.network.broadcast(message);
  }

  private handlePlayerUpdate(peerId: string, update: Partial<PlayerState>): void {
    let player = this.players.get(peerId);
    if (!player) {
      player = new Player(peerId, 0, 0);
      this.players.set(peerId, player);
    }
    player.updateFromNetwork(update);
  }

  private handlePeerConnected(peerId: string): void {
    console.log('Peer connected:', peerId);
    // Send current state to new peer
    if (this.localPlayerId) {
      const localPlayer = this.players.get(this.localPlayerId);
      if (localPlayer) {
        this.broadcastPlayerUpdate(localPlayer.state);
      }
    }
  }

  private handlePeerDisconnected(peerId: string): void {
    this.players.delete(peerId);
  }

  private checkPlayerInteraction(localPlayer: Player): void {
    // Check if facing another player
    const facingX = localPlayer.state.position.x + 
      (localPlayer.state.direction === 'left' ? -1 : localPlayer.state.direction === 'right' ? 1 : 0);
    const facingY = localPlayer.state.position.y + 
      (localPlayer.state.direction === 'up' ? -1 : localPlayer.state.direction === 'down' ? 1 : 0);

    this.players.forEach((player, id) => {
      if (id !== this.localPlayerId) {
        if (player.state.position.x === facingX && player.state.position.y === facingY) {
          console.log('Facing player:', player.state.name);
          // Trigger battle/ trade UI
          alert(`Challenged ${player.state.name} to a battle!`);
        }
      }
    });
  }

  private render(): void {
    this.renderer.render(this.mapData, this.players, this.localPlayerId || '');
  }
}