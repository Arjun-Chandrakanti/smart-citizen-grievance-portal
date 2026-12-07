# KNN Grievance Classifier - Evaluation Report

Generated: 2026-10-15T14:42:44.223Z

## 1. Overview
- **Algorithm**: K-Nearest Neighbors (KNN) text classification with TF-IDF Vectorization
- **Metric**: Cosine Distance ($1 - \cos(u, v)$)
- **Optimal K**: 7 (Tuned via Stratified Cross-Validation)
- **Similarity Threshold**: 0.18
- **Vocabulary Size**: 479 civic terms & n-grams

## 2. Dataset Summary
- **Total Labeled Samples**: 254
- **Training Samples (80%)**: 204
- **Testing Samples (20%)**: 50
- **Departments Covered**: 5 (Education, Electricity, Municipality, Public Works, Water Supply)
- **Categories Covered**: 7 (Roads & Potholes, Street Lights, Sanitation & Garbage, Drainage, Water Supply, School Infrastructure & Facilities, Midday Meal & Drinking Water in Schools)

## 3. Measured Evaluation Metrics
- **Overall Department Accuracy**: **88.00%**
- **Category-Level Accuracy**: **88.00%**
- **Macro Precision**: **87.50%**
- **Macro Recall**: **87.50%**
- **Macro F1-Score**: **87.50%**

### Per-Department Breakdown
| Department | Precision | Recall | F1-Score | Support |
| :--- | :--- | :--- | :--- | :--- |
| Education | 92.9% | 92.9% | 92.9% | 14 |
| Electricity | 85.7% | 85.7% | 85.7% | 7 |
| Municipality | 85.7% | 85.7% | 85.7% | 14 |
| Public Works | 85.7% | 85.7% | 85.7% | 7 |
| Water Supply | 87.5% | 87.5% | 87.5% | 8 |

### Confusion Matrix (Rows: Actual, Columns: Predicted)
Labels: Education, Electricity, Municipality, Public Works, Water Supply

| Actual \ Predicted | EDUC | ELEC | MUNI | PUBL | WATE |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **Education** | 13 | 0 | 0 | 0 | 1 |
| **Electricity** | 1 | 6 | 0 | 0 | 0 |
| **Municipality** | 0 | 1 | 12 | 1 | 0 |
| **Public Works** | 0 | 0 | 1 | 6 | 0 |
| **Water Supply** | 0 | 0 | 1 | 0 | 7 |

## 4. Retraining Instructions
To retrain with updated labelled samples:
```bash
npm run ml:train
```
