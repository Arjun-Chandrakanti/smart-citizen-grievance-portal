import type { TfIdfModelData } from './types.ts';
import { preprocessText } from './preprocessor.ts';

export interface SparseVector {
  indices: number[];
  values: number[];
}

export class TfIdfVectorizer {
  private vocabulary: Map<string, number> = new Map(); // term -> feature index
  private idf: number[] = [];
  private numDocuments: number = 0;

  constructor(modelData?: TfIdfModelData) {
    if (modelData) {
      this.loadModelData(modelData);
    }
  }

  /**
   * Fit the vectorizer on a corpus of text documents.
   * Learns vocabulary and calculates inverse document frequencies (IDF).
   */
  public fit(documents: string[], minDocFreq: number = 1): void {
    this.vocabulary.clear();
    this.idf = [];
    this.numDocuments = documents.length;

    // 1. Calculate document frequency for each term
    const docFrequency: Map<string, number> = new Map();

    const preprocessedDocs = documents.map(doc => {
      const { terms } = preprocessText(doc);
      const uniqueTerms = new Set(terms);
      for (const term of uniqueTerms) {
        docFrequency.set(term, (docFrequency.get(term) || 0) + 1);
      }
      return terms;
    });

    // 2. Build vocabulary (filtered by minDocFreq)
    let featureIndex = 0;
    const sortedTerms = Array.from(docFrequency.keys()).sort();

    for (const term of sortedTerms) {
      const df = docFrequency.get(term) || 0;
      if (df >= minDocFreq) {
        this.vocabulary.set(term, featureIndex++);
      }
    }

    // 3. Compute smoothed IDF: log((1 + N) / (1 + df)) + 1
    this.idf = new Array(this.vocabulary.size);
    for (const [term, idx] of this.vocabulary.entries()) {
      const df = docFrequency.get(term) || 0;
      const idfValue = Math.log((1 + this.numDocuments) / (1 + df)) + 1.0;
      this.idf[idx] = idfValue;
    }
  }

  /**
   * Transform a text document into an L2-normalized sparse TF-IDF vector.
   */
  public transform(text: string): SparseVector {
    const { terms } = preprocessText(text);
    if (terms.length === 0 || this.vocabulary.size === 0) {
      return { indices: [], values: [] };
    }

    // 1. Term counts in document
    const termCounts: Map<number, number> = new Map();
    for (const term of terms) {
      const idx = this.vocabulary.get(term);
      if (idx !== undefined) {
        termCounts.set(idx, (termCounts.get(idx) || 0) + 1);
      }
    }

    if (termCounts.size === 0) {
      return { indices: [], values: [] };
    }

    // 2. Calculate TF * IDF (using sublinear TF: 1 + log(count))
    const indices: number[] = [];
    const values: number[] = [];
    let sumSquared = 0;

    const sortedIndices = Array.from(termCounts.keys()).sort((a, b) => a - b);

    for (const idx of sortedIndices) {
      const count = termCounts.get(idx)!;
      const tf = 1.0 + Math.log(count);
      const tfidf = tf * (this.idf[idx] || 1.0);

      indices.push(idx);
      values.push(tfidf);
      sumSquared += tfidf * tfidf;
    }

    // 3. L2 Normalization (unit vector)
    const norm = Math.sqrt(sumSquared);
    if (norm > 0) {
      for (let i = 0; i < values.length; i++) {
        values[i] = values[i] / norm;
      }
    }

    return { indices, values };
  }

  /**
   * Export internal parameters for serialization.
   */
  public toModelData(): TfIdfModelData {
    const vocabObj: Record<string, number> = {};
    for (const [k, v] of this.vocabulary.entries()) {
      vocabObj[k] = v;
    }

    return {
      vocabulary: vocabObj,
      idf: this.idf,
      numDocuments: this.numDocuments
    };
  }

  /**
   * Load trained parameters from serialized data.
   */
  public loadModelData(data: TfIdfModelData): void {
    this.vocabulary = new Map(Object.entries(data.vocabulary));
    this.idf = data.idf;
    this.numDocuments = data.numDocuments;
  }

  public getVocabSize(): number {
    return this.vocabulary.size;
  }
}

/**
 * Fast cosine similarity between two L2-normalized sparse vectors.
 * Since both vectors are unit vectors (||u|| = 1, ||v|| = 1),
 * cosine_similarity(u, v) = u · v (dot product).
 */
export function cosineSimilaritySparse(v1: SparseVector, v2: SparseVector): number {
  let i = 0;
  let j = 0;
  let dotProduct = 0;

  const len1 = v1.indices.length;
  const len2 = v2.indices.length;

  while (i < len1 && j < len2) {
    const idx1 = v1.indices[i];
    const idx2 = v2.indices[j];

    if (idx1 === idx2) {
      dotProduct += v1.values[i] * v2.values[j];
      i++;
      j++;
    } else if (idx1 < idx2) {
      i++;
    } else {
      j++;
    }
  }

  // Ensure result within [-1, 1], and clamped to [0, 1] for TF-IDF non-negative vectors
  return Math.max(0, Math.min(1, dotProduct));
}

/**
 * Cosine distance: 1 - cosine_similarity.
 */
export function cosineDistance(v1: SparseVector, v2: SparseVector): number {
  return 1 - cosineSimilaritySparse(v1, v2);
}
