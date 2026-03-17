import { z } from 'zod';

export const createMeetingSchema = z.object({
  title: z.string().min(3).max(100),
  startTime: z.string().datetime().optional(),
  maxParticipants: z.number().int().min(2).max(500).default(100),
});

export const joinMeetingSchema = z.object({
  joinToken: z.string().uuid(),
});

export type CreateMeetingInput = z.infer<typeof createMeetingSchema>;
