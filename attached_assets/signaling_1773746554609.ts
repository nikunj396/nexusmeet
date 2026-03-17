import { Socket, Server } from 'socket.io';
import { logger } from '../utils/logger';
import prisma from '../db/prisma';

/**
 * WebRTC Mesh Signaling Logic
 * 1. User joins a room.
 * 2. New user receives list of existing users (socketIds).
 * 3. Existing users are notified of the new joiner.
 * 4. Peers exchange Offer/Answer/ICE via TARGETED socket IDs.
 */
export const setupWebRTCSignaling = (socket: Socket, io: Server) => {
  
  socket.on('join-room', async (payload: { meetingId: string }) => {
    try {
      const { meetingId } = payload;
      const userId = socket.data.userId;

      // 1. Validate Meeting existence & status
      const meeting = await prisma.meeting.findUnique({
        where: { id: meetingId },
        select: { status: true, maxParticipants: true }
      });

      if (!meeting || meeting.status === 'ended') {
        return socket.emit('error', { message: 'Meeting not found or has already ended.' });
      }

      // 2. Room Presence & Capacity Check
      const connectedSockets = await io.in(meetingId).fetchSockets();
      if (meeting.maxParticipants && connectedSockets.length >= meeting.maxParticipants) {
        return socket.emit('error', { message: 'Meeting room is full.' });
      }

      // 3. Join the Socket.io Room (managed across Redis nodes)
      socket.join(meetingId);
      socket.data.meetingId = meetingId;

      // 4. PARTICIPANT SYNC: Get all other users currently in the room
      const otherUsers = connectedSockets
        .filter(s => s.id !== socket.id)
        .map(s => ({
          socketId: s.id,
          userId: s.data.userId,
        }));

      // Tell the JOINER who is already there
      socket.emit('room-users', otherUsers);

      // Tell EXISTING USERS a new peer is ready to connect
      socket.to(meetingId).emit('user-joined', {
        socketId: socket.id,
        userId: userId,
      });

      logger.info({ meetingId, userId, socketId: socket.id }, 'User successfully joined and synced');

    } catch (error) {
      logger.error({ err: error, socketId: socket.id }, 'Failed to join room');
      socket.emit('error', { message: 'Internal signaling error' });
    }
  });

  /**
   * TARGETED SIGNALING: 
   * These events must never be broadcasted. They use 'io.to(targetSocketId)'.
   */

  // 5. Send Offer (New joiner sends this to existing users)
  socket.on('offer', (payload: { targetSocketId: string; offer: RTCSessionDescriptionInit }) => {
    logger.debug({ from: socket.id, to: payload.targetSocketId }, 'Relaying WebRTC Offer');
    io.to(payload.targetSocketId).emit('offer', {
      offer: payload.offer,
      from: socket.id,
    });
  });

  // 6. Send Answer (Existing users respond to the joiner)
  socket.on('answer', (payload: { targetSocketId: string; answer: RTCSessionDescriptionInit }) => {
    logger.debug({ from: socket.id, to: payload.targetSocketId }, 'Relaying WebRTC Answer');
    io.to(payload.targetSocketId).emit('answer', {
      answer: payload.answer,
      from: socket.id,
    });
  });

  // 7. ICE Candidates (Network traversal info exchange)
  socket.on('ice-candidate', (payload: { targetSocketId: string; candidate: RTCIceCandidateInit }) => {
    io.to(payload.targetSocketId).emit('ice-candidate', {
      candidate: payload.candidate,
      from: socket.id,
    });
  });

  /**
   * CHAT SYSTEM
   */
  socket.on('send-message', async (payload: { content: string }) => {
    const meetingId = socket.data.meetingId;
    if (!meetingId) return;

    try {
      const message = await prisma.chatMessage.create({
        data: {
          meetingId,
          senderId: socket.data.userId,
          content: payload.content,
        },
        include: { 
          sender: { 
            select: { email: true } 
          } 
        }
      });

      // Broadcast message to everyone in the room
      io.to(meetingId).emit('new-message', message);
    } catch (error) {
      logger.error({ err: error }, 'Chat persistence failed');
    }
  });

  // 8. Cleanup on Disconnect
  socket.on('disconnecting', () => {
    const meetingId = socket.data.meetingId;
    if (meetingId) {
      // Notify others so they can close the specific PeerConnection for this socketId
      socket.to(meetingId).emit('user-left', { socketId: socket.id });
      logger.info({ socketId: socket.id, meetingId }, 'User leaving room');
    }
  });
};
