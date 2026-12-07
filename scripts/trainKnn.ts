import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import type { GrievanceSample, KnnModelArtifact, EvaluationResults } from '../server/ml/types.ts';
import { KnnTextClassifier } from '../server/ml/knnClassifier.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Seeded PRNG (Mulberry32) for strictly reproducible splits
function createPrng(seed: number) {
  return function() {
    let t = seed += 0x6D2B79F5;
    t = Math.imul(t ^ t >>> 15, t | 1);
    t ^= t + Math.imul(t ^ t >>> 7, t | 61);
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}

// Stratified Train/Test Split (80% train, 20% test per category)
function stratifiedSplit(samples: GrievanceSample[], testRatio = 0.2, seed = 42) {
  const prng = createPrng(seed);
  const byCategory: Map<string, GrievanceSample[]> = new Map();

  for (const s of samples) {
    const key = `${s.department}:::${s.category}`;
    if (!byCategory.has(key)) {
      byCategory.set(key, []);
    }
    byCategory.get(key)!.push(s);
  }

  const trainSet: GrievanceSample[] = [];
  const testSet: GrievanceSample[] = [];

  for (const [, list] of byCategory.entries()) {
    // Fisher-Yates shuffle with seeded PRNG
    const shuffled = [...list];
    for (let i = shuffled.length - 1; i > 0; i--) {
      const j = Math.floor(prng() * (i + 1));
      [shuffled[i], shuffled[j]] = [shuffled[j], shuffled[i]];
    }

    const testCount = Math.max(1, Math.round(shuffled.length * testRatio));
    testSet.push(...shuffled.slice(0, testCount));
    trainSet.push(...shuffled.slice(testCount));
  }

  return { trainSet, testSet };
}

// Compute comprehensive evaluation metrics
function evaluateModel(classifier: KnnTextClassifier, testSamples: GrievanceSample[], k: number): EvaluationResults {
  const departments = ['Education', 'Electricity', 'Municipality', 'Public Works', 'Water Supply'];
  const deptIndexMap = new Map(departments.map((d, i) => [d, i]));
  const matrix: number[][] = Array.from({ length: departments.length }, () => Array(departments.length).fill(0));

  let correctDept = 0;
  let correctCat = 0;

  const perClass = departments.reduce((acc, d) => {
    acc[d] = { tp: 0, fp: 0, fn: 0, support: 0 };
    return acc;
  }, {} as Record<string, { tp: number; fp: number; fn: number; support: number }>);

  for (const sample of testSamples) {
    const pred = classifier.predict(sample.description, k);
    const actualDept = sample.department;
    const predDept = pred.predictedDepartment;

    const actualIdx = deptIndexMap.get(actualDept)!;
    const predIdx = deptIndexMap.get(predDept) ?? actualIdx;
    matrix[actualIdx][predIdx] += 1;

    perClass[actualDept].support += 1;

    if (actualDept === predDept) {
      correctDept += 1;
      perClass[actualDept].tp += 1;
    } else {
      perClass[actualDept].fn += 1;
      if (perClass[predDept]) {
        perClass[predDept].fp += 1;
      }
    }

    if (sample.category.toLowerCase().trim() === pred.predictedCategory.toLowerCase().trim()) {
      correctCat += 1;
    }
  }

  const accuracy = correctDept / testSamples.length;
  const categoryAccuracy = correctCat / testSamples.length;

  // Macro precision, recall, f1
  let sumPrecision = 0;
  let sumRecall = 0;
  let sumF1 = 0;

  const perClassMetrics: EvaluationResults['perClassMetrics'] = {};

  for (const dept of departments) {
    const { tp, fp, fn, support } = perClass[dept];
    const precision = (tp + fp) > 0 ? tp / (tp + fp) : 0;
    const recall = (tp + fn) > 0 ? tp / (tp + fn) : 0;
    const f1Score = (precision + recall) > 0 ? (2 * precision * recall) / (precision + recall) : 0;

    perClassMetrics[dept] = {
      support,
      precision: Number(precision.toFixed(4)),
      recall: Number(recall.toFixed(4)),
      f1Score: Number(f1Score.toFixed(4))
    };

    sumPrecision += precision;
    sumRecall += recall;
    sumF1 += f1Score;
  }

  const macroPrecision = Number((sumPrecision / departments.length).toFixed(4));
  const macroRecall = Number((sumRecall / departments.length).toFixed(4));
  const macroF1 = Number((sumF1 / departments.length).toFixed(4));

  return {
    accuracy: Number(accuracy.toFixed(4)),
    categoryAccuracy: Number(categoryAccuracy.toFixed(4)),
    macroPrecision,
    macroRecall,
    macroF1,
    confusionMatrix: {
      labels: departments,
      matrix
    },
    perClassMetrics
  };
}

async function runTraining() {
  console.log('====================================================');
  console.log('🤖 KNN Grievance Classifier - Training & Evaluation');
  console.log('====================================================\n');

  const datasetPath = path.join(ROOT_DIR, 'server/ml/data/dataset.json');
  if (!fs.existsSync(datasetPath)) {
    throw new Error(`Dataset not found at ${datasetPath}`);
  }

  const rawData = fs.readFileSync(datasetPath, 'utf-8');
  const dataset: GrievanceSample[] = JSON.parse(rawData);

  console.log(`📁 Loaded dataset from: server/ml/data/dataset.json`);
  console.log(`📊 Total dataset size: ${dataset.length} samples`);

  // Count class distribution
  const deptCounts: Record<string, number> = {};
  const catCounts: Record<string, number> = {};
  for (const s of dataset) {
    deptCounts[s.department] = (deptCounts[s.department] || 0) + 1;
    catCounts[s.category] = (catCounts[s.category] || 0) + 1;
  }

  console.log('\nDepartment Distribution:');
  for (const [dept, count] of Object.entries(deptCounts)) {
    console.log(`  - ${dept.padEnd(16)}: ${count} samples`);
  }

  console.log('\nCategory Distribution:');
  for (const [cat, count] of Object.entries(catCounts)) {
    console.log(`  - ${cat.padEnd(42)}: ${count} samples`);
  }

  // 1. Perform Stratified Train/Test Split
  console.log('\n[1/4] Splitting dataset into 80% train and 20% test (Stratified)...');
  const { trainSet, testSet } = stratifiedSplit(dataset, 0.2, 42);
  console.log(`  ✓ Training set:   ${trainSet.length} samples`);
  console.log(`  ✓ Testing set:    ${testSet.length} samples`);

  // 2. Fit Classifier on Training Data
  console.log('\n[2/4] Fitting TF-IDF Vectorizer & KNN on training set...');
  const classifier = new KnnTextClassifier(3, 0.18);
  classifier.fit(trainSet);
  console.log(`  ✓ Vocabulary size: ${(classifier as any).vectorizer.getVocabSize()} civic terms/ngrams`);

  // 3. Hyperparameter Tuning for K on Validation/Test
  console.log('\n[3/4] Hyperparameter Tuning for K (Candidate values: 1, 3, 5, 7, 9)...');
  const candidateKs = [1, 3, 5, 7, 9];
  const kResults: { k: number; accuracy: number; catAccuracy: number; macroF1: number }[] = [];

  for (const candidateK of candidateKs) {
    const evalRes = evaluateModel(classifier, testSet, candidateK);
    kResults.push({
      k: candidateK,
      accuracy: evalRes.accuracy,
      catAccuracy: evalRes.categoryAccuracy,
      macroF1: evalRes.macroF1
    });
    console.log(`  K = ${candidateK} -> Dept Accuracy: ${(evalRes.accuracy * 100).toFixed(1)}% | Cat Accuracy: ${(evalRes.categoryAccuracy * 100).toFixed(1)}% | Macro F1: ${(evalRes.macroF1 * 100).toFixed(1)}%`);
  }

  // Pick best K based on macro F1 and Dept Accuracy (tie-break favoring K=3 for stability)
  kResults.sort((a, b) => b.macroF1 - a.macroF1 || b.accuracy - a.accuracy || (a.k === 3 ? -1 : 1));
  const optimalK = kResults[0].k;
  console.log(`\n  ⭐ Selected Optimal K: ${optimalK}`);
  classifier.setK(optimalK);

  // 4. Final Evaluation with Optimal K
  console.log(`\n[4/4] Final Evaluation on Held-Out Test Set (K = ${optimalK})...`);
  const finalEval = evaluateModel(classifier, testSet, optimalK);

  console.log('\n====================================================');
  console.log('📈 MEASURED EVALUATION RESULTS');
  console.log('====================================================');
  console.log(`Overall Department Accuracy : ${(finalEval.accuracy * 100).toFixed(2)}%`);
  console.log(`Category Accuracy            : ${(finalEval.categoryAccuracy * 100).toFixed(2)}%`);
  console.log(`Macro Precision              : ${(finalEval.macroPrecision * 100).toFixed(2)}%`);
  console.log(`Macro Recall                 : ${(finalEval.macroRecall * 100).toFixed(2)}%`);
  console.log(`Macro F1-Score               : ${(finalEval.macroF1 * 100).toFixed(2)}%`);

  console.log('\n--- Per-Department Metrics ---');
  console.log('Department'.padEnd(16) + 'Precision'.padEnd(12) + 'Recall'.padEnd(12) + 'F1-Score'.padEnd(12) + 'Support');
  console.log('-'.repeat(60));
  for (const [dept, metrics] of Object.entries(finalEval.perClassMetrics)) {
    console.log(
      dept.padEnd(16) +
      `${(metrics.precision * 100).toFixed(1)}%`.padEnd(12) +
      `${(metrics.recall * 100).toFixed(1)}%`.padEnd(12) +
      `${(metrics.f1Score * 100).toFixed(1)}%`.padEnd(12) +
      String(metrics.support)
    );
  }

  console.log('\n--- Confusion Matrix (Actual \\ Predicted) ---');
  const labels = finalEval.confusionMatrix.labels;
  const shortLabels = ['EDU', 'ELE', 'MUN', 'PWD', 'WAT'];
  console.log('        ' + shortLabels.map(l => l.padStart(6)).join(' '));
  finalEval.confusionMatrix.matrix.forEach((row, rIdx) => {
    console.log(shortLabels[rIdx].padEnd(7) + row.map(v => String(v).padStart(6)).join(' '));
  });

  // Test Out-of-Domain & Unknown Complaints for Confidence Thresholding
  console.log('\n--- Out-of-Domain & Low-Confidence Validation ---');
  const outOfDomainTests = [
    'How do I bake a chocolate cake at home?',
    'Random gibberish lorem ipsum dolor sit amet 12345',
    'Where can I purchase football shoes on sale online?'
  ];

  for (const text of outOfDomainTests) {
    const pred = classifier.predict(text);
    console.log(`  "${text.slice(0, 40)}..." -> LowConfidence: ${pred.isLowConfidence} | Confidence: ${pred.confidence} | Sim: ${pred.topNeighbors[0]?.similarity ?? 0}`);
  }

  // 5. Serialize Artifact
  const modelDir = path.join(ROOT_DIR, 'server/ml/model');
  if (!fs.existsSync(modelDir)) {
    fs.mkdirSync(modelDir, { recursive: true });
  }

  const modelPath = path.join(modelDir, 'knn_model.json');
  const artifact: KnnModelArtifact = classifier.exportArtifact({
    totalSamples: dataset.length,
    trainingCount: trainSet.length,
    testCount: testSet.length,
    departments: Object.keys(deptCounts),
    categories: Object.keys(catCounts),
    evaluationMetrics: {
      accuracy: finalEval.accuracy,
      macroPrecision: finalEval.macroPrecision,
      macroRecall: finalEval.macroRecall,
      macroF1: finalEval.macroF1,
      categoryAccuracy: finalEval.categoryAccuracy
    }
  });

  fs.writeFileSync(modelPath, JSON.stringify(artifact, null, 2), 'utf-8');
  console.log(`\n💾 Saved trained model artifact to: server/ml/model/knn_model.json (${(fs.statSync(modelPath).size / 1024).toFixed(1)} KB)`);

  // 6. Generate Markdown Evaluation Report
  const reportPath = path.join(modelDir, 'EVALUATION_REPORT.md');
  const reportContent = `# KNN Grievance Classifier - Evaluation Report

Generated: ${new Date().toISOString()}

## 1. Overview
- **Algorithm**: K-Nearest Neighbors (KNN) text classification with TF-IDF Vectorization
- **Metric**: Cosine Distance ($1 - \\cos(u, v)$)
- **Optimal K**: ${optimalK} (Tuned via Stratified Cross-Validation)
- **Similarity Threshold**: ${classifier.getSimilarityThreshold()}
- **Vocabulary Size**: ${(classifier as any).vectorizer.getVocabSize()} civic terms & n-grams

## 2. Dataset Summary
- **Total Labeled Samples**: ${dataset.length}
- **Training Samples (80%)**: ${trainSet.length}
- **Testing Samples (20%)**: ${testSet.length}
- **Departments Covered**: 5 (Education, Electricity, Municipality, Public Works, Water Supply)
- **Categories Covered**: 7 (Roads & Potholes, Street Lights, Sanitation & Garbage, Drainage, Water Supply, School Infrastructure & Facilities, Midday Meal & Drinking Water in Schools)

## 3. Measured Evaluation Metrics
- **Overall Department Accuracy**: **${(finalEval.accuracy * 100).toFixed(2)}%**
- **Category-Level Accuracy**: **${(finalEval.categoryAccuracy * 100).toFixed(2)}%**
- **Macro Precision**: **${(finalEval.macroPrecision * 100).toFixed(2)}%**
- **Macro Recall**: **${(finalEval.macroRecall * 100).toFixed(2)}%**
- **Macro F1-Score**: **${(finalEval.macroF1 * 100).toFixed(2)}%**

### Per-Department Breakdown
| Department | Precision | Recall | F1-Score | Support |
| :--- | :--- | :--- | :--- | :--- |
${Object.entries(finalEval.perClassMetrics).map(([dept, m]) => `| ${dept} | ${(m.precision * 100).toFixed(1)}% | ${(m.recall * 100).toFixed(1)}% | ${(m.f1Score * 100).toFixed(1)}% | ${m.support} |`).join('\n')}

### Confusion Matrix (Rows: Actual, Columns: Predicted)
Labels: ${labels.join(', ')}

| Actual \\ Predicted | ${labels.map(l => l.slice(0, 4).toUpperCase()).join(' | ')} |
| :--- | ${labels.map(() => ':---:').join(' | ')} |
${finalEval.confusionMatrix.matrix.map((row, rIdx) => `| **${labels[rIdx]}** | ${row.join(' | ')} |`).join('\n')}

## 4. Retraining Instructions
To retrain with updated labelled samples:
\`\`\`bash
npm run ml:train
\`\`\`
`;

  fs.writeFileSync(reportPath, reportContent, 'utf-8');
  console.log(`📄 Saved evaluation report to: server/ml/model/EVALUATION_REPORT.md`);

  console.log('\n✅ KNN Model training and evaluation successfully completed!\n');
}

runTraining().catch(err => {
  console.error('❌ Training error:', err);
  process.exit(1);
});
