import type { 
  KnnModelArtifact, 
  KnnPredictionResult, 
  NeighborResult, 
  VectorSample, 
  GrievanceSample 
} from './types.ts';
import { TfIdfVectorizer, cosineSimilaritySparse } from './tfidf.ts';

export class KnnTextClassifier {
  private k: number;
  private similarityThreshold: number;
  private vectorizer: TfIdfVectorizer;
  private trainingSamples: VectorSample[] = [];

  constructor(k: number = 3, similarityThreshold: number = 0.18) {
    this.k = Math.max(1, k);
    this.similarityThreshold = similarityThreshold;
    this.vectorizer = new TfIdfVectorizer();
  }

  public setK(k: number): void {
    this.k = Math.max(1, k);
  }

  public getK(): number {
    return this.k;
  }

  public setSimilarityThreshold(threshold: number): void {
    this.similarityThreshold = threshold;
  }

  public getSimilarityThreshold(): number {
    return this.similarityThreshold;
  }

  /**
   * Fit the classifier on labelled grievance samples.
   */
  public fit(samples: GrievanceSample[]): void {
    if (samples.length === 0) {
      throw new Error('Cannot fit KNN on an empty dataset.');
    }

    // 1. Fit TF-IDF vectorizer on training text only (minDocFreq = 2 to discard hapax legomena/typos)
    const documents = samples.map(s => s.description);
    this.vectorizer.fit(documents, 2);

    // 2. Vectorize all training samples and store with labels
    this.trainingSamples = samples.map(s => {
      const sparse = this.vectorizer.transform(s.description);
      return {
        id: s.id,
        department: s.department,
        departmentId: s.departmentId,
        category: s.category,
        categoryId: s.categoryId,
        indices: sparse.indices,
        values: sparse.values
      };
    });
  }

  /**
   * Classify a citizen grievance description using K-Nearest Neighbors.
   */
  public predict(description: string, kOverride?: number): KnnPredictionResult {
    const activeK = Math.min(kOverride || this.k, this.trainingSamples.length);

    if (!description || description.trim().length === 0) {
      return {
        predictedDepartment: 'Municipality',
        predictedDepartmentId: '',
        predictedCategory: 'General',
        predictedCategoryId: '',
        confidence: 0,
        isLowConfidence: true,
        k: activeK,
        topNeighbors: [],
        explanation: 'Description is empty. Manual department and category selection required.'
      };
    }

    // 1. Transform query into L2-normalized sparse TF-IDF vector
    const queryVector = this.vectorizer.transform(description);

    if (queryVector.indices.length === 0 || this.trainingSamples.length === 0) {
      return {
        predictedDepartment: 'Municipality',
        predictedDepartmentId: '',
        predictedCategory: 'General',
        predictedCategoryId: '',
        confidence: 0,
        isLowConfidence: true,
        k: activeK,
        topNeighbors: [],
        explanation: 'No known civic terms identified in description. Manual selection recommended.'
      };
    }

    // 2. Compute cosine similarity against all training samples
    const scoredSamples: { sample: VectorSample; similarity: number }[] = [];

    for (const sample of this.trainingSamples) {
      const sim = cosineSimilaritySparse(queryVector, {
        indices: sample.indices,
        values: sample.values
      });
      scoredSamples.push({ sample, similarity: sim });
    }

    // 3. Sort by similarity descending (highest similarity / lowest cosine distance first)
    scoredSamples.sort((a, b) => b.similarity - a.similarity);

    // 4. Retrieve top K neighbors
    const kNeighbors = scoredSamples.slice(0, activeK);
    const topNeighbors: NeighborResult[] = kNeighbors.map(n => ({
      sampleId: n.sample.id,
      department: n.sample.department,
      category: n.sample.category,
      similarity: Number(n.similarity.toFixed(4)),
      distance: Number((1.0 - n.similarity).toFixed(4))
    }));

    const maxSimilarity = kNeighbors.length > 0 ? kNeighbors[0].similarity : 0;

    // 5. Check similarity threshold for unknown/out-of-domain complaints
    const isBelowThreshold = maxSimilarity < this.similarityThreshold;

    // 6. Weighted voting for Department
    // Weight = similarity / (distance + 1e-4)
    const deptWeights: Map<string, { weight: number; id: string; count: number }> = new Map();

    let totalWeight = 0;
    for (const { sample, similarity } of kNeighbors) {
      const distance = 1.0 - similarity;
      const weight = similarity / (distance + 1e-4);
      totalWeight += weight;

      const existing = deptWeights.get(sample.department) || { weight: 0, id: sample.departmentId, count: 0 };
      existing.weight += weight;
      existing.count += 1;
      deptWeights.set(sample.department, existing);
    }

    let bestDept = '';
    let bestDeptId = '';
    let highestDeptWeight = -1;
    let bestDeptCount = 0;

    for (const [dept, data] of deptWeights.entries()) {
      if (data.weight > highestDeptWeight) {
        highestDeptWeight = data.weight;
        bestDept = dept;
        bestDeptId = data.id;
        bestDeptCount = data.count;
      }
    }

    // 7. Category Resolution within predicted Department
    const deptCategoriesInTraining = new Set(
      this.trainingSamples
        .filter(s => s.department === bestDept)
        .map(s => s.category)
    );

    const catWeights: Map<string, { weight: number; id: string; count: number }> = new Map();
    let totalDeptCatWeight = 0;

    for (const { sample, similarity } of kNeighbors) {
      if (sample.department === bestDept) {
        const distance = 1.0 - similarity;
        const weight = similarity / (distance + 1e-4);
        totalDeptCatWeight += weight;
        const existing = catWeights.get(sample.category) || { weight: 0, id: sample.categoryId, count: 0 };
        existing.weight += weight;
        existing.count += 1;
        catWeights.set(sample.category, existing);
      }
    }

    let bestCat = '';
    let bestCatId = '';
    let highestCatWeight = -1;
    let bestCatCount = 0;

    for (const [cat, data] of catWeights.entries()) {
      if (data.weight > highestCatWeight) {
        highestCatWeight = data.weight;
        bestCat = cat;
        bestCatId = data.id;
        bestCatCount = data.count;
      }
    }

    // Determine if category evidence is sufficient:
    // Case A: Department only has 1 category defined in training data (e.g. Water Supply, Electricity, Public Works)
    // Case B: Department has multiple categories, and top category has decisive majority (>= 60% of department weight)
    let isCategoryAmbiguous = false;
    if (deptCategoriesInTraining.size === 1) {
      // Single category for this department
      if (!bestCat) {
        const matching = this.trainingSamples.find(s => s.department === bestDept);
        if (matching) {
          bestCat = matching.category;
          bestCatId = matching.categoryId;
        }
      }
    } else {
      // Multiple categories in department (e.g. Municipality, Education)
      const catConsensus = totalDeptCatWeight > 0 ? highestCatWeight / totalDeptCatWeight : 0;
      if (bestCatCount >= 1 && catConsensus >= 0.58 && maxSimilarity >= this.similarityThreshold) {
        isCategoryAmbiguous = false;
      } else {
        // Evidence is insufficient or split between categories
        isCategoryAmbiguous = true;
        bestCat = '';
        bestCatId = '';
      }
    }

    // 8. Compute Calibrated Confidence Score
    // Consensus ratio = weight of winning department / total weight
    const consensusRatio = totalWeight > 0 ? highestDeptWeight / totalWeight : 0;
    const avgSim = kNeighbors.reduce((acc, n) => acc + n.similarity, 0) / (kNeighbors.length || 1);

    // Scale text cosine similarity to [0, 1] range: baseline threshold (0.12) to strong match (0.55)
    const scaledSim = Math.max(0.0, Math.min(1.0, (maxSimilarity - 0.12) / 0.43));
    const scaledAvg = Math.max(0.0, Math.min(1.0, (avgSim - 0.10) / 0.40));

    // Check if query matched fewer than 2 distinct civic terms (isolated single-word overlap)
    const isSingleWordIsolatedMatch = queryVector.indices.length < 2;

    // Blended calibrated confidence metric: 40% peak similarity, 30% average neighbor similarity, 30% consensus
    let rawConfidence = (scaledSim * 0.40) + (scaledAvg * 0.30) + (consensusRatio * 0.30);
    if (isSingleWordIsolatedMatch && consensusRatio < 0.70) {
      rawConfidence *= 0.5;
    }
    const confidence = Number(Math.max(0.05, Math.min(0.98, rawConfidence)).toFixed(3));

    // Low confidence for department if:
    // - Peak similarity is below threshold (out of domain / unrelated text)
    // - Or department neighbor consensus is weak (< 70% consensus unless at least 42% of neighbors vote for it)
    // - Or overall calibrated confidence is too low (< 0.28)
    // - Or single word match with weak consensus / low similarity
    const hasStrongConsensus = consensusRatio >= 0.70 || (consensusRatio >= 0.55 && (bestDeptCount / activeK) >= 0.42);

    const isLowConfidence = isBelowThreshold || 
      !hasStrongConsensus || 
      confidence < 0.28 || 
      (isSingleWordIsolatedMatch && (consensusRatio < 0.70 || maxSimilarity < 0.30));

    // 9. Explanation
    const neighborSummary = topNeighbors
      .map((n, idx) => `#${idx + 1} ${n.department} (${n.category}) [sim: ${(n.similarity * 100).toFixed(1)}%]`)
      .join(', ');

    let explanation = '';
    if (isBelowThreshold) {
      explanation = `KNN similarity (${(maxSimilarity * 100).toFixed(1)}%) is below confidence threshold (${(this.similarityThreshold * 100).toFixed(1)}%). Recommended to verify department manually.`;
    } else if (isLowConfidence) {
      explanation = `Neighbor votes are split without a clear majority (${(consensusRatio * 100).toFixed(0)}% consensus for ${bestDept}). Recommended to select department manually.`;
    } else if (isCategoryAmbiguous) {
      explanation = `KNN identified department as ${bestDept} with ${(confidence * 100).toFixed(0)}% confidence, but category evidence is ambiguous. Please select category manually.`;
    } else {
      explanation = `KNN classified as ${bestDept} → ${bestCat} (${bestDeptCount}/${activeK} nearest neighbors agreement, peak similarity ${(maxSimilarity * 100).toFixed(1)}%). Nearest: ${neighborSummary}.`;
    }

    return {
      predictedDepartment: bestDept,
      predictedDepartmentId: bestDeptId,
      predictedCategory: bestCat,
      predictedCategoryId: bestCatId,
      confidence,
      isLowConfidence,
      isCategoryAmbiguous,
      k: activeK,
      topNeighbors,
      explanation
    };
  }

  /**
   * Serialize model artifact for persistent storage.
   */
  public exportArtifact(metadata: KnnModelArtifact['metadata']): KnnModelArtifact {
    return {
      version: '1.0.0',
      trainedAt: new Date().toISOString(),
      k: this.k,
      similarityThreshold: this.similarityThreshold,
      tfidf: this.vectorizer.toModelData(),
      trainingSamples: this.trainingSamples,
      metadata
    };
  }

  /**
   * Load trained model from artifact.
   */
  public loadArtifact(artifact: KnnModelArtifact): void {
    this.k = artifact.k;
    this.similarityThreshold = artifact.similarityThreshold || 0.18;
    this.vectorizer = new TfIdfVectorizer(artifact.tfidf);
    this.trainingSamples = artifact.trainingSamples;
  }

  public vectorize(text: string) {
    return this.vectorizer.transform(text);
  }

  public getVectorizer(): TfIdfVectorizer {
    return this.vectorizer;
  }
}
