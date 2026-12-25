import React, { useCallback, useEffect, useState } from 'react';
import {
  ArrowRight,
  Compass,
  Flame,
  History,
  LockKeyhole,
  Library,
  Sparkles,
} from 'lucide-react';
import { Link } from 'react-router-dom';
import { BookCard } from '../components/BookCard.jsx';
import { useAuth } from '../context/AuthContext.jsx';
import { apiRequest } from '../lib/api.js';

const SECTIONS = [
  {
    key: 'recommended',
    title: 'Recommended for you',
    description: 'Books that match the subjects and titles you explore.',
    Icon: Sparkles,
    emptyMessage: 'Explore a few books to make these recommendations personal.',
  },
  {
    key: 'becauseYouViewed',
    title: 'Because you viewed',
    description: 'Similar books based on your latest book visit.',
    Icon: Library,
    emptyMessage: 'Open a book detail page and similar books will appear here.',
  },
  {
    key: 'trending',
    title: 'Trending books',
    description: 'Popular books from views and recent borrowing activity.',
    Icon: Flame,
    emptyMessage: 'There are no trending books yet.',
  },
  {
    key: 'discoverMore',
    title: 'Discover more',
    description: 'Explore familiar subjects and branch into other categories.',
    Icon: Compass,
    emptyMessage: 'More books will appear here as the library grows.',
  },
  {
    key: 'recentlyViewed',
    title: 'Recently viewed',
    description: 'Available books you have opened recently.',
    Icon: History,
    emptyMessage: 'Books you visit will be collected here for this account or browser.',
  },
];

function BookGrid({ books }) {
  if (books.length === 0) return null;

  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {books.map((book) => (
        <BookCard key={book._id} book={book} />
      ))}
    </div>
  );
}

function LoadingGrid() {
  return (
    <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
      {[1, 2, 3, 4].map((item) => (
        <div
          key={item}
          className="bb-card h-80 animate-pulse bg-white/70"
          aria-hidden="true"
        />
      ))}
    </div>
  );
}

export function ForYouPage() {
  const { user, loading: authLoading } = useAuth();
  const [recommendations, setRecommendations] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [reloadKey, setReloadKey] = useState(0);

  const loadRecommendations = useCallback(async () => {
    if (authLoading) return;

    if (!user) {
      setRecommendations(null);
      setError('');
      setLoading(false);
      return;
    }

    setLoading(true);
    setError('');

    try {
      const params = new URLSearchParams({ limit: '8' });
      const result = await apiRequest(
        `/recommendations/for-you?${params.toString()}`
      );
      setRecommendations(result);
    } catch (err) {
      setError(err.message || 'Could not load book recommendations.');
    } finally {
      setLoading(false);
    }
  }, [authLoading, user?._id, reloadKey]);

  useEffect(() => {
    loadRecommendations();
  }, [loadRecommendations]);

  return (
    <div className="space-y-9 pb-16">
      <section className="relative overflow-hidden rounded-3xl bg-forest px-6 py-9 text-white shadow-soft sm:px-10 sm:py-11">
        <div className="pointer-events-none absolute -right-10 -top-20 h-64 w-64 rounded-full bg-emerald-300/15 blur-3xl" />
        <div className="relative max-w-3xl">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-forest-100">
            <Sparkles className="h-3.5 w-3.5" />
            Your reading discovery
          </span>
          <h1 className="mt-4 font-display text-3xl font-bold sm:text-4xl">
            For You
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-forest-100 sm:text-base">
            Find your next read from books that match what you have explored and
            what the community is borrowing.
          </p>
          {!loading && !error && (
            <p className="mt-4 text-xs font-medium text-forest-100">
              {recommendations?.personalized
                ? `Recommendations reflect ${recommendations.activityCount} recent reading and borrowing signals.`
                : 'View or borrow books to build your personal recommendations.'}
            </p>
          )}
        </div>
      </section>

      {!loading && !user ? (
        <section className="bb-card flex flex-col items-center p-8 text-center sm:p-12">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest">
            <LockKeyhole className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-ink">
            Sign in to see your recommendations
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
            Your For You book picks are available when you’re signed in, so they
            can reflect the books you’ve viewed and borrowed.
          </p>
          <Link
            to="/auth"
            state={{ from: '/for-you' }}
            className="bb-btn-primary mt-5"
          >
            Sign in
          </Link>
        </section>
      ) : (
        <>
      {error && (
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-2xl border border-red-200 bg-red-50 p-4 text-sm text-red-900 sm:flex-row sm:items-center sm:justify-between"
        >
          <p>{error}</p>
          <button
            type="button"
            onClick={() => setReloadKey((key) => key + 1)}
            className="bb-btn-secondary shrink-0 text-xs"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && !recommendations?.personalized ? (
        <section className="bb-card flex flex-col items-center p-8 text-center sm:p-12">
          <div className="flex h-14 w-14 items-center justify-center rounded-2xl bg-forest-50 text-forest">
            <Compass className="h-7 w-7" />
          </div>
          <h2 className="mt-4 font-display text-2xl font-bold text-ink">
            Your recommendations are waiting
          </h2>
          <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-muted">
            View a few book details or request a borrow. We’ll use your reading
            and borrowing activity to choose books for you.
          </p>
          <Link to="/" className="bb-btn-primary mt-5">
            Explore books
          </Link>
        </section>
      ) : (
        SECTIONS.map(({ key, title, description, Icon, emptyMessage }) => {
          const books = recommendations?.sections?.[key] || [];

          return (
            <section key={key} aria-labelledby={`for-you-${key}`}>
              <div className="mb-4 flex flex-wrap items-end justify-between gap-3">
                <div>
                  <h2
                    id={`for-you-${key}`}
                    className="flex items-center gap-2 font-display text-xl font-bold text-ink sm:text-2xl"
                  >
                    <Icon className="h-5 w-5 text-forest" />
                    {title}
                  </h2>
                  <p className="mt-1 text-sm text-ink-muted">{description}</p>
                </div>
                {key === 'trending' && (
                  <Link
                    to="/"
                    className="inline-flex items-center gap-1 text-xs font-bold text-forest hover:text-forest-600"
                  >
                    Explore all books <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                )}
              </div>

              {loading ? (
                key === 'recommended' ? (
                  <LoadingGrid />
                ) : (
                  <div className="bb-card h-24 animate-pulse bg-white/70" />
                )
              ) : books.length > 0 ? (
                <BookGrid books={books} />
              ) : (
                <div className="bb-card flex min-h-24 items-center justify-between gap-4 p-5">
                  <p className="text-sm text-ink-muted">{emptyMessage}</p>
                  {key === 'recentlyViewed' && (
                    <Link
                      to="/"
                      className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-forest hover:text-forest-600"
                    >
                      Browse books <ArrowRight className="h-3.5 w-3.5" />
                    </Link>
                  )}
                </div>
              )}
            </section>
          );
        })
      )}
        </>
      )}
    </div>
  );
}
