import test from 'node:test';
import assert from 'node:assert/strict';

process.env.NODE_ENV = 'test';
process.env.AUTO_SEED_DEMO = 'false';

import { connectDatabase, disconnectDatabase } from '../src/config/db.js';
import { createApp } from '../src/app.js';
import { Book } from '../src/models/Book.js';
import { BorrowTransaction } from '../src/models/BorrowTransaction.js';
import { RecommendationInteraction } from '../src/models/RecommendationInteraction.js';
import { User } from '../src/models/User.js';
import { signToken } from '../src/middleware/auth.js';
import { seedDemoData } from '../src/seed/seedDemo.js';

let server;
let baseUrl;

async function request(path, { method = 'GET', body, token } = {}) {
  const response = await fetch(`${baseUrl}${path}`, {
    method,
    headers: {
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  return {
    status: response.status,
    data: await response.json(),
  };
}

test.before(async () => {
  await connectDatabase({ forceMemory: true });
  await seedDemoData({ onlyIfEmpty: false });

  server = createApp().listen(0);
  await new Promise((resolve) => server.once('listening', resolve));
  baseUrl = `http://127.0.0.1:${server.address().port}`;
});

test.after(async () => {
  if (server) await new Promise((resolve) => server.close(resolve));
  await disconnectDatabase();
});

test('tracks guest book views and returns deduplicated recommendation sections', async () => {
  const viewedBook = await Book.findOne({ status: 'available' }).select('_id');
  assert.ok(viewedBook);

  const guestId = 'c6ac09c8-65f7-4e31-b751-4731814df2b1';

  const track = {
    bookId: String(viewedBook._id),
    event: 'view',
    guestId,
  };

  assert.equal((await request('/api/recommendations/track', {
    method: 'POST',
    body: track,
  })).status, 202);
  await request('/api/recommendations/track', {
    method: 'POST',
    body: track,
  });

  assert.equal(
    await RecommendationInteraction.countDocuments({ guestId }),
    1
  );

  const recent = await request(
    `/api/recommendations/recently-viewed?guestId=${guestId}`
  );
  assert.equal(recent.status, 200);
  assert.equal(String(recent.data.books[0]._id), String(viewedBook._id));

});

test('requires a signed-in user and returns no recommendations without activity', async () => {
  const anonymousRequest = await request('/api/recommendations/for-you');
  assert.equal(anonymousRequest.status, 401);

  const borrower = await User.findOne({ role: 'borrower' });
  const result = await request('/api/recommendations/for-you', {
    token: signToken(borrower),
  });

  assert.equal(result.status, 200);
  assert.equal(result.data.personalized, false);
  assert.equal(result.data.activityCount, 0);
  assert.ok(
    Object.values(result.data.sections).every((section) => section.length === 0)
  );
});

test('tracks signed-in book views against the account recommendation profile', async () => {
  const borrower = await User.findOne({ role: 'borrower' });
  const book = await Book.findOne({
    status: 'available',
    owner: { $ne: borrower._id },
  });
  assert.ok(book);

  const token = signToken(borrower);
  const tracked = await request('/api/recommendations/track', {
    method: 'POST',
    token,
    body: { bookId: String(book._id), event: 'view' },
  });

  assert.equal(tracked.status, 202);
  assert.equal(
    await RecommendationInteraction.countDocuments({
      user: borrower._id,
      book: book._id,
    }),
    1
  );

  const recent = await request('/api/recommendations/recently-viewed', {
    token,
  });
  assert.ok(
    recent.data.books.some(
      (recentBook) => String(recentBook._id) === String(book._id)
    )
  );

  const forYou = await request('/api/recommendations/for-you', { token });
  assert.equal(forYou.data.personalized, true);
  assert.ok(
    forYou.data.sections.recentlyViewed.some(
      (recentBook) => String(recentBook._id) === String(book._id)
    )
  );
});

test('uses authenticated borrowing history as a recommendation signal', async () => {
  const borrower = await User.findOne({ role: 'borrower' });
  const book = await Book.findOne({
    status: 'available',
    owner: { $ne: borrower._id },
  });
  assert.ok(book);

  await BorrowTransaction.create({
    book: book._id,
    owner: book.owner,
    borrower: borrower._id,
    requestedDurationDays: 15,
    status: 'returned',
  });

  const result = await request('/api/recommendations/for-you', {
    token: signToken(borrower),
  });

  assert.equal(result.status, 200);
  assert.equal(result.data.personalized, true);
  assert.ok(result.data.activityCount > 0);
});

test('returns available similar and trending books with validated pagination', async () => {
  const seed = await Book.findOne({ status: 'available' }).select('_id');
  const similar = await request(
    `/api/recommendations/${seed._id}?page=1&limit=5`
  );

  assert.equal(similar.status, 200);
  assert.equal(similar.data.page, 1);
  assert.equal(similar.data.limit, 5);
  assert.ok(
    similar.data.books.every(
      (book) => book.status === 'available' && String(book._id) !== String(seed._id)
    )
  );

  const trending = await request('/api/recommendations/trending?page=1&limit=5');
  assert.equal(trending.status, 200);
  assert.equal(trending.data.page, 1);
  assert.ok(trending.data.books.every((book) => book.status === 'available'));

  const invalidPage = await request('/api/recommendations/trending?page=0');
  assert.equal(invalidPage.status, 400);
});
