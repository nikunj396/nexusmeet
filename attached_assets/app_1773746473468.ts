import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { meetingRoutes } from './modules/meetings/meetings.routes';

export const buildApp = async () => {
  const app = Fastify({
    logger: true,
    trustProxy: true,
  });

  // Security
  await app.register(cors, { origin: '*' });
  await app.register(helmet, { contentSecurityPolicy: false });

  // Health Check for AWS App Runner
  app.get('/health', async () => ({ status: 'ok', timestamp: new Date() }));

  // Routes
  await app.register(meetingRoutes, { prefix: '/api/v1/meetings' });

  return app;
};
