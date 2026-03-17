import Fastify from 'fastify';
import cors from '@fastify/cors';
import helmet from '@fastify/helmet';
import { env } from './config/env';
import { connectRedis } from './redis/client';
import { initializeSockets } from './sockets/io';
import { logger } from './utils/logger';

const server = Fastify({
  logger: true,
  trustProxy: true, // Crucial for AWS App Runner
});

const start = async () => {
  try {
    // 1. Security Middleware
    await server.register(cors, { origin: '*' });
    await server.register(helmet, { contentSecurityPolicy: false });

    // 2. Database & Redis connections
    await connectRedis();

    // 3. Health Check (Required by AWS App Runner)
    server.get('/health', async () => ({ status: 'ok', timestamp: new Date() }));

    // 4. Start HTTP Server
    const port = parseInt(env.PORT, 10);
    await server.listen({ port, host: '0.0.0.0' });

    // 5. Attach Socket.io to the Fastify underlying HTTP server
    initializeSockets(server.server);

    logger.info(`🚀 Signaling Server ready on port ${port}`);
  } catch (err) {
    server.log.error(err);
    process.exit(1);
  }
};

start();
