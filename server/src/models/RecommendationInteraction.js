import mongoose from 'mongoose';

const recommendationInteractionSchema = new mongoose.Schema(
  {
    book: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Book',
      required: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      default: null,
    },
    guestId: {
      type: String,
      default: null,
    },
    actorKey: {
      type: String,
      required: true,
    },
    event: {
      type: String,
      enum: ['view'],
      required: true,
    },
    windowKey: {
      type: String,
      required: true,
    },
    expiresAt: {
      type: Date,
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

recommendationInteractionSchema.index(
  { actorKey: 1, book: 1, event: 1, windowKey: 1 },
  { unique: true }
);
recommendationInteractionSchema.index({ user: 1, createdAt: -1 });
recommendationInteractionSchema.index({ guestId: 1, createdAt: -1 });
recommendationInteractionSchema.index({ book: 1, createdAt: -1 });
recommendationInteractionSchema.index({ event: 1, createdAt: -1, book: 1 });
recommendationInteractionSchema.index({ expiresAt: 1 }, { expireAfterSeconds: 0 });

export const RecommendationInteraction =
  mongoose.models.RecommendationInteraction ||
  mongoose.model('RecommendationInteraction', recommendationInteractionSchema);
