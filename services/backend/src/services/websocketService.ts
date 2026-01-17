import { Server as SocketIOServer } from 'socket.io';
import { Server as HTTPServer } from 'http';
import jwt from 'jsonwebtoken';
import { User } from '../models';

export interface AuthenticatedSocket extends SocketIOServer {
  user?: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export class WebSocketService {
  private io: SocketIOServer;
  private connectedUsers: Map<string, string[]> = new Map(); // userId -> socketIds[]

  constructor(server: HTTPServer) {
    this.io = new SocketIOServer(server, {
      cors: {
        origin: process.env.FRONTEND_URL || "http://localhost:3000",
        methods: ["GET", "POST"],
        credentials: true
      }
    });

    this.setupAuthentication();
    this.setupEventHandlers();
  }

  private setupAuthentication() {
    this.io.use(async (socket: any, next) => {
      try {
        const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.replace('Bearer ', '');
        
        if (!token) {
          return next(new Error('Authentication token required'));
        }

        const decoded = jwt.verify(token, process.env.JWT_SECRET || 'fallback-secret') as any;
        const user = await User.findByPk(decoded.id);

        if (!user) {
          return next(new Error('User not found'));
        }

        socket.user = {
          id: user.id,
          name: user.name,
          email: user.email,
          role: user.role
        };

        next();
      } catch (error) {
        next(new Error('Invalid authentication token'));
      }
    });
  }

  private setupEventHandlers() {
    this.io.on('connection', (socket: any) => {
      console.log(`User ${socket.user.name} connected with socket ${socket.id}`);

      // Track connected user
      const userId = socket.user.id;
      if (!this.connectedUsers.has(userId)) {
        this.connectedUsers.set(userId, []);
      }
      this.connectedUsers.get(userId)!.push(socket.id);

      // Join asset-specific rooms for real-time updates
      socket.on('join_asset', (assetId: string) => {
        socket.join(`asset_${assetId}`);
        console.log(`User ${socket.user.name} joined asset room: ${assetId}`);
      });

      // Leave asset-specific rooms
      socket.on('leave_asset', (assetId: string) => {
        socket.leave(`asset_${assetId}`);
        console.log(`User ${socket.user.name} left asset room: ${assetId}`);
      });

      // Handle typing indicators for comments
      socket.on('comment_typing_start', (data: { assetId: string; elementId?: string }) => {
        socket.to(`asset_${data.assetId}`).emit('user_typing_comment', {
          userId: socket.user.id,
          userName: socket.user.name,
          assetId: data.assetId,
          elementId: data.elementId,
          isTyping: true
        });
      });

      socket.on('comment_typing_stop', (data: { assetId: string; elementId?: string }) => {
        socket.to(`asset_${data.assetId}`).emit('user_typing_comment', {
          userId: socket.user.id,
          userName: socket.user.name,
          assetId: data.assetId,
          elementId: data.elementId,
          isTyping: false
        });
      });

      // Handle disconnect
      socket.on('disconnect', () => {
        console.log(`User ${socket.user.name} disconnected`);
        
        // Remove socket from user's socket list
        const userSockets = this.connectedUsers.get(userId);
        if (userSockets) {
          const index = userSockets.indexOf(socket.id);
          if (index > -1) {
            userSockets.splice(index, 1);
          }
          
          // Remove user entry if no more sockets
          if (userSockets.length === 0) {
            this.connectedUsers.delete(userId);
          }
        }
      });
    });
  }

  /**
   * Broadcast new comment to all users in the asset room
   */
  public broadcastNewComment(assetId: string, comment: any) {
    this.io.to(`asset_${assetId}`).emit('new_comment', {
      type: 'comment_added',
      assetId,
      comment
    });
  }

  /**
   * Broadcast comment update to all users in the asset room
   */
  public broadcastCommentUpdate(assetId: string, comment: any) {
    this.io.to(`asset_${assetId}`).emit('comment_updated', {
      type: 'comment_updated',
      assetId,
      comment
    });
  }

  /**
   * Broadcast comment deletion to all users in the asset room
   */
  public broadcastCommentDeletion(assetId: string, commentId: string) {
    this.io.to(`asset_${assetId}`).emit('comment_deleted', {
      type: 'comment_deleted',
      assetId,
      commentId
    });
  }

  /**
   * Send notification to specific user(s)
   */
  public sendNotificationToUser(userId: string, notification: any) {
    const userSockets = this.connectedUsers.get(userId);
    if (userSockets && userSockets.length > 0) {
      userSockets.forEach(socketId => {
        this.io.to(socketId).emit('new_notification', notification);
      });
    }
  }

  /**
   * Broadcast approval status change
   */
  public broadcastApprovalStatusChange(assetId: string, status: string, approvedBy?: string, rejectionReason?: string) {
    this.io.to(`asset_${assetId}`).emit('approval_status_changed', {
      type: 'approval_status_changed',
      assetId,
      status,
      approvedBy,
      rejectionReason,
      timestamp: new Date()
    });
  }

  /**
   * Get connected users count for an asset
   */
  public getAssetViewers(assetId: string): number {
    const room = this.io.sockets.adapter.rooms.get(`asset_${assetId}`);
    return room ? room.size : 0;
  }

  /**
   * Check if user is online
   */
  public isUserOnline(userId: string): boolean {
    return this.connectedUsers.has(userId);
  }

  /**
   * Get Socket.IO instance for external use
   */
  public getIO(): SocketIOServer {
    return this.io;
  }
}

// Singleton instance
let websocketService: WebSocketService | null = null;

export const initializeWebSocketService = (server: HTTPServer): WebSocketService => {
  if (!websocketService) {
    websocketService = new WebSocketService(server);
  }
  return websocketService;
};

export const getWebSocketService = (): WebSocketService => {
  if (!websocketService) {
    throw new Error('WebSocket service not initialized');
  }
  return websocketService;
};