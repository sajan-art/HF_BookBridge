
import express from 'express';
import mongoose from 'mongoose';
import { z } from 'zod';

import { Conversation } from '../models/Conversation.js';
import { Message } from '../models/Message.js';
import { User } from '../models/User.js';
import { requireAuth } from '../middleware/auth.js';
import { AppError, asyncHandler } from '../utils/errors.js';

const router = express.Router();

const createConversationSchema = z.object({
  participantId: z.string().min(1, 'Participant ID is required.'),
});

const sendMessageSchema = z.object({
  text: z.string().trim().min(1, 'Message cannot be empty.').max(5000),
});

function validateObjectId(id, label = 'Conversation') {
  if (!mongoose.isValidObjectId(id)) {
    throw new AppError(404, `${label} not found.`, 'NOT_FOUND');
  }
}

function isParticipant(conversation, userId) {
  return conversation.participants.some(
    (participant) => String(participant._id || participant) === String(userId)
  );
}

const participantFields = 'name avatarUrl location role';

async function loadConversation(id) {
  return Conversation.findById(id)
    .populate('participants', participantFields)
    .populate({
      path: 'lastMessage',
      populate: { path: 'sender', select: 'name avatarUrl' },
    });
}

// Create a stable key regardless of which user starts the conversation.
function createParticipantKey(firstId, secondId) {
  return [String(firstId), String(secondId)].sort().join(':');
}

// 1. Create or retrieve a direct conversation.
router.post(
  '/direct',
  requireAuth,
  asyncHandler(async (req, res) => {
    const { participantId } = createConversationSchema.parse(req.body || {});

    validateObjectId(participantId, 'User');

    if (String(req.user._id) === participantId) {
      throw new AppError(
        400,
        'You cannot start a conversation with yourself.',
        'SELF_CHAT_FORBIDDEN'
      );
    }

    const participant = await User.findById(participantId).select(
      'name avatarUrl location role'
    );

    if (!participant) {
      throw new AppError(404, 'User not found.', 'USER_NOT_FOUND');
    }

    const participantKey = createParticipantKey(
      req.user._id,
      participant._id
    );

    let conversation = await Conversation.findOne({ participantKey });
    let created = false;

    if (!conversation) {
      try {
        conversation = await Conversation.create({
          participants: [req.user._id, participant._id],
          participantKey,
          lastMessageAt: new Date(),
        });

        created = true;
      } catch (error) {
        // Another simultaneous request may have created this conversation.
        if (error?.code !== 11000) {
          throw error;
        }

        conversation = await Conversation.findOne({ participantKey });

        if (!conversation) {
          throw error;
        }
      }
    }

    const populated = await loadConversation(conversation._id);

    res.status(created ? 201 : 200).json({
      conversation: populated,
    });
  })
);

// 2. List conversations belonging to the logged-in user.
router.get(
  '/',
  requireAuth,
  asyncHandler(async (req, res) => {
    const conversations = await Conversation.find({
      participants: req.user._id,
    })
      .sort({ lastMessageAt: -1, updatedAt: -1 })
      .populate('participants', participantFields)
      .populate({
        path: 'lastMessage',
        populate: { path: 'sender', select: 'name avatarUrl' },
      });

    res.json({ conversations });
  })
);

// 3. Retrieve message history for a conversation.
router.get(
  '/:id/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    validateObjectId(req.params.id);

    const conversation = await Conversation.findById(req.params.id);

    if (!conversation) {
      throw new AppError(404, 'Conversation not found.', 'NOT_FOUND');
    }

    if (!isParticipant(conversation, req.user._id)) {
      throw new AppError(
        403,
        'You are not a participant in this conversation.',
        'CHAT_ACCESS_DENIED'
      );
    }

    const limit = Math.min(
      100,
      Math.max(1, Number.parseInt(req.query.limit, 10) || 50)
    );

    const messages = await Message.find({
      conversation: conversation._id,
    })
      .sort({ createdAt: -1 })
      .limit(limit)
      .populate('sender', 'name avatarUrl');

    res.json({
      messages: messages.reverse(),
    });
  })
);

// 4. Send a message.
router.post(
  '/:id/messages',
  requireAuth,
  asyncHandler(async (req, res) => {
    validateObjectId(req.params.id);

    const { text } = sendMessageSchema.parse(req.body || {});

    const conversation = await Conversation.findById(req.params.id);

    if (!conversation) {
      throw new AppError(404, 'Conversation not found.', 'NOT_FOUND');
    }

    if (!isParticipant(conversation, req.user._id)) {
      throw new AppError(
        403,
        'You are not allowed to send messages in this conversation.',
        'CHAT_ACCESS_DENIED'
      );
    }

    const message = await Message.create({
      conversation: conversation._id,
      sender: req.user._id,
      text,
      readBy: [req.user._id],
    });

    await Conversation.findByIdAndUpdate(conversation._id, {
      $set: {
        lastMessage: message._id,
        lastMessageAt: message.createdAt,
      },
    });

    const populatedMessage = await Message.findById(message._id).populate(
      'sender',
      'name avatarUrl'
    );

    const io = req.app.get('io');

    if (io) {
      io.to(`conversation:${conversation._id}`).emit(
        'new_message',
        populatedMessage
      );
    }

    res.status(201).json({
      message: populatedMessage,
    });
  })
);

export default router;
