import { db } from '../db.ts';
import { knnService } from '../ml/knnService.ts';
import { preprocessText } from '../ml/preprocessor.ts';
import { cosineSimilaritySparse } from '../ml/tfidf.ts';
import type { Grievance, GrievanceStatus } from '../../src/types.ts';

export interface DuplicateCheckParams {
  description: string;
  departmentId?: string;
  categoryId?: string;
  locationAddress?: string;
  wardArea?: string;
  latitude?: number;
  longitude?: number;
  locationAccuracy?: number;
  excludeGrievanceId?: string; // useful when checking existing records
}

export interface SanitizedDuplicateInfo {
  trackingId: string;
  currentStatus: GrievanceStatus;
  submissionDate: string;
  departmentName: string;
  categoryName: string;
  wardArea: string;
}

export interface DuplicateCheckResult {
  hasDuplicate: boolean;
  duplicate?: SanitizedDuplicateInfo;
  details?: {
    distanceMeters?: number;
    textSimilarity: number;
    matchedByCoords: boolean;
    proximityThresholdMeters: number;
  };
}

// Configurable proximity radius threshold in meters (default 500m)
export const DEFAULT_PROXIMITY_RADIUS_METERS = 500;

// Text similarity threshold for civic complaint descriptions
export const TEXT_SIMILARITY_THRESHOLD = 0.36;

/**
 * Computes great-circle distance between two GPS coordinates using the Haversine formula.
 * Returns distance in meters.
 */
export function calculateHaversineDistanceMeters(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number
): number {
  const R = 6371000; // Radius of Earth in meters
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLon = ((lon2 - lon1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLon / 2) *
      Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return R * c;
}

/**
 * Normalizes location / ward text to strip boilerplate words and punctuation.
 */
export function normalizeLocationText(text?: string): string {
  if (!text || typeof text !== 'string') return '';
  return text
    .toLowerCase()
    .replace(/[^\w\s]/g, ' ')
    .replace(/\b(ward|sector|zone|area|block|phase|division|circle|nagar|road|street|colony|layout|cross|main|lane|near|opp|opposite|behind)\b/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

/**
 * Evaluates text similarity between two grievance descriptions using:
 * 1. Sparse TF-IDF Cosine Similarity (from the trained civic model)
 * 2. Stemmed Term / N-Gram Jaccard Overlap
 */
export function computeDescriptionSimilarity(desc1: string, desc2: string): number {
  if (!desc1 || !desc2) return 0;
  const d1 = desc1.trim();
  const d2 = desc2.trim();
  if (d1.toLowerCase() === d2.toLowerCase()) return 1.0;

  // 1. TF-IDF Cosine Similarity
  let tfidfSim = 0;
  try {
    const v1 = knnService.vectorize(d1);
    const v2 = knnService.vectorize(d2);
    if (v1 && v2 && v1.indices.length > 0 && v2.indices.length > 0) {
      tfidfSim = cosineSimilaritySparse(v1, v2);
    }
  } catch (err) {
    console.warn('[DuplicateDetection] TF-IDF vectorization fallback:', err);
  }

  // 2. Preprocessed civic terms / n-grams Jaccard overlap
  const doc1 = preprocessText(d1);
  const doc2 = preprocessText(d2);

  const terms1 = new Set(doc1.terms);
  const terms2 = new Set(doc2.terms);

  if (terms1.size === 0 || terms2.size === 0) {
    return tfidfSim;
  }

  let intersection = 0;
  for (const t of terms1) {
    if (terms2.has(t)) intersection++;
  }
  const union = new Set([...terms1, ...terms2]).size;
  const jaccard = union > 0 ? intersection / union : 0;

  // Weighted hybrid score
  return Math.max(
    tfidfSim,
    jaccard * 0.95,
    (tfidfSim * 0.65) + (jaccard * 0.35)
  );
}

/**
 * Determines whether two grievance locations are in the same or nearby complaint area.
 * Follows Requirement 7:
 * - Uses GPS coordinates if available.
 * - Applies configurable proximity threshold accounting for location accuracy.
 * - If location is unavailable or uncertain, uses a safe fallback rather than falsely claiming a duplicate.
 */
export function checkLocationProximity(
  current: {
    latitude?: number;
    longitude?: number;
    locationAccuracy?: number;
    wardArea?: string;
    locationAddress?: string;
  },
  existing: {
    latitude?: number;
    longitude?: number;
    wardArea?: string;
    locationAddress?: string;
  },
  baseProximityThreshold: number = DEFAULT_PROXIMITY_RADIUS_METERS
): {
  isNearby: boolean;
  distanceMeters?: number;
  matchedByCoords: boolean;
  thresholdUsed: number;
} {
  const currentHasCoords = 
    typeof current.latitude === 'number' && !isNaN(current.latitude) &&
    typeof current.longitude === 'number' && !isNaN(current.longitude) &&
    current.latitude !== 0 && current.longitude !== 0;

  const existingHasCoords = 
    typeof existing.latitude === 'number' && !isNaN(existing.latitude) &&
    typeof existing.longitude === 'number' && !isNaN(existing.longitude) &&
    existing.latitude !== 0 && existing.longitude !== 0;

  // Account for GPS location accuracy if provided (cap between base and 1000m)
  const accuracyMeters = Number(current.locationAccuracy) || 0;
  const effectiveThreshold = Math.max(baseProximityThreshold, Math.min(1000, accuracyMeters));

  // Case A: Both locations have GPS coordinates
  if (currentHasCoords && existingHasCoords) {
    const distanceMeters = calculateHaversineDistanceMeters(
      current.latitude!,
      current.longitude!,
      existing.latitude!,
      existing.longitude!
    );

    if (distanceMeters <= effectiveThreshold) {
      return {
        isNearby: true,
        distanceMeters: Math.round(distanceMeters),
        matchedByCoords: true,
        thresholdUsed: effectiveThreshold
      };
    } else {
      // Coordinates explicitly differ by more than the proximity threshold -> NOT nearby
      return {
        isNearby: false,
        distanceMeters: Math.round(distanceMeters),
        matchedByCoords: true,
        thresholdUsed: effectiveThreshold
      };
    }
  }

  // Case B: GPS coordinates unavailable on one or both -> Fallback to area / address matching
  // Safe Fallback Rule: If location is unavailable or uncertain, do NOT falsely claim a duplicate.
  const normCurrentWard = normalizeLocationText(current.wardArea);
  const normExistingWard = normalizeLocationText(existing.wardArea);

  if (!normCurrentWard || !normExistingWard) {
    // Missing or ambiguous area data -> Safe fallback: NOT nearby
    return {
      isNearby: false,
      matchedByCoords: false,
      thresholdUsed: effectiveThreshold
    };
  }

  // Tokenize wards
  const currentWardTokens = normCurrentWard.split(/\s+/).filter(t => t.length >= 2);
  const existingWardTokens = normExistingWard.split(/\s+/).filter(t => t.length >= 2);

  if (currentWardTokens.length === 0 || existingWardTokens.length === 0) {
    return {
      isNearby: false,
      matchedByCoords: false,
      thresholdUsed: effectiveThreshold
    };
  }

  const wardOverlap = currentWardTokens.filter(t => existingWardTokens.includes(t));
  const wardMatches = wardOverlap.length > 0 && (
    normCurrentWard === normExistingWard ||
    normCurrentWard.includes(normExistingWard) ||
    normExistingWard.includes(normCurrentWard) ||
    (wardOverlap.length / Math.min(currentWardTokens.length, existingWardTokens.length)) >= 0.5
  );

  if (!wardMatches) {
    return {
      isNearby: false,
      matchedByCoords: false,
      thresholdUsed: effectiveThreshold
    };
  }

  // Ward matches. If address is provided on both, check that address does not clearly contradict
  const normCurrentAddr = normalizeLocationText(current.locationAddress);
  const normExistingAddr = normalizeLocationText(existing.locationAddress);

  if (normCurrentAddr && normExistingAddr) {
    const addrTokens1 = normCurrentAddr.split(/\s+/).filter(t => t.length >= 3);
    const addrTokens2 = normExistingAddr.split(/\s+/).filter(t => t.length >= 3);
    const addrOverlap = addrTokens1.filter(t => addrTokens2.includes(t));

    // If both specified detailed street addresses but share zero tokens, they are likely distinct streets in the ward
    if (addrTokens1.length >= 2 && addrTokens2.length >= 2 && addrOverlap.length === 0) {
      return {
        isNearby: false,
        matchedByCoords: false,
        thresholdUsed: effectiveThreshold
      };
    }
  }

  return {
    isNearby: true,
    matchedByCoords: false,
    thresholdUsed: effectiveThreshold
  };
}

/**
 * Core Duplicate Grievance Detection Engine.
 * Evaluates candidate grievances from Supabase database against all business rules:
 * 1. Only unresolved grievances (SUBMITTED, ASSIGNED, IN PROGRESS, UNDER REVIEW).
 * 2. Only within active SLA window (slaDueAt > now).
 * 3. Matching department & category.
 * 4. Same or nearby location (Haversine distance or confident ward match).
 * 5. High description similarity (TF-IDF + Term Jaccard).
 * 6. Strictly sanitizes output to preserve privacy (NO citizen name, mobile, email, or private street address).
 */
export async function detectDuplicateGrievance(
  params: DuplicateCheckParams,
  customThresholdMeters = DEFAULT_PROXIMITY_RADIUS_METERS
): Promise<DuplicateCheckResult> {
  const description = params.description?.trim();
  if (!description || description.length < 15) {
    return { hasDuplicate: false };
  }

  // 1. Determine target department and category
  let targetDeptId = params.departmentId?.trim();
  let targetCatId = params.categoryId?.trim();

  // If department or category not yet provided, predict via backend KNN (zero citizen UI exposure)
  if (!targetDeptId || !targetCatId || targetDeptId === 'AUTO' || targetCatId === 'AUTO') {
    try {
      const prediction = knnService.classify(description);
      if (prediction && !prediction.isLowConfidence) {
        if (!targetDeptId || targetDeptId === 'AUTO') {
          targetDeptId = prediction.predictedDepartmentId;
        }
        if (!targetCatId || targetCatId === 'AUTO') {
          targetCatId = prediction.predictedCategoryId;
        }
      }
    } catch (err) {
      console.warn('[DuplicateDetection] KNN prediction warning:', err);
    }
  }

  // 2. Fetch existing grievances from Supabase (or fallback cache)
  const allGrievances = await db.getAllGrievances();
  const now = Date.now();

  // Filter candidates:
  // - Exclude specified ID if updating/testing
  // - Only unresolved: not RESOLVED, not CLOSED, not REJECTED
  // - Only within active SLA window: slaDueAt > now (Requirement 5)
  const activeUnresolved = allGrievances.filter(g => {
    if (params.excludeGrievanceId && g.id === params.excludeGrievanceId) return false;

    // Rule: unresolved statuses only
    const status = g.status;
    if (status === 'RESOLVED' || status === 'CLOSED' || (status as string) === 'REJECTED') {
      return false;
    }

    // Rule: SLA window must NOT have expired
    if (g.slaDueAt) {
      const slaTime = new Date(g.slaDueAt).getTime();
      if (!isNaN(slaTime) && slaTime <= now) {
        return false; // SLA window expired; allow new report
      }
    }

    // Rule: Matching department and category
    if (targetDeptId && g.departmentId && g.departmentId !== targetDeptId) {
      return false;
    }
    if (targetCatId && g.categoryId && g.categoryId !== targetCatId) {
      return false;
    }

    return true;
  });

  if (activeUnresolved.length === 0) {
    return { hasDuplicate: false };
  }

  // 3. Score active candidates by Location Proximity + Description Similarity
  let bestCandidate: Grievance | null = null;
  let bestScore = 0;
  let bestDetails: {
    distanceMeters?: number;
    textSimilarity: number;
    matchedByCoords: boolean;
    proximityThresholdMeters: number;
  } | null = null;

  for (const candidate of activeUnresolved) {
    // A. Check Location Proximity
    const proximity = checkLocationProximity(
      {
        latitude: params.latitude,
        longitude: params.longitude,
        locationAccuracy: params.locationAccuracy,
        wardArea: params.wardArea,
        locationAddress: params.locationAddress
      },
      {
        latitude: candidate.latitude,
        longitude: candidate.longitude,
        wardArea: candidate.wardArea,
        locationAddress: candidate.locationAddress
      },
      customThresholdMeters
    );

    if (!proximity.isNearby) {
      continue;
    }

    // B. Check Description Similarity
    const similarity = computeDescriptionSimilarity(description, candidate.description);
    if (similarity < TEXT_SIMILARITY_THRESHOLD) {
      continue;
    }

    // Candidate qualifies as duplicate
    // Score based on text similarity and recency
    const score = similarity + (proximity.matchedByCoords ? 0.2 : 0);
    if (score > bestScore) {
      bestScore = score;
      bestCandidate = candidate;
      bestDetails = {
        distanceMeters: proximity.distanceMeters,
        textSimilarity: Number(similarity.toFixed(3)),
        matchedByCoords: proximity.matchedByCoords,
        proximityThresholdMeters: proximity.thresholdUsed
      };
    }
  }

  if (!bestCandidate || !bestDetails) {
    return { hasDuplicate: false };
  }

  // 4. Return strictly sanitized duplicate information (CRITICAL PRIVACY PROTECTION)
  // NEVER include citizen name, email, mobile, or private street address!
  return {
    hasDuplicate: true,
    duplicate: {
      trackingId: bestCandidate.trackingId,
      currentStatus: bestCandidate.status,
      submissionDate: bestCandidate.createdAt,
      departmentName: bestCandidate.departmentName || 'Civic Administration',
      categoryName: bestCandidate.categoryName || 'General',
      wardArea: bestCandidate.wardArea
    },
    details: bestDetails
  };
}
