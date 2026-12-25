import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildBookFeatureIndex,
  scoreBookIndices,
} from '../src/services/recommendationSimilarity.js';

test('scores books with overlapping content above unrelated categories', async () => {
  const index = buildBookFeatureIndex([
    {
      _id: 'seed',
      title: 'JavaScript for Web Developers',
      author: 'A. Writer',
      category: 'Programming',
      description: 'Learn coding and browser application development.',
      location: 'Tansen',
      condition: 'Good',
      securityDeposit: 300,
    },
    {
      _id: 'similar',
      title: 'JavaScript Programming Fundamentals',
      author: 'B. Writer',
      category: 'Programming',
      description: 'A practical guide to web coding and software basics.',
      location: 'Palpa',
      condition: 'Like New',
      securityDeposit: 250,
    },
    {
      _id: 'unrelated',
      title: 'Poems from the Mountains',
      author: 'C. Writer',
      category: 'Literature',
      description: 'A collection of poetry and short stories.',
      location: 'Kathmandu',
      condition: 'Fair',
      securityDeposit: 0,
    },
  ]);

  const scores = await scoreBookIndices(
    index,
    new Map([['seed', 1]]),
    [1, 2]
  );

  assert.ok(scores[0].score > scores[1].score);
  assert.ok(scores[0].score <= 1);
});
