import express from 'express';
import { z } from 'zod';
import { optionalAuth, requireAuth } from '../middleware/auth.js';
import { asyncHandler } from '../utils/errors.js';
import {
  getForYou,
  getRecentlyViewedBooks,
  getSimilarBooks,
  getTrendingBooks,
  recordBookView,
} from '../services/recommendationService.js';

const router = express.Router();

const pageQuerySchema = z.object({
  page: z.coerce.number().int().min(1).max(1000).default(1),
  limit: z.coerce.number().int().min(1).max(20).default(8),
  guestId: z.string().uuid().optional(),
});

const forYouQuerySchema = z.object({
  limit: z.coerce.number().int().min(1).max(10).default(8),
});

const trackViewSchema = z.object({
  bookId: z.string().min(1),
  event: z.literal('view'),
  guestId: z.string().uuid().optional(),
});

router.get(
  '/for-you',
  requireAuth,
  asyncHandler(async (req, res) => {
    const query = forYouQuerySchema.parse(req.query);
    const recommendations = await getForYou({
      userId: req.user._id,
      limit: query.limit,
    });

    res.json(recommendations);
  })
);

router.get(
  '/trending',
  asyncHandler(async (req, res) => {
    const query = pageQuerySchema.parse(req.query);
    const result = await getTrendingBooks(query);
    res.json(result);
  })
);

router.get(
  '/recently-viewed',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = pageQuerySchema.parse(req.query);
    const result = await getRecentlyViewedBooks({
      userId: req.user?._id || null,
      guestId: req.user ? null : query.guestId || null,
      page: query.page,
      limit: query.limit,
    });
    res.json(result);
  })
);

router.post(
  '/track',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const body = trackViewSchema.parse(req.body);
    const result = await recordBookView({
      bookId: body.bookId,
      userId: req.user?._id || null,
      guestId: req.user ? null : body.guestId || null,
    });

    res.status(202).json(result);
  })
);

router.get(
  '/:productId',
  optionalAuth,
  asyncHandler(async (req, res) => {
    const query = pageQuerySchema.parse(req.query);
    const result = await getSimilarBooks({
      bookId: req.params.productId,
      userId: req.user?._id || null,
      page: query.page,
      limit: query.limit,
    });
    res.json(result);
  })
);

export default router;
