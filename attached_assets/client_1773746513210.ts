import { createClient } from 'redis';
import { env } from '../config/env';
import { logger } from '../utils/logger';

export const pubClient = createClient({ url: env.REDIS_URL });
export const subClient = pubClient.duplicate();

export const connectRedis = async () => {
  try {
    await Promise.all([pubClient.connect(), subClient.connect()]);
    logger.info('✅ Redis Pub/Sub clients connected');
  } catch (error) {
    logger.error({ err: error }, '❌ Redis connection failed');
    process.exit(1);
  }
};
