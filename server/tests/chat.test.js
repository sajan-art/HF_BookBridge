
import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.AUTO_SEED_DEMO = 'false';

import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { Conversation } from '../src/models/Conversation.js';
import { Message } from '../src/models/Message.js';
import { seedDemoData, DEMO_ACCOUNTS } from '../src/seed/seedDemo.js';

let server;
let baseUrl;

async function api(path, { method = 'GET', token = null, body = undefined } = {}) {
  const headers = {};

  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';

  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers,
    body: body !== undefined ? JSON.stringify(body) : undefined,
  });

  const text = await response.text();
  let data = null;

  try {
    data = text ? JSON.parse(text) : null;
  } catch {
    data = { raw: text };
  }

  return { status: response.status, data };
}

async function login(email, password) {
  const response = await api('/api/auth/login', {
    method: 'POST',
    body: { email, password },
  });

  assert.equal(
    response.status,
    200,
    `Login failed: ${JSON.stringify(response.data)}`
  );

  return {
    token: response.data.token,
    user: response.data.user,
  };
}

async function registerUser() {
  const response = await api('/api/auth/register', {
    method: 'POST',
    body: {
      name: 'Chat Outsider',
      email: 'chat-outsider@example.test',
      password: 'Password123!',
      role: 'borrower',
      location: 'Tansen, Palpa',
    },
  });

  assert.equal(
    response.status,
    201,
    `Registration failed: ${JSON.stringify(response.data)}`
  );

  return {
    token: response.data.token,
    user: response.data.user,
  };
}

test.before(async () => {
  await connectDatabase({ forceMemory: true });
  await seedDemoData({ onlyIfEmpty: false });

  const app = createApp();
  server = app.listen(0);

  await new Promise((resolve) => server.once('listening', resolve));

  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) {
    await new Promise((resolve) => server.close(resolve));
  }

  await disconnectDatabase();
});

test('Direct chat: creation, security, messaging and history', async () => {
  const owner = await login(
    DEMO_ACCOUNTS.owner.email,
    DEMO_ACCOUNTS.owner.password
  );

  const borrower = await login(
    DEMO_ACCOUNTS.borrower.email,
    DEMO_ACCOUNTS.borrower.password
  );

  const outsider = await registerUser();

  // 1. Unauthenticated users cannot access conversations.
  const unauthorized = await api('/api/conversations');

  assert.equal(unauthorized.status, 401);

  // 2. A user can create a direct conversation.
  const created = await api('/api/conversations/direct', {
    method: 'POST',
    token: owner.token,
    body: { participantId: borrower.user._id },
  });

  assert.equal(created.status, 201);
  assert.ok(created.data.conversation._id);

  const conversationId = created.data.conversation._id;

  assert.equal(created.data.conversation.participants.length, 2);

  // 3. The other user cannot create a duplicate conversation.
  const duplicate = await api('/api/conversations/direct', {
    method: 'POST',
    token: borrower.token,
    body: { participantId: owner.user._id },
  });

  assert.equal(duplicate.status, 200);
  assert.equal(duplicate.data.conversation._id, conversationId);

  assert.equal(await Conversation.countDocuments(), 1);

  // 4. A user cannot start a conversation with themselves.
  const selfChat = await api('/api/conversations/direct', {
    method: 'POST',
    token: owner.token,
    body: { participantId: owner.user._id },
  });

  assert.equal(selfChat.status, 400);

  // 5. Invalid participant IDs are rejected.
  const invalidParticipant = await api('/api/conversations/direct', {
    method: 'POST',
    token: owner.token,
    body: { participantId: 'invalid-id' },
  });

  assert.equal(invalidParticipant.status, 404);

  // 6. Outsiders cannot access another conversation's history.
  const outsiderHistory = await api(
    `/api/conversations/${conversationId}/messages`,
    { token: outsider.token }
  );

  assert.equal(outsiderHistory.status, 403);

  // 7. Outsiders cannot send messages.
  const outsiderMessage = await api(
    `/api/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      token: outsider.token,
      body: { text: 'Unauthorized message' },
    }
  );

  assert.equal(outsiderMessage.status, 403);

  // 8. Empty messages are rejected.
  const emptyMessage = await api(
    `/api/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      token: owner.token,
      body: { text: '   ' },
    }
  );

  assert.equal(emptyMessage.status, 400);

  // 9. A participant can send a message.
  const sent = await api(
    `/api/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      token: owner.token,
      body: { text: '  Hello from Book Bridge!  ' },
    }
  );

  assert.equal(sent.status, 201);
  assert.equal(sent.data.message.text, 'Hello from Book Bridge!');
  assert.equal(sent.data.message.sender._id, owner.user._id);
  assert.ok(sent.data.message._id);

  // 10. The message is stored with the correct sender.
  const storedMessage = await Message.findById(sent.data.message._id);

  assert.ok(storedMessage);
  assert.equal(String(storedMessage.sender), owner.user._id);
  assert.deepEqual(
    storedMessage.readBy.map(String),
    [owner.user._id]
  );

  // 11. Conversation's latest-message reference is updated.
  const updatedConversation = await Conversation.findById(conversationId);

  assert.equal(
    String(updatedConversation.lastMessage),
    sent.data.message._id
  );

  // 12. The other participant can reply.
  const reply = await api(
    `/api/conversations/${conversationId}/messages`,
    {
      method: 'POST',
      token: borrower.token,
      body: { text: 'Hello! Nice to meet you.' },
    }
  );

  assert.equal(reply.status, 201);
  assert.equal(reply.data.message.sender._id, borrower.user._id);

  // 13. Participants can retrieve message history in chronological order.
  const history = await api(
    `/api/conversations/${conversationId}/messages`,
    { token: borrower.token }
  );

  assert.equal(history.status, 200);
  assert.equal(history.data.messages.length, 2);

  assert.equal(
    history.data.messages[0].text,
    'Hello from Book Bridge!'
  );

  assert.equal(
    history.data.messages[1].text,
    'Hello! Nice to meet you.'
  );

  // 14. Both participants can see the conversation in their lists.
  const ownerList = await api('/api/conversations', {
    token: owner.token,
  });

  const borrowerList = await api('/api/conversations', {
    token: borrower.token,
  });

  assert.equal(ownerList.status, 200);
  assert.equal(borrowerList.status, 200);

  assert.ok(
    ownerList.data.conversations.some(
      (conversation) => conversation._id === conversationId
    )
  );

  assert.ok(
    borrowerList.data.conversations.some(
      (conversation) => conversation._id === conversationId
    )
  );
});
