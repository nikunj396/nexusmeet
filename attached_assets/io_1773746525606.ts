import { Server as HttpServer } from 'http';
import { Server } from 'socket.io';
import { createAdapter } from '@socket.io/redis-adapter';
import { pubClient, subClient } from '../redis/client';
import { setupWebRTCSignaling } from '../webrtc/signaling';
import { logger } from '../utils/logger';
import { socketAuthMiddleware } from '../middlewares/auth.socket';

export let io: Server;

export const initializeSockets = (httpServer: HttpServer) => {
  io = new Server(httpServer, {
    cors: {
      origin: process.env.CORS_ORIGIN || '*', 
      methods: ['GET', 'POST'],
      credentials: true
    },
    // Essential for AWS App Runner scaling
    adapter: createAdapter(pubClient, subClient),
    // Force WebSocket if possible, but allow polling for unstable networks
    transports: ['websocket', 'polling'],
    pingTimeout: 60000,
    pingInterval: 25000,
  });

  /**
   * 1. Register Global Middleware 
   * (Must be defined BEFORE io.on('connection'))
   */
  io.use(socketAuthMiddleware);

  /**
   * 2. Connection Handling
   */
  io.on('connection', (socket) => {
    // Now socket.data.userId is guaranteed to exist because of the middleware
    const { userId } = socket.data;
    
    logger.info({ 
      socketId: socket.id, 
      userId 
    }, '🚀 Authenticated client connected');

    // Attach WebRTC & Chat listeners
    setupWebRTCSignaling(socket, io);

    socket.on('error', (err) => {
      logger.error({ socketId: socket.id, err }, 'Socket error occurred');
    });

    socket.on('disconnect', (reason) => {
      logger.info({ socketId: socket.id, reason }, 'Client disconnected');
    });
  });

  return io;
};
