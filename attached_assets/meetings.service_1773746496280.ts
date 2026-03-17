import prisma from '../../db/prisma';
import { CreateMeetingInput } from './meetings.schema';
import twilio from 'twilio';
import { env } from '../../config/env';

const twilioClient = env.TWILIO_ACCOUNT_SID ? twilio(env.TWILIO_ACCOUNT_SID, env.TWILIO_AUTH_TOKEN) : null;

export class MeetingService {
  static async createMeeting(userId: string, data: CreateMeetingInput) {
    return prisma.meeting.create({
      data: {
        title: data.title,
        startTime: data.startTime ? new Date(data.startTime) : new Date(),
        maxParticipants: data.maxParticipants,
        hostId: userId,
        status: 'live',
      },
    });
  }

  static async getMeetingByToken(joinToken: string) {
    return prisma.meeting.findUnique({
      where: { joinToken },
      include: { host: { select: { email: true } } }
    });
  }

  static async endMeeting(meetingId: string, userId: string) {
    return prisma.meeting.updateMany({
      where: { id: meetingId, hostId: userId },
      data: { status: 'ended', endTime: new Date() },
    });
  }

  static async getIceServers() {
    try {
      if (twilioClient) {
        const token = await twilioClient.tokens.create();
        return token.iceServers;
      }
    } catch (e) { /* fallback */ }
    return [{ urls: 'stun:stun.l.google.com:19302' }];
  }
}
