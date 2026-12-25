import mongoose from 'mongoose';
import { Book } from '../models/Book.js';
import {
  ACTIVE_BORROWER_STATUSES,
  BorrowTransaction,
} from '../models/BorrowTransaction.js';
import { RecommendationInteraction } from '../models/RecommendationInteraction.js';
import { AppError } from '../utils/errors.js';
import {
  buildBookFeatureIndex,
  scoreBookIndices,
} from './recommendationSimilarity.js';

const FEATURE_CACHE_TTL_MS = 60 * 1000;
const TRENDING_WINDOW_MS = 7 * 24 * 60 * 60 * 1000;
const HISTORY_WINDOW_MS = 180 * 24 * 60 * 60 * 1000;
const VIEW_WINDOW_MS = 30 * 60 * 1000;
const INTERACTION_RETENTION_MS = 180 * 24 * 60 * 60 * 1000;
const MAX_CATALOG_BOOKS = 1200;

let featureCache = null;
let trendingCache = null;

export function invalidateBookRecommendationCache() {
  featureCache = null;
}

async function getFeatureIndex() {
  if (featureCache && Date.now() - featureCache.cachedAt < FEATURE_CACHE_TTL_MS) {
    return featureCache.index;
  }

  const books = await Book.find({})
    .select(
      '_id owner title author category description location condition securityDeposit updatedAt'
    )
    .sort({ updatedAt: -1 })
    .limit(MAX_CATALOG_BOOKS)
    .lean();

  featureCache = {
    cachedAt: Date.now(),
    index: buildBookFeatureIndex(books),
  };

  return featureCache.index;
}

async function getAvailableIndices(index, userId = null) {
  if (index.books.length === 0) return [];

  const filter = {
    _id: { $in: index.books.map((book) => book._id) },
    status: 'available',
  };
  if (userId) filter.owner = { $ne: userId };

  const availableIds = new Set(
    (await Book.find(filter).select('_id').lean()).map((book) =>
      String(book._id)
    )
  );

  return index.books.reduce((indices, book, indexValue) => {
    if (availableIds.has(String(book._id))) indices.push(indexValue);
    return indices;
  }, []);
}

async function loadBooksInOrder(ids, userId = null) {
  if (ids.length === 0) return [];

  const filter = {
    _id: { $in: ids },
    status: 'available',
  };
  if (userId) filter.owner = { $ne: userId };

  const books = await Book.find(filter)
    .populate('owner', 'name avatarUrl location role')
    .lean();
  const booksById = new Map(books.map((book) => [String(book._id), book]));

  return ids.map((id) => booksById.get(String(id))).filter(Boolean);
}

async function getPopularityScores() {
  if (trendingCache && Date.now() - trendingCache.cachedAt < FEATURE_CACHE_TTL_MS) {
    return trendingCache.scores;
  }

  const since = new Date(Date.now() - TRENDING_WINDOW_MS);
  const [viewCounts, borrowingScores] = await Promise.all([
    RecommendationInteraction.aggregate([
      { $match: { event: 'view', createdAt: { $gte: since } } },
      { $group: { _id: '$book', views: { $sum: 1 } } },
    ]),
    BorrowTransaction.aggregate([
      {
        $match: {
          createdAt: { $gte: since },
          status: { $in: [...ACTIVE_BORROWER_STATUSES, 'returned'] },
        },
      },
      {
        $group: {
          _id: '$book',
          score: {
            $sum: {
              $cond: [
                {
                  $in: [
                    '$status',
                    ['borrowed', 'return_requested', 'returned'],
                  ],
                },
                6,
                4,
              ],
            },
          },
        },
      },
    ]),
  ]);

  const rawScores = new Map();
  for (const row of viewCounts) {
    rawScores.set(String(row._id), row.views);
  }
  for (const row of borrowingScores) {
    const bookId = String(row._id);
    rawScores.set(bookId, (rawScores.get(bookId) || 0) + row.score);
  }

  const maxScore = Math.max(0, ...rawScores.values());
  const scores = new Map(
    [...rawScores].map(([bookId, score]) => [
      bookId,
      maxScore ? Math.log1p(score) / Math.log1p(maxScore) : 0,
    ])
  );

  trendingCache = { cachedAt: Date.now(), scores };
  return scores;
}

function getRankingScore(score, book, popularityScores) {
  const popularity = popularityScores.get(String(book._id)) || 0;
  return score * 0.82 + popularity * 0.18;
}

async function rankIndices(index, candidates, seedWeights, popularityScores) {
  const similarityScores = await scoreBookIndices(
    index,
    seedWeights,
    candidates
  );

  return similarityScores
    .map(({ index: bookIndex, score }) => ({
      index: bookIndex,
      id: String(index.books[bookIndex]._id),
      score: getRankingScore(score, index.books[bookIndex], popularityScores),
    }))
    .sort((a, b) => b.score - a.score);
}

function selectIds(ranked, limit, excludedIds) {
  const ids = [];

  for (const item of ranked) {
    if (excludedIds.has(item.id)) continue;
    excludedIds.add(item.id);
    ids.push(item.id);
    if (ids.length >= limit) break;
  }

  return ids;
}

function addWeight(weights, bookId, weight) {
  const key = String(bookId);
  if (!key || key === 'undefined' || key === 'null') return;
  weights.set(key, Math.min(8, (weights.get(key) || 0) + weight));
}

async function getViewerHistory({ userId, guestId }) {
  const historyFilter = {
    createdAt: { $gte: new Date(Date.now() - HISTORY_WINDOW_MS) },
  };
  if (userId) historyFilter.user = userId;
  else if (guestId) historyFilter.guestId = guestId;
  else return { interactions: [], transactions: [] };

  const transactionQuery = userId
    ? BorrowTransaction.find({
        borrower: userId,
        createdAt: {
          $gte: new Date(Date.now() - HISTORY_WINDOW_MS),
        },
        status: { $in: [...ACTIVE_BORROWER_STATUSES, 'returned'] },
      })
        .sort({ updatedAt: -1 })
        .limit(100)
        .select('book status createdAt updatedAt')
        .lean()
    : Promise.resolve([]);

  const [interactions, transactions] = await Promise.all([
    RecommendationInteraction.find(historyFilter)
      .sort({ createdAt: -1 })
      .limit(100)
      .select('book event createdAt')
      .lean(),
    transactionQuery,
  ]);

  return { interactions, transactions };
}

function buildInterestProfile(index, interactions, transactions) {
  const weights = new Map();

  for (const interaction of interactions) {
    if (interaction.event === 'view') {
      const age = Math.max(0, Date.now() - new Date(interaction.createdAt).getTime());
      const recency = Math.max(0.35, 1 - age / HISTORY_WINDOW_MS);
      addWeight(weights, interaction.book, recency);
    }
  }

  for (const transaction of transactions) {
    const baseWeight =
      ['borrowed', 'return_requested', 'returned'].includes(transaction.status)
        ? 6
        : 4;
    const activityDate = transaction.updatedAt || transaction.createdAt;
    const age = Math.max(0, Date.now() - new Date(activityDate).getTime());
    const recency = Math.max(0.35, 1 - age / HISTORY_WINDOW_MS);
    addWeight(weights, transaction.book, baseWeight * recency);
  }

  const categoryWeights = new Map();
  for (const [bookId, weight] of weights) {
    const indexValue = index.indexById.get(bookId);
    const category = indexValue === undefined
      ? ''
      : index.books[indexValue].category;
    if (category) {
      categoryWeights.set(
        category,
        (categoryWeights.get(category) || 0) + weight
      );
    }
  }

  return { weights, categoryWeights };
}

function uniqueViewedIds(interactions, availableIds) {
  const ids = [];
  const seen = new Set();

  for (const interaction of interactions) {
    const id = String(interaction.book);
    if (!seen.has(id) && availableIds.has(id)) {
      seen.add(id);
      ids.push(id);
    }
  }

  return ids;
}

function orderByPopularity(index, candidates, popularityScores) {
  return candidates
    .map((bookIndex) => ({
      index: bookIndex,
      id: String(index.books[bookIndex]._id),
      score: popularityScores.get(String(index.books[bookIndex]._id)) || 0,
      createdAt: new Date(index.books[bookIndex].updatedAt || 0).getTime(),
    }))
    .sort((a, b) => b.score - a.score || b.createdAt - a.createdAt);
}

function paginationSchemaValues(page = 1, limit = 8) {
  return {
    page,
    limit,
    offset: (page - 1) * limit,
  };
}

function paginateIds(ids, { page, limit }) {
  const offset = (page - 1) * limit;
  return {
    ids: ids.slice(offset, offset + limit),
    page,
    limit,
    total: ids.length,
    hasMore: offset + limit < ids.length,
  };
}

export async function recordBookView({ bookId, userId = null, guestId = null }) {
  if (!mongoose.isValidObjectId(bookId)) {
    throw new AppError(404, 'Book not found.', 'BOOK_NOT_FOUND');
  }

  const exists = await Book.exists({ _id: bookId });
  if (!exists) throw new AppError(404, 'Book not found.', 'BOOK_NOT_FOUND');

  if (!userId && !guestId) {
    throw new AppError(
      400,
      'A guest session is required to record this view.',
      'GUEST_SESSION_REQUIRED'
    );
  }

  const now = new Date();
  const actorKey = userId ? `user:${userId}` : `guest:${guestId}`;
  const windowKey = String(Math.floor(now.getTime() / VIEW_WINDOW_MS));
  const filter = {
    actorKey,
    book: bookId,
    event: 'view',
    windowKey,
  };

  try {
    const result = await RecommendationInteraction.updateOne(
      filter,
      {
        $setOnInsert: {
          user: userId,
          guestId: userId ? null : guestId,
          expiresAt: new Date(now.getTime() + INTERACTION_RETENTION_MS),
        },
      },
      { upsert: true }
    );
    if (result.upsertedCount > 0) trendingCache = null;
  } catch (error) {
    if (error?.code !== 11000) throw error;
  }

  return { tracked: true };
}

export async function getTrendingBooks({
  page = 1,
  limit = 8,
} = {}) {
  const index = await getFeatureIndex();
  const candidates = await getAvailableIndices(index);
  const popularityScores = await getPopularityScores();
  const ranked = orderByPopularity(index, candidates, popularityScores);
  const result = paginateIds(
    ranked.map((item) => item.id),
    paginationSchemaValues(page, limit)
  );

  return {
    books: await loadBooksInOrder(result.ids),
    page: result.page,
    limit: result.limit,
    total: result.total,
    hasMore: result.hasMore,
  };
}

export async function getRecentlyViewedBooks({
  userId = null,
  guestId = null,
  page = 1,
  limit = 8,
} = {}) {
  const { interactions } = await getViewerHistory({ userId, guestId });
  const index = await getFeatureIndex();
  const available = new Set(
    (await getAvailableIndices(index, userId)).map((bookIndex) =>
      String(index.books[bookIndex]._id)
    )
  );
  const ids = uniqueViewedIds(interactions, available);
  const result = paginateIds(ids, paginationSchemaValues(page, limit));

  return {
    books: await loadBooksInOrder(result.ids, userId),
    page: result.page,
    limit: result.limit,
    total: result.total,
    hasMore: result.hasMore,
  };
}

export async function getSimilarBooks({
  bookId,
  userId = null,
  page = 1,
  limit = 8,
} = {}) {
  if (!mongoose.isValidObjectId(bookId)) {
    throw new AppError(404, 'Book not found.', 'BOOK_NOT_FOUND');
  }

  const seed = await Book.findById(bookId).select('_id').lean();
  if (!seed) throw new AppError(404, 'Book not found.', 'BOOK_NOT_FOUND');

  const index = await getFeatureIndex();
  const seedIndex = index.indexById.get(String(seed._id));
  if (seedIndex === undefined) {
    return { bookId: String(seed._id), books: [], page, limit, total: 0, hasMore: false };
  }

  const candidates = await getAvailableIndices(index, userId);
  const candidateIndices = candidates.filter(
    (indexValue) => String(index.books[indexValue]._id) !== String(seed._id)
  );
  const ranked = await rankIndices(
    index,
    candidateIndices,
    new Map([[String(seed._id), 1]]),
    await getPopularityScores()
  );
  const result = paginateIds(
    ranked.map((item) => item.id),
    paginationSchemaValues(page, limit)
  );

  return {
    bookId: String(seed._id),
    books: await loadBooksInOrder(result.ids, userId),
    page: result.page,
    limit: result.limit,
    total: result.total,
    hasMore: result.hasMore,
  };
}

export async function getForYou({
  userId = null,
  guestId = null,
  limit = 8,
} = {}) {
  const [index, history] = await Promise.all([
    getFeatureIndex(),
    getViewerHistory({ userId, guestId }),
  ]);

  const { interactions, transactions } = history;
  const { weights, categoryWeights } = buildInterestProfile(
    index,
    interactions,
    transactions
  );
  const personalized = weights.size > 0;
  const emptySections = {
    recommended: [],
    becauseYouViewed: [],
    trending: [],
    discoverMore: [],
    recentlyViewed: [],
  };

  if (!personalized) {
    return {
      personalized: false,
      activityCount: 0,
      sections: emptySections,
    };
  }

  const [candidateIndices, popularityScores] = await Promise.all([
    getAvailableIndices(index, userId),
    getPopularityScores(),
  ]);
  const availableIds = new Set(
    candidateIndices.map((indexValue) =>
      String(index.books[indexValue]._id)
    )
  );
  const recentIds = uniqueViewedIds(interactions, availableIds).slice(0, limit);
  const excluded = new Set(recentIds);
  const trendRanking = orderByPopularity(
    index,
    candidateIndices,
    popularityScores
  );

  const profileRanking = await rankIndices(
    index,
    candidateIndices,
    weights,
    popularityScores
  );
  const recommendedIds = selectIds(profileRanking, limit, excluded);

  let becauseViewedIds = [];
  const latestViewed = interactions.find(
    (interaction) => availableIds.has(String(interaction.book))
  );
  if (latestViewed) {
    const similarRanking = await rankIndices(
      index,
      candidateIndices,
      new Map([[String(latestViewed.book), 1]]),
      popularityScores
    );
    becauseViewedIds = selectIds(similarRanking, limit, excluded);
  }

  const trendingIds = selectIds(trendRanking, limit, excluded);
  const preferredCategories = [...categoryWeights.entries()]
    .sort((a, b) => b[1] - a[1])
    .slice(0, 2)
    .map(([category]) => category);
  let discoverRanking = profileRanking;

  if (preferredCategories.length > 0) {
    discoverRanking = [
      ...profileRanking.filter((item) =>
        preferredCategories.includes(index.books[item.index].category)
      ),
      ...profileRanking,
    ];
  }

  const discoverIds = selectIds(discoverRanking, limit, excluded);
  const allIds = [
    ...new Set([
      ...recommendedIds,
      ...becauseViewedIds,
      ...trendingIds,
      ...discoverIds,
      ...recentIds,
    ]),
  ];
  const books = await loadBooksInOrder(allIds, userId);
  const booksById = new Map(books.map((book) => [String(book._id), book]));
  const toBooks = (ids) => ids.map((id) => booksById.get(id)).filter(Boolean);

  return {
    personalized,
    activityCount: interactions.length + transactions.length,
    sections: {
      recommended: toBooks(recommendedIds),
      becauseYouViewed: toBooks(becauseViewedIds),
      trending: toBooks(trendingIds),
      discoverMore: toBooks(discoverIds),
      recentlyViewed: toBooks(recentIds),
    },
  };
}
