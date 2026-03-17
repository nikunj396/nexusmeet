import { FastifyInstance } from 'fastify';
import { MeetingController } from './meetings.controller';
import { createMeetingSchema } from './meetings.schema';
import { verifyJwt } from '../../middlewares/auth.middleware';

export async function meetingRoutes(fastify: FastifyInstance) {
  
  // Apply JWT verification to all routes in this plugin
  fastify.addHook('preHandler', verifyJwt);

  fastify.post('/', {
    schema: { body: createMeetingSchema },
    handler: MeetingController.create
  });

  fastify.get('/join/:token', {
    handler: MeetingController.join
  });

  fastify.post('/:id/end', {
    handler: MeetingController.end
  });
}
