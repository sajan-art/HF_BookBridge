
import { createServer } from 'node:http';
import jwt from 'jsonwebtoken';
import { Server } from 'socket.io';

import { env } from './config/env.js';
import { connectDatabase, disconnectDatabase } from './config/db.js';
import { createApp } from './app.js';
import { seedDemoData } from './seed/seedDemo.js';
import { syncDueReminders } from './services/reminderService.js';

import { User } from './models/User.js';
import { Conversation } from './models/Conversation.js';

async function bootstrap() {
  // 1. Connect to MongoDB.
  const { usingInMemory } = await connectDatabase();

  console.log(
    `[BookBridge] MongoDB connected (${
      usingInMemory
        ? 'embedded mongodb-memory-server'
        : 'external MONGODB_URI'
    })`
  );

  // 2. Seed demo data if enabled.
  if (env.autoSeedDemo) {
    const result = await seedDemoData({ onlyIfEmpty: true });

    if (result.seeded) {
      console.log(
        `[BookBridge] Seeded demo accounts (${result.users.length}) and books (${result.books.length}) in Tansen, Palpa.`
      );
    }
  }

  // 3. Create Express app and HTTP server.
  const app = createApp();
  const server = createServer(app);

  // 4. Initialize Socket.IO with CORS support.
  const io = new Server(server, {
    cors: {
      origin: (origin, callback) => {
        // Allow requests without an Origin header.
        if (!origin) {
          return callback(null, true);
        }

        const allowed =
          // Allow localhost on any port.
          /^https?:\/\/localhost(?::\d+)?$/i.test(origin) ||

          // Allow 127.0.0.1 on any port.
          /^https?:\/\/127\.0\.0\.1(?::\d+)?$/i.test(origin) ||

          // Allow all Vercel deployment subdomains.
          /^https:\/\/[a-z0-9-]+\.vercel\.app$/i.test(origin) ||

          // Allow explicitly configured client origins.
          env.clientOrigins.includes(origin);

        if (allowed) {
          return callback(null, true);
        }

        console.warn(`[BookBridge] CORS blocked origin: ${origin}`);

        return callback(new Error('Not allowed by CORS'));
      },
      credentials: true,
    },
  });

  // Make Socket.IO available inside Express routes.
  app.set('io', io);

  // 5. Authenticate every Socket.IO connection using JWT.
  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;

      if (!token) {
        return next(new Error('Authentication required.'));
      }

      const decoded = jwt.verify(token, env.jwtSecret);

      const user = await User.findById(decoded.sub);

      if (!user) {
        return next(new Error('User account not found.'));
      }

      socket.user = user;

      next();
    } catch {
      next(new Error('Invalid or expired authentication token.'));
    }
  });

  // 6. Handle authenticated socket connections.
  io.on('connection', (socket) => {
    console.log(
      `[BookBridge] Socket connected: ${socket.user.name}`
    );

    // Join a conversation only after verifying membership.
    socket.on('join_conversation', async (conversationId, acknowledge) => {
      try {
        if (
          typeof conversationId !== 'string' ||
          !/^[a-f\d]{24}$/i.test(conversationId)
        ) {
          return acknowledge?.({
            ok: false,
            message: 'Invalid conversation ID.',
          });
        }

        const conversation = await Conversation.findOne({
          _id: conversationId,
          participants: socket.user._id,
        }).select('_id');

        if (!conversation) {
          return acknowledge?.({
            ok: false,
            message: 'You are not allowed to join this conversation.',
          });
        }

        const room = `conversation:${conversation._id}`;

        await socket.join(room);

        acknowledge?.({
          ok: true,
          conversationId: String(conversation._id),
        });
      } catch (error) {
        console.error('[BookBridge] Socket join error:', error.message);

        acknowledge?.({
          ok: false,
          message: 'Unable to join conversation.',
        });
      }
    });

    socket.on('disconnect', () => {
      console.log(
        `[BookBridge] Socket disconnected: ${socket.user.name}`
      );
    });
  });

  // 7. Start the HTTP and Socket.IO server.
  server.listen(env.port, () => {
    console.log(
      `[BookBridge] API and Socket.IO listening on http://localhost:${env.port}`
    );
  });

  // 8. Preserve the existing reminder scheduler.
  const reminderTimer = setInterval(() => {
    syncDueReminders().catch((err) => {
      console.error(
        '[BookBridge] Reminder sync failed:',
        err.message
      );
    });
  }, 15 * 60 * 1000);

  reminderTimer.unref();

  // 9. Graceful shutdown.
  let shuttingDown = false;

  const shutdown = async () => {
    if (shuttingDown) return;

    shuttingDown = true;
    console.log('[BookBridge] Shutting down...');

    clearInterval(reminderTimer);

    io.close(async () => {
      await disconnectDatabase();
      console.log('[BookBridge] MongoDB disconnected.');
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
}

bootstrap().catch((err) => {
  console.error('[BookBridge] Failed to start server:', err);
  process.exit(1);
});
