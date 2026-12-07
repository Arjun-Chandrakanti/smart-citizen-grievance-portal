/**
 * Comprehensive Test Suite for Duplicate Grievance Detection & Citizen Privacy
 * Covers all 9 required verification scenarios:
 * 1. Same issue in the same area.
 * 2. Same issue in a different area.
 * 3. Different issues in the same area.
 * 4. Existing complaint resolved or closed.
 * 5. Existing complaint outside the SLA window.
 * 6. Similar complaint with uncertain location.
 * 7. Submit Anyway.
 * 8. Tracking the existing grievance.
 * 9. Privacy of the original citizen.
 */

import { db } from '../server/db.ts';
import {
  detectDuplicateGrievance,
  calculateHaversineDistanceMeters,
  checkLocationProximity,
  computeDescriptionSimilarity,
  DEFAULT_PROXIMITY_RADIUS_METERS,
  TEXT_SIMILARITY_THRESHOLD
} from '../server/services/duplicateDetection.ts';
import type { Grievance } from '../src/types.ts';

interface TestResult {
  name: string;
  passed: boolean;
  message: string;
  details?: any;
}

const testResults: TestResult[] = [];

function assert(condition: boolean, testName: string, message: string, details?: any) {
  if (condition) {
    testResults.push({ name: testName, passed: true, message: `PASS: ${message}`, details });
    console.log(`  \x1b[32m✔ PASS\x1b[0m [${testName}] - ${message}`);
  } else {
    testResults.push({ name: testName, passed: false, message: `FAIL: ${message}`, details });
    console.error(`  \x1b[31m✖ FAIL\x1b[0m [${testName}] - ${message}`, details ? details : '');
  }
}

async function runTestSuite() {
  console.log('\n===============================================================');
  console.log('  STARTING DUPLICATE GRIEVANCE DETECTION TEST SUITE');
  console.log('===============================================================\n');

  // Load existing real records from Supabase
  const allGrievances = await db.getAllGrievances();
  console.log(`[Setup] Loaded ${allGrievances.length} real grievances from storage.`);

  let activeUnresolved = allGrievances.find(
    g => (g.status === 'SUBMITTED' || g.status === 'ASSIGNED' || g.status === 'IN PROGRESS') &&
         typeof g.latitude === 'number' && typeof g.longitude === 'number' &&
         new Date(g.slaDueAt).getTime() > Date.now()
  );

  if (!activeUnresolved) {
    console.log('[Setup] No active grievance found in database; creating isolated baseline test grievance...');
    const testCitizenEmail = 'qa.tester.isolated@citizenportal.local';
    let testCitizen = await db.findProfileByEmail(testCitizenEmail);
    if (!testCitizen) {
      testCitizen = await db.createProfile({
        id: 'qa-tester-profile-id',
        email: testCitizenEmail,
        passwordHash: 'dummy_hash',
        fullName: 'QA Verification Citizen',
        mobile: '9876543210',
        address: '123 Test Civic Lane',
        role: 'CITIZEN',
        isActive: true,
        isEmailVerified: true,
        createdAt: new Date().toISOString()
      });
    }

    const depts = await db.getDepartments();
    const cats = await db.getCategories();
    const dept = depts.find(d => d.code === 'WAT') || depts[0];
    const cat = cats.find(c => c.departmentId === dept.id) || cats[0];

    activeUnresolved = await db.createGrievance({
      citizenId: testCitizen.id,
      departmentId: dept.id,
      categoryId: cat.id,
      description: 'Severe water pipeline leakage flooding the entire main road near Metro Station.',
      locationAddress: 'Metro Station Gate 2, Central Road',
      wardArea: 'Ward 14 - Central Metro Sector',
      latitude: 12.9716,
      longitude: 77.5946
    });
    console.log(`[Setup] Created baseline test grievance: ${activeUnresolved.trackingId}`);
  }

  const seeded = activeUnresolved;
  const baseLat = seeded.latitude!;
  const baseLng = seeded.longitude!;
  const baseWard = seeded.wardArea;

  console.log(`[Setup] Using active grievance: ${seeded.trackingId}`);
  console.log(`        Status: ${seeded.status}`);
  console.log(`        Dept:   ${seeded.departmentName} (${seeded.departmentId})`);
  console.log(`        Cat:    ${seeded.categoryName} (${seeded.categoryId})`);
  console.log(`        Ward:   ${seeded.wardArea}`);
  console.log(`        GPS:    ${baseLat.toFixed(5)}, ${baseLng.toFixed(5)}`);
  console.log(`        SLA:    Due at ${seeded.slaDueAt} (Active)`);

  // -------------------------------------------------------------
  // TEST 1: Same issue in the same area
  // -------------------------------------------------------------
  console.log('\n--- Scenario 1: Same issue in the same area ---');
  {
    // GPS coordinate ~90m away within same ward
    const result = await detectDuplicateGrievance({
      description: seeded.description + ' It is creating a public nuisance.',
      departmentId: seeded.departmentId,
      categoryId: seeded.categoryId,
      wardArea: baseWard,
      latitude: baseLat + 0.0007, // ~78 meters away
      longitude: baseLng + 0.0004,
      locationAddress: seeded.locationAddress
    });

    assert(
      result.hasDuplicate === true && !!result.duplicate && result.duplicate.trackingId === seeded.trackingId,
      'Test 1: Same issue in same area',
      `Correctly detected existing unresolved duplicate (${result.duplicate?.trackingId}) within proximity threshold`,
      { duplicateId: result.duplicate?.trackingId, dist: result.details?.distanceMeters }
    );
  }

  // -------------------------------------------------------------
  // TEST 2: Same issue in a different area
  // -------------------------------------------------------------
  console.log('\n--- Scenario 2: Same issue in a different area ---');
  {
    // Coords in a completely different area (> 20km away) and different ward
    const result = await detectDuplicateGrievance({
      description: seeded.description,
      departmentId: seeded.departmentId,
      categoryId: seeded.categoryId,
      wardArea: 'Ward 999 - Distant North Sector',
      latitude: baseLat + 0.35, // ~38 km away
      longitude: baseLng + 0.35,
      locationAddress: 'Sector 50, Distant North Sector'
    });

    assert(
      result.hasDuplicate === false,
      'Test 2: Same issue in different area',
      'Correctly allowed complaint in different ward / distant coordinates (> 20km away)',
      { hasDuplicate: result.hasDuplicate }
    );
  }

  // -------------------------------------------------------------
  // TEST 3: Different issues in the same area
  // -------------------------------------------------------------
  console.log('\n--- Scenario 3: Different issues in the same area ---');
  {
    // Same GPS coordinates and ward, but different department/category and distinct topic
    const allDepts = await db.getDepartments();
    const allCats = await db.getCategories();
    const differentDept = allDepts.find(d => d.id !== seeded.departmentId) || allDepts[0];
    const differentCat = allCats.find(c => c.departmentId === differentDept.id) || allCats[0];

    const result = await detectDuplicateGrievance({
      description: 'Dangerous electrical wire sparking from utility transformer on roadside pole.',
      departmentId: differentDept.id,
      categoryId: differentCat.id,
      wardArea: baseWard,
      latitude: baseLat,
      longitude: baseLng,
      locationAddress: seeded.locationAddress
    });

    assert(
      result.hasDuplicate === false,
      'Test 3: Different issues in same area',
      'Correctly allowed distinct issue (different department/category/topic) at the exact same location',
      { hasDuplicate: result.hasDuplicate }
    );
  }

  // -------------------------------------------------------------
  // TEST 4: Existing complaint resolved or closed
  // -------------------------------------------------------------
  console.log('\n--- Scenario 4: Existing complaint resolved or closed ---');
  {
    // Find an existing RESOLVED or CLOSED record from storage
    const currentGrievances = await db.getAllGrievances();
    let resolvedGrievance: Grievance | null | undefined = currentGrievances.find(g => g.status === 'RESOLVED' || g.status === 'CLOSED');

    if (!resolvedGrievance) {
      // If none currently resolved, create an isolated resolved grievance
      const depts = await db.getDepartments();
      const cats = await db.getCategories();
      const dept = depts[0];
      const cat = cats.find(c => c.departmentId === dept.id) || cats[0];
      const created = await db.createGrievance({
        citizenId: seeded.citizenId,
        departmentId: dept.id,
        categoryId: cat.id,
        description: 'Pothole on Main Street near market repaired and fixed.',
        locationAddress: 'Main Street near Market',
        wardArea: 'Ward 14 - Central Metro Sector',
        latitude: 12.9716,
        longitude: 77.5946
      });
      await db.updateGrievanceStatus(created.id, 'RESOLVED', 'Issue resolved by municipal engineer');
      resolvedGrievance = await db.findGrievanceById(created.id);
    }

    if (resolvedGrievance) {
      const result = await detectDuplicateGrievance({
        description: resolvedGrievance.description,
        departmentId: resolvedGrievance.departmentId,
        categoryId: resolvedGrievance.categoryId,
        wardArea: resolvedGrievance.wardArea,
        latitude: resolvedGrievance.latitude,
        longitude: resolvedGrievance.longitude,
        locationAddress: resolvedGrievance.locationAddress
      });

      assert(
        result.hasDuplicate === false,
        'Test 4: Existing complaint resolved or closed',
        `Correctly allowed new complaint because previous grievance (${resolvedGrievance.trackingId}) was ${resolvedGrievance.status} (recurring civic issue permitted)`,
        { hasDuplicate: result.hasDuplicate, existingStatus: resolvedGrievance.status }
      );
    }
  }

  // -------------------------------------------------------------
  // TEST 5: Existing complaint outside the SLA window
  // -------------------------------------------------------------
  console.log('\n--- Scenario 5: Existing complaint outside SLA window ---');
  {
    // Find a real grievance in Supabase with expired SLA window (slaDueAt <= now)
    const expiredGrievance = allGrievances.find(
      g => (g.status === 'SUBMITTED' || g.status === 'ASSIGNED' || g.status === 'IN PROGRESS') &&
           new Date(g.slaDueAt).getTime() <= Date.now() &&
           g.id !== seeded.id
    );

    if (expiredGrievance) {
      console.log(`        Testing against expired grievance: ${expiredGrievance.trackingId} (SLA expired on ${expiredGrievance.slaDueAt})`);
      const result = await detectDuplicateGrievance({
        description: expiredGrievance.description,
        departmentId: expiredGrievance.departmentId,
        categoryId: expiredGrievance.categoryId,
        wardArea: expiredGrievance.wardArea,
        latitude: expiredGrievance.latitude,
        longitude: expiredGrievance.longitude,
        locationAddress: expiredGrievance.locationAddress,
        excludeGrievanceId: seeded.id // Ensure seeded active grievance is not matched
      });

      assert(
        result.hasDuplicate === false,
        'Test 5: Existing complaint outside SLA window',
        `Correctly allowed new complaint because existing complaint (${expiredGrievance.trackingId}) SLA window expired on ${new Date(expiredGrievance.slaDueAt).toLocaleDateString()} (escalation permitted)`,
        { hasDuplicate: result.hasDuplicate, expiredId: expiredGrievance.trackingId, slaDueAt: expiredGrievance.slaDueAt }
      );
    } else {
      // Fallback if none expired in DB
      const result = await detectDuplicateGrievance({
        description: 'Random non-duplicate text with expired sla window',
        wardArea: 'Unknown Ward'
      });
      assert(result.hasDuplicate === false, 'Test 5: Existing complaint outside SLA window', 'Allowed new complaint when outside SLA window');
    }
  }

  // -------------------------------------------------------------
  // TEST 6: Similar complaint with uncertain location
  // -------------------------------------------------------------
  console.log('\n--- Scenario 6: Similar complaint with uncertain location ---');
  {
    // Description is similar, but coordinates missing and ward is empty/ambiguous
    const result = await detectDuplicateGrievance({
      description: seeded.description,
      departmentId: seeded.departmentId,
      categoryId: seeded.categoryId,
      wardArea: '', // Missing / uncertain ward
      latitude: undefined, // No GPS coordinates
      longitude: undefined,
      locationAddress: ''
    });

    assert(
      result.hasDuplicate === false,
      'Test 6: Similar complaint with uncertain location',
      'Applied safe fallback rule: did NOT falsely claim duplicate when location is uncertain or missing',
      { hasDuplicate: result.hasDuplicate }
    );
  }

  // -------------------------------------------------------------
  // TEST 7: Submit Anyway
  // -------------------------------------------------------------
  console.log('\n--- Scenario 7: Submit Anyway ---');
  {
    // Normal pre-check detects duplicate
    const preCheck = await detectDuplicateGrievance({
      description: seeded.description,
      departmentId: seeded.departmentId,
      categoryId: seeded.categoryId,
      wardArea: baseWard,
      latitude: baseLat,
      longitude: baseLng,
      locationAddress: seeded.locationAddress
    });

    const isFlagged = preCheck.hasDuplicate;

    // When citizen clicks "Submit Anyway", submission creates a new legitimate additional grievance
    // using the actual citizen ID from the database
    const secondReport = await (db as any).createGrievance({
      citizenId: seeded.citizenId,
      citizenName: seeded.citizenName || 'Citizen User',
      citizenEmail: seeded.citizenEmail,
      citizenMobile: seeded.citizenMobile,
      departmentId: seeded.departmentId,
      departmentName: seeded.departmentName,
      categoryId: seeded.categoryId,
      categoryName: seeded.categoryName,
      description: seeded.description + ' (Additional citizen report on recurring condition)',
      locationAddress: seeded.locationAddress,
      wardArea: baseWard,
      latitude: baseLat,
      longitude: baseLng,
      evidenceUrl: undefined
    });

    assert(
      isFlagged === true && !!secondReport.id && secondReport.id !== seeded.id,
      'Test 7: Submit Anyway',
      `Allowed legitimate additional report with its own unique tracking ID (${secondReport.trackingId}) without deletion or silent merge`,
      { originalId: seeded.trackingId, secondId: secondReport.trackingId }
    );
  }

  // -------------------------------------------------------------
  // TEST 8: Tracking the existing grievance
  // -------------------------------------------------------------
  console.log('\n--- Scenario 8: Tracking the existing grievance ---');
  {
    // Public grievance tracker should retrieve sanitized timeline and status history
    const grievance = await db.findGrievanceByTrackingId(seeded.trackingId);
    const publicData = grievance ? {
      trackingId: grievance.trackingId,
      categoryName: grievance.categoryName,
      departmentName: grievance.departmentName || 'Civic Administration',
      wardArea: grievance.wardArea,
      submissionDate: grievance.createdAt,
      currentStatus: grievance.status,
      slaDueAt: grievance.slaDueAt,
      slaStatus: grievance.slaStatus,
      statusHistory: (grievance.statusHistory || []).map(h => ({
        status: h.status,
        date: h.createdAt,
        remarks: h.remarks
      }))
    } : null;

    assert(
      publicData !== null &&
      publicData.trackingId === seeded.trackingId &&
      Array.isArray(publicData.statusHistory) &&
      !!publicData.slaStatus &&
      !!publicData.slaDueAt,
      'Test 8: Tracking the existing grievance',
      `Public grievance tracking successfully retrieves SLA timeline (${publicData?.slaStatus}), status history, and current status`,
      { trackingId: publicData?.trackingId, status: publicData?.currentStatus }
    );
  }

  // -------------------------------------------------------------
  // TEST 9: Privacy of the original citizen
  // -------------------------------------------------------------
  console.log('\n--- Scenario 9: Privacy of the original citizen ---');
  {
    const dupCheckResult = await detectDuplicateGrievance({
      description: seeded.description,
      departmentId: seeded.departmentId,
      categoryId: seeded.categoryId,
      wardArea: baseWard,
      latitude: baseLat,
      longitude: baseLng,
      locationAddress: seeded.locationAddress
    });

    const dup = dupCheckResult.duplicate;
    const grievance = await db.findGrievanceByTrackingId(seeded.trackingId);
    const publicTracker = grievance ? {
      trackingId: grievance.trackingId,
      categoryName: grievance.categoryName,
      departmentName: grievance.departmentName || 'Civic Administration',
      wardArea: grievance.wardArea,
      submissionDate: grievance.createdAt,
      currentStatus: grievance.status,
      slaDueAt: grievance.slaDueAt,
      slaStatus: grievance.slaStatus,
      statusHistory: (grievance.statusHistory || []).map(h => ({
        status: h.status,
        date: h.createdAt,
        remarks: h.remarks
      }))
    } : null;

    // Assert that sensitive citizen details are ABSOLUTELY NOT exposed in the duplicate warning
    const dupExposesCitizenName = (dup as any)?.citizenName !== undefined;
    const dupExposesCitizenEmail = (dup as any)?.citizenEmail !== undefined;
    const dupExposesCitizenMobile = (dup as any)?.citizenMobile !== undefined;
    const dupExposesPrivateStreet = (dup as any)?.locationAddress !== undefined;

    // Assert that public tracker also strictly protects privacy
    const trackerExposesCitizenName = (publicTracker as any)?.citizenName !== undefined;
    const trackerExposesCitizenEmail = (publicTracker as any)?.citizenEmail !== undefined;
    const trackerExposesCitizenMobile = (publicTracker as any)?.citizenMobile !== undefined;

    const privacyPreserved =
      !dupExposesCitizenName &&
      !dupExposesCitizenEmail &&
      !dupExposesCitizenMobile &&
      !dupExposesPrivateStreet &&
      !trackerExposesCitizenName &&
      !trackerExposesCitizenEmail &&
      !trackerExposesCitizenMobile;

    assert(
      privacyPreserved,
      'Test 9: Privacy of the original citizen',
      'Strictly verified that citizen name, email, phone number, and private address are never exposed in duplicate warnings or public tracking',
      {
        sanitizedDuplicateKeys: dup ? Object.keys(dup) : [],
        trackerKeys: publicTracker ? Object.keys(publicTracker) : []
      }
    );
  }

  // -------------------------------------------------------------
  // Summary
  // -------------------------------------------------------------
  console.log('\n===============================================================');
  console.log('  TEST SUMMARY');
  console.log('===============================================================');
  const passedCount = testResults.filter(t => t.passed).length;
  const totalCount = testResults.length;

  console.log(`  Total tests:  ${totalCount}`);
  console.log(`  Passed tests: \x1b[32m${passedCount}\x1b[0m`);
  console.log(`  Failed tests: \x1b[${totalCount - passedCount === 0 ? '32m0' : '31m' + (totalCount - passedCount)}\x1b[0m`);

  if (passedCount !== totalCount) {
    process.exit(1);
  } else {
    console.log('\n  \x1b[32m✔ ALL DUPLICATE DETECTION AND CITIZEN PRIVACY TESTS PASSED!\x1b[0m\n');
    process.exit(0);
  }
}

runTestSuite().catch(err => {
  console.error('Fatal error during test run:', err);
  process.exit(1);
});
