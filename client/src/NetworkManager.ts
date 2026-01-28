import { PlayerState, NetworkMessage } from './types.js';

export class NetworkManager {
  private peers: Map<string, RTCPeerConnection> = new Map();
  private dataChannels: Map<string, RTCDataChannel> = new Map();
  private socket: any;
  private localId: string | null = null;
  private onPlayerUpdate: (id: string, state: Partial<PlayerState>) => void;
  private onPeerConnected: (id: string) => void;
  private onPeerDisconnected: (id: string) => void;
  private roomId: string;

  private iceServers = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' }
    ]
  };

  constructor(
    roomId: string,
    onPlayerUpdate: (id: string, state: Partial<PlayerState>) => void,
    onPeerConnected: (id: string) => void,
    onPeerDisconnected: (id: string) => void
  ) {
    this.roomId = roomId;
    this.onPlayerUpdate = onPlayerUpdate;
    this.onPeerConnected = onPeerConnected;
    this.onPeerDisconnected = onPeerDisconnected;
    this.connect();
  }

  private async connect(): Promise<void> {
    // In production, replace with your server URL
    const io = (window as any).io;
    this.socket = io('http://localhost:3000');

    this.socket.on('connect', () => {
      this.socket.emit('join-room', this.roomId, (clientId: string, peers: string[]) => {
        this.localId = clientId;
        console.log('Connected as', clientId);
        
        // Initiate connections to existing peers
        peers.forEach(peerId => {
          this.createPeerConnection(peerId, true);
        });
      });
    });

    this.socket.on('peer-joined', (peerId: string) => {
      console.log('Peer joined:', peerId);
      // Wait for offer from new peer (polite peer behavior)
    });

    this.socket.on('peer-left', (peerId: string) => {
      console.log('Peer left:', peerId);
      this.removePeer(peerId);
      this.onPeerDisconnected(peerId);
    });

    this.socket.on('offer', async (data: { senderId: string; offer: RTCSessionDescriptionInit }) => {
      const pc = this.createPeerConnection(data.senderId, false);
      await pc.setRemoteDescription(data.offer);
      const answer = await pc.createAnswer();
      await pc.setLocalDescription(answer);
      this.socket.emit('answer', { targetId: data.senderId, answer });
    });

    this.socket.on('answer', async (data: { senderId: string; answer: RTCSessionDescriptionInit }) => {
      const pc = this.peers.get(data.senderId);
      if (pc) {
        await pc.setRemoteDescription(data.answer);
      }
    });

    this.socket.on('ice-candidate', async (data: { senderId: string; candidate: RTCIceCandidateInit }) => {
      const pc = this.peers.get(data.senderId);
      if (pc) {
        await pc.addIceCandidate(data.candidate);
      }
    });
  }

  private createPeerConnection(peerId: string, isInitiator: boolean): RTCPeerConnection {
    const pc = new RTCPeerConnection(this.iceServers);
    this.peers.set(peerId, pc);

    pc.onicecandidate = (event) => {
      if (event.candidate) {
        this.socket.emit('ice-candidate', {
          targetId: peerId,
          candidate: event.candidate
        });
      }
    };

    pc.onconnectionstatechange = () => {
      console.log(`Connection state with ${peerId}:`, pc.connectionState);
    };

    if (isInitiator) {
      const channel = pc.createDataChannel('gameData', {
        ordered: false,
        maxRetransmits: 0
      });
      this.setupDataChannel(channel, peerId);
      
      pc.createOffer().then(offer => {
        pc.setLocalDescription(offer);
        this.socket.emit('offer', { targetId: peerId, offer });
      });
    } else {
      pc.ondatachannel = (event) => {
        this.setupDataChannel(event.channel, peerId);
      };
    }

    return pc;
  }

  private setupDataChannel(channel: RTCDataChannel, peerId: string): void {
    this.dataChannels.set(peerId, channel);

    channel.onopen = () => {
      console.log('Data channel opened with', peerId);
      this.onPeerConnected(peerId);
    };

    channel.onmessage = (event) => {
      try {
        const message: NetworkMessage = JSON.parse(event.data);
        this.handleMessage(peerId, message);
      } catch (e) {
        console.error('Failed to parse message:', e);
      }
    };

    channel.onclose = () => {
      console.log('Data channel closed with', peerId);
      this.dataChannels.delete(peerId);
    };
  }

  private handleMessage(peerId: string, message: NetworkMessage): void {
    switch (message.type) {
      case 'player-update':
        this.onPlayerUpdate(peerId, message.payload);
        break;
      case 'battle-request':
        // Handle battle logic
        break;
      default:
        console.log('Unknown message type:', message.type);
    }
  }

  broadcast(message: NetworkMessage): void {
    const data = JSON.stringify(message);
    this.dataChannels.forEach((channel, peerId) => {
      if (channel.readyState === 'open') {
        channel.send(data);
      }
    });
  }

  private removePeer(peerId: string): void {
    const pc = this.peers.get(peerId);
    if (pc) {
      pc.close();
      this.peers.delete(peerId);
    }
    this.dataChannels.delete(peerId);
  }

  getLocalId(): string | null {
    return this.localId;
  }
}