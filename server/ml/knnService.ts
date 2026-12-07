import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { KnnModelArtifact, KnnPredictionResult } from './types.ts';
import { KnnTextClassifier } from './knnClassifier.ts';

const currentDir = typeof __dirname !== 'undefined'
  ? __dirname
  : path.resolve(process.cwd(), 'server/ml');
const MODEL_PATH = path.resolve(currentDir, 'model/knn_model.json');
const DATASET_PATH = path.resolve(currentDir, 'data/dataset.json');

class KnnService {
  private classifier: KnnTextClassifier | null = null;
  private isLoaded: boolean = false;
  private artifact: KnnModelArtifact | null = null;

  constructor() {
    this.init();
  }

  public init(): boolean {
    try {
      if (fs.existsSync(MODEL_PATH)) {
        const raw = fs.readFileSync(MODEL_PATH, 'utf-8');
        const artifact: KnnModelArtifact = JSON.parse(raw);
        const classifier = new KnnTextClassifier();
        classifier.loadArtifact(artifact);
        this.classifier = classifier;
        this.artifact = artifact;
        this.isLoaded = true;
        console.log(`[KNN Service] Model loaded successfully (v${artifact.version}, K=${artifact.k}, ${artifact.trainingSamples.length} training vectors, ${artifact.metadata.categories.length} categories).`);
        return true;
      } else if (fs.existsSync(DATASET_PATH)) {
        // Fallback: If pre-saved model artifact is absent, train in-memory from dataset
        console.warn('[KNN Service] Model artifact not found at model/knn_model.json. Bootstrapping directly from dataset.json...');
        const rawDataset = fs.readFileSync(DATASET_PATH, 'utf-8');
        const dataset = JSON.parse(rawDataset);
        const classifier = new KnnTextClassifier(3, 0.18);
        classifier.fit(dataset);
        this.classifier = classifier;
        this.isLoaded = true;
        console.log(`[KNN Service] In-memory model trained successfully on ${dataset.length} samples.`);
        return true;
      } else {
        console.warn('[KNN Service] No model artifact or dataset found.');
        this.isLoaded = false;
        return false;
      }
    } catch (err: any) {
      console.error('[KNN Service] Error initializing KNN classifier:', err?.message || err);
      this.isLoaded = false;
      return false;
    }
  }

  public isAvailable(): boolean {
    return this.isLoaded && this.classifier !== null;
  }

  public classify(description: string, k?: number): KnnPredictionResult | null {
    if (!this.classifier || !this.isLoaded) {
      const initialized = this.init();
      if (!initialized || !this.classifier) {
        return null;
      }
    }

    try {
      return this.classifier.predict(description, k);
    } catch (err: any) {
      console.error('[KNN Service] Classification inference error:', err?.message || err);
      return null;
    }
  }

  public vectorize(text: string) {
    if (!this.classifier || !this.isLoaded) {
      const initialized = this.init();
      if (!initialized || !this.classifier) {
        return null;
      }
    }
    return this.classifier.vectorize(text);
  }

  public getModelInfo(): {
    version: string;
    k: number;
    similarityThreshold: number;
    totalTrainingSamples: number;
    departments: string[];
    categories: string[];
    metrics?: KnnModelArtifact['metadata']['evaluationMetrics'];
  } | null {
    if (!this.artifact) {
      return this.classifier ? {
        version: '1.0.0-in-memory',
        k: this.classifier.getK(),
        similarityThreshold: this.classifier.getSimilarityThreshold(),
        totalTrainingSamples: (this.classifier as any).trainingSamples?.length || 0,
        departments: [],
        categories: []
      } : null;
    }

    return {
      version: this.artifact.version,
      k: this.artifact.k,
      similarityThreshold: this.artifact.similarityThreshold,
      totalTrainingSamples: this.artifact.trainingSamples.length,
      departments: this.artifact.metadata.departments,
      categories: this.artifact.metadata.categories,
      metrics: this.artifact.metadata.evaluationMetrics
    };
  }
}

export const knnService = new KnnService();
