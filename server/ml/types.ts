export interface GrievanceSample {
  id: string;
  description: string;
  department: string;
  departmentId: string;
  category: string;
  categoryId: string;
}

export interface PreprocessedDocument {
  tokens: string[];
  ngrams: string[];
  terms: string[];
}

export interface TfIdfModelData {
  vocabulary: Record<string, number>; // term -> index
  idf: number[]; // index -> idf weight
  numDocuments: number;
}

export interface VectorSample {
  id: string;
  department: string;
  departmentId: string;
  category: string;
  categoryId: string;
  // Sparse representation for memory efficiency and fast dot product
  indices: number[];
  values: number[];
}

export interface KnnModelArtifact {
  version: string;
  trainedAt: string;
  k: number;
  similarityThreshold: number;
  tfidf: TfIdfModelData;
  trainingSamples: VectorSample[];
  metadata: {
    totalSamples: number;
    trainingCount: number;
    testCount: number;
    departments: string[];
    categories: string[];
    evaluationMetrics: {
      accuracy: number;
      macroPrecision: number;
      macroRecall: number;
      macroF1: number;
      categoryAccuracy: number;
    };
  };
}

export interface NeighborResult {
  sampleId: string;
  department: string;
  category: string;
  similarity: number;
  distance: number;
}

export interface KnnPredictionResult {
  predictedDepartment: string;
  predictedDepartmentId: string;
  predictedCategory: string;
  predictedCategoryId: string;
  confidence: number; // 0 to 1
  isLowConfidence: boolean;
  isCategoryAmbiguous?: boolean;
  k: number;
  topNeighbors: NeighborResult[];
  explanation: string;
}

export interface EvaluationResults {
  accuracy: number;
  categoryAccuracy: number;
  macroPrecision: number;
  macroRecall: number;
  macroF1: number;
  confusionMatrix: {
    labels: string[];
    matrix: number[][]; // [actual][predicted]
  };
  perClassMetrics: Record<string, {
    support: number;
    precision: number;
    recall: number;
    f1Score: number;
  }>;
}
