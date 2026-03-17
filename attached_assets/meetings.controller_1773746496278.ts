import { FastifyReply, FastifyRequest } from 'fastify';
import { MeetingService } from './meetings.service';
import { CreateMeetingInput } from './meetings.schema';

export class MeetingController {
  static async create(req: FastifyRequest<{ Body: CreateMeetingInput }>, reply: FastifyReply) {
    const userId = req.user.id; // Populated by your JWT hook
    const meeting = await MeetingService.createMeeting(userId, req.body);
    return reply.code(201).send(meeting);
  }

  static async join(req: FastifyRequest<{ Params: { token: string } }>, reply: FastifyReply) {
    const meeting = await MeetingService.getMeetingByToken(req.params.token);
    if (!meeting) return reply.code(404).send({ message: 'Meeting not found' });
    
    // Generate ICE servers for the client to use
    const iceServers = await MeetingService.getIceServers();
    
    return { meeting, iceServers };
  }

  static async end(req: FastifyRequest<{ Params: { id: string } }>, reply: FastifyReply) {
    try {
      await MeetingService.endMeeting(req.params.id, req.user.id);
      return { success: true };
    } catch (err: any) {
      return reply.code(403).send({ message: err.message });
    }
  }
}
