import { FastifyReply, FastifyRequest } from 'fastify';
import jwt from 'jsonwebtoken';
import { env } from '../config/env';

export const verifyJwt = async (req: FastifyRequest, reply: FastifyReply) => {
  try {
    const authHeader = req.headers.authorization;
    if (!authHeader) throw new Error('No token provided');

    const token = authHeader.split(' ')[1];
    const decoded = jwt.verify(token, env.JWT_SECRET) as { id: string; email: string };
    
    // Attach user to request for use in controllers
    req.user = decoded;
  } catch (err) {
    return reply.code(401).send({ message: 'Unauthorized' });
  }
};

// Extend FastifyRequest type
declare module 'fastify' {
  interface FastifyRequest {
    user: { id: string; email: string };
  }
}
