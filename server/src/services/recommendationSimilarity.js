import * as tf from '@tensorflow/tfjs';

const MAX_FEATURES = 12000;
const STOP_WORDS = new Set([
  'about',
  'also',
  'and',
  'are',
  'book',
  'for',
  'from',
  'have',
  'into',
  'that',
  'the',
  'this',
  'with',
]);

function tokenize(value, maxTokens = 120) {
  return [
    ...new Set(
      String(value || '')
        .normalize('NFKD')
        .replace(/\p{M}/gu, '')
        .toLowerCase()
        .match(/[\p{L}\p{N}]+/gu)
        ?.filter((token) => token.length > 1 && !STOP_WORDS.has(token))
        .slice(0, maxTokens) || []
    ),
  ];
}

function bookFeatures(book) {
  const features = new Map();
  const addTokens = (field, value, weight, maxTokens) => {
    for (const token of tokenize(value, maxTokens)) {
      features.set(`${field}:${token}`, weight);
    }
  };

  if (book.category) features.set(`category:${book.category.toLowerCase()}`, 3);
  if (book.condition) features.set(`condition:${book.condition.toLowerCase()}`, 0.25);
  addTokens('title', book.title, 2.2, 20);
  addTokens('author', book.author, 2, 20);
  addTokens('description', book.description, 0.8, 120);
  addTokens('location', book.location, 0.25, 12);

  const deposit = Math.max(0, Number(book.securityDeposit) || 0);
  features.set('deposit', (Math.log1p(deposit) / Math.log1p(100000)) * 0.4);

  return features;
}

export function buildBookFeatureIndex(books) {
  const featureMaps = books.map(bookFeatures);
  const documentFrequency = new Map();

  for (const features of featureMaps) {
    for (const key of features.keys()) {
      documentFrequency.set(key, (documentFrequency.get(key) || 0) + 1);
    }
  }

  const totalDocuments = Math.max(books.length, 1);
  const vocabulary = [...documentFrequency.entries()]
    .map(([key, frequency]) => ({
      key,
      importance:
        Math.log((totalDocuments + 1) / (frequency + 1)) + 1,
    }))
    .sort((a, b) => b.importance - a.importance)
    .slice(0, MAX_FEATURES)
    .map(({ key }) => key);
  const featureIndex = new Map(vocabulary.map((key, index) => [key, index]));

  const vectors = featureMaps.map((features) => {
    const vector = new Float32Array(vocabulary.length);

    for (const [key, weight] of features) {
      const index = featureIndex.get(key);
      if (index !== undefined) {
        const frequency = documentFrequency.get(key);
        const inverseDocumentFrequency =
          Math.log((totalDocuments + 1) / (frequency + 1)) + 1;
        vector[index] = weight * inverseDocumentFrequency;
      }
    }

    return vector;
  });

  return {
    books,
    vectors,
    indexById: new Map(books.map((book, index) => [String(book._id), index])),
    featureCount: vocabulary.length,
  };
}

export async function scoreBookIndices(index, seedWeights, candidateIndices) {
  if (candidateIndices.length === 0 || index.featureCount === 0) return [];

  const profile = new Float32Array(index.featureCount);

  for (const [bookId, weight] of seedWeights) {
    const seedIndex = index.indexById.get(String(bookId));
    if (seedIndex === undefined || weight <= 0) continue;

    const vector = index.vectors[seedIndex];
    for (let feature = 0; feature < vector.length; feature += 1) {
      profile[feature] += vector[feature] * weight;
    }
  }

  if (!profile.some((value) => value !== 0)) {
    return candidateIndices.map((indexValue) => ({
      index: indexValue,
      score: 0,
    }));
  }

  await tf.ready();

  const candidateData = new Float32Array(
    candidateIndices.length * index.featureCount
  );
  candidateIndices.forEach((bookIndex, row) => {
    candidateData.set(
      index.vectors[bookIndex],
      row * index.featureCount
    );
  });

  const scores = tf.tidy(() => {
    const candidateTensor = tf.tensor2d(candidateData, [
      candidateIndices.length,
      index.featureCount,
    ]);
    const profileTensor = tf.tensor1d(profile);
    const normalizedCandidates = candidateTensor.div(
      tf.maximum(
        tf.norm(candidateTensor, 'euclidean', 1, true),
        tf.scalar(1e-12)
      )
    );
    const normalizedProfile = profileTensor.div(
      tf.maximum(tf.norm(profileTensor), tf.scalar(1e-12))
    );

    return tf
      .matMul(normalizedCandidates, normalizedProfile.expandDims(1))
      .reshape([candidateIndices.length]);
  });

  try {
    const values = await scores.data();
    return candidateIndices.map((bookIndex, position) => ({
      index: bookIndex,
      score: values[position],
    }));
  } finally {
    scores.dispose();
  }
}
