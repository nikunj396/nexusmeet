import { Socket } from 'socket.io';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';
import { logger } from '../utils/logger';

interface JwtPayload {
  id: string;
  email: string;
}

export const socketAuthMiddleware = (socket: Socket, next: (err?: Error) => void) => {
  const token = socket.handshake.auth.token || socket.handshake.headers.authorization?.split(' ')[1];

  if (!token) {
    logger.warn({ socketId: socket.id }, 'Socket connection attempted without token');
    return next(new Error('Authentication error: Token missing'));
  }

  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as JwtPayload;
    
    // Attach the real verified user ID to the socket session
    socket.data.userId = decoded.id;
    next();
  } catch (error) {
    logger.error({ socketId: socket.id, err: error }, 'Invalid socket token');
    next(new Error('Authentication error: Invalid token'));
  }
};
