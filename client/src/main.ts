import { Game } from './Game.js';

document.addEventListener('DOMContentLoaded', () => {
  const urlParams = new URLSearchParams(window.location.search);
  const room = urlParams.get('room') || 'default-room';
  
  const game = new Game(room);
  
  // UI setup
  const roomDisplay = document.createElement('div');
  roomDisplay.style.cssText = `
    position: absolute;
    top: 10px;
    left: 10px;
    background: rgba(0,0,0,0.7);
    color: white;
    padding: 10px;
    font-family: monospace;
    border-radius: 5px;
  `;
  roomDisplay.textContent = `Room: ${room}`;
  document.body.appendChild(roomDisplay);
});