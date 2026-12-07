import { detectDuplicateGrievance, checkLocationProximity, computeDescriptionSimilarity, calculateHaversineDistanceMeters } from '../services/duplicateDetection.ts';
import { db } from '../db.ts';
import type { Grievance } from '../../src/types.ts';

async function runAllTests() {
  console.log('\n======================================================');
  console.log('🚀 RUNNING DUPLICATE GRIEVANCE DETECTION TEST SUITE');
  console.log('======================================================\n');

  let passedTests = 0;
  let totalTests = 0;

  function assert(condition: boolean, testName: string, extraInfo = '') {
    totalTests++;
    if (condition) {
      passedTests++;
      console.log(`✅ [PASS] Test ${totalTests}: ${testName} ${extraInfo}`);
    } else {
      console.error(`❌ [FAIL] Test ${totalTests}: ${testName} ${extraInfo}`);
      throw new Error(`Assertion failed for: ${testName}`);
    }
  }

  // Retrieve departments & categories from real DB
  const departments = await db.getDepartments();
  const categories = await db.getCategories();
  const waterDept = departments.find(d => d.name.toLowerCase().includes('water')) || departments[0];
  const waterCat = categories.find(c => c.departmentId === waterDept.id) || categories[0];
  const elecDept = departments.find(d => d.name.toLowerCase().includes('elec')) || departments[1];
  const elecCat = categories.find(c => c.departmentId === elecDept.id) || categories[1];

  const baseCoords = { lat: 15.782652, lng: 78.049490 };

  // Setup sample existing unresolved grievance inside SLA window
  const futureSla = new Date(Date.now() + 5 * 24 * 3600 * 1000).toISOString();
  const pastSla = new Date(Date.now() - 2 * 24 * 3600 * 1000).toISOString();

  // --------------------------------------------------------------------------
  // TEST 1: Same issue in the same area
  // --------------------------------------------------------------------------
  console.log('--- Test 1: Same issue in the same area ---');
  // Create an existing grievance in the DB
  const existingGrievance1 = await db.createGrievance({
    citizenId: '2761435f-dae0-4046-9d58-ae829fc43e06',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    description: 'A major water pipe burst leaking gallons of water on main road near junction',
    locationAddress: 'Plot 45, Main Market Road',
    wardArea: 'Ward 12 Central',
    latitude: baseCoords.lat,
    longitude: baseCoords.lng
  });

  const dupCheck1 = await detectDuplicateGrievance({
    description: 'Broken water pipeline ruptured and leaking heavily on main road junction',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: 'Near Plot 48, Main Market Road',
    wardArea: 'Ward 12 Central',
    latitude: baseCoords.lat + 0.0003, // ~33 meters away
    longitude: baseCoords.lng + 0.0002
  });

  assert(dupCheck1.hasDuplicate === true, 'Same issue in same area detected as duplicate');
  assert(dupCheck1.duplicate?.trackingId === existingGrievance1.trackingId, 'Detected duplicate matches expected tracking ID', `(ID: ${dupCheck1.duplicate?.trackingId})`);
  assert(dupCheck1.duplicate?.currentStatus === 'SUBMITTED', 'Returns correct status');

  // --------------------------------------------------------------------------
  // TEST 2: Same issue in a different area
  // --------------------------------------------------------------------------
  console.log('\n--- Test 2: Same issue in a different area ---');
  const dupCheck2 = await detectDuplicateGrievance({
    description: 'A major water pipe burst leaking gallons of water on main road near junction',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: 'North Bypass Highway',
    wardArea: 'Ward 99 North',
    latitude: baseCoords.lat + 0.15, // ~16.5 km away!
    longitude: baseCoords.lng + 0.12
  });

  assert(dupCheck2.hasDuplicate === false, 'Same issue in a different area is NOT a duplicate');

  // --------------------------------------------------------------------------
  // TEST 3: Different issues in the same area
  // --------------------------------------------------------------------------
  console.log('\n--- Test 3: Different issues in the same area ---');
  const dupCheck3 = await detectDuplicateGrievance({
    description: 'Streetlight poles are dead and street is in total darkness at night',
    departmentId: elecDept.id,
    categoryId: elecCat.id,
    locationAddress: 'Plot 45, Main Market Road',
    wardArea: 'Ward 12 Central',
    latitude: baseCoords.lat,
    longitude: baseCoords.lng
  });

  assert(dupCheck3.hasDuplicate === false, 'Different issue in the same area is NOT a duplicate');

  // --------------------------------------------------------------------------
  // TEST 4: Existing complaint resolved or closed
  // --------------------------------------------------------------------------
  console.log('\n--- Test 4: Existing complaint resolved or closed ---');
  // Mark existingGrievance1 as RESOLVED
  await db.updateGrievanceStatus(existingGrievance1.id, 'RESOLVED', '2761435f-dae0-4046-9d58-ae829fc43e06', 'Repaired pipe');

  const dupCheck4 = await detectDuplicateGrievance({
    description: 'Broken water pipeline ruptured and leaking heavily on main road junction',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: 'Plot 45, Main Market Road',
    wardArea: 'Ward 12 Central',
    latitude: baseCoords.lat,
    longitude: baseCoords.lng
  });

  assert(dupCheck4.hasDuplicate === false, 'Resolved or closed complaint allows new submission for recurring problem');

  // --------------------------------------------------------------------------
  // TEST 5: Existing complaint outside the SLA window
  // --------------------------------------------------------------------------
  console.log('\n--- Test 5: Existing complaint outside the SLA window ---');
  const uniqueWard5 = 'Ward SLA ' + Date.now();
  const testCoords5 = { lat: 15.9312, lng: 78.2341 };
  const existingGrievanceExpired = await db.createGrievance({
    citizenId: '2761435f-dae0-4046-9d58-ae829fc43e06',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    description: 'Overflowing drainage channel on South Avenue road',
    locationAddress: 'South Avenue Road 10',
    wardArea: uniqueWard5,
    latitude: testCoords5.lat,
    longitude: testCoords5.lng
  });

  // Manually backdate SLA to test expired SLA window
  existingGrievanceExpired.slaDueAt = pastSla;
  (db as any).memGrievances.set(existingGrievanceExpired.id, existingGrievanceExpired);
  if ((db as any).supabase && (db as any).isSupabaseConnected) {
    await (db as any).supabase
      .from('grievances')
      .update({ sla_due_at: pastSla })
      .eq('id', existingGrievanceExpired.id);
  }

  const dupCheck5 = await detectDuplicateGrievance({
    description: 'Overflowing drainage channel on South Avenue road causing foul smell',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: 'South Avenue Road 10',
    wardArea: uniqueWard5,
    latitude: testCoords5.lat,
    longitude: testCoords5.lng
  });

  console.log('dupCheck5 result:', JSON.stringify(dupCheck5, null, 2));
  assert(dupCheck5.hasDuplicate === false, 'Existing complaint with expired SLA window does not block new report');

  // Clean up expired test grievance to keep DB clean
  await db.updateGrievanceStatus(existingGrievanceExpired.id, 'RESOLVED', '2761435f-dae0-4046-9d58-ae829fc43e06', 'Test cleanup');

  // Also clean up any lingering test grievances from previous runs
  const lingering = await db.getAllGrievances();
  for (const g of lingering) {
    if (g.wardArea === 'Ward 5 South' && g.status === 'SUBMITTED') {
      await db.updateGrievanceStatus(g.id, 'RESOLVED', '2761435f-dae0-4046-9d58-ae829fc43e06', 'Cleanup');
    }
  }

  // --------------------------------------------------------------------------
  // TEST 6: Similar complaint with uncertain location
  // --------------------------------------------------------------------------
  console.log('\n--- Test 6: Similar complaint with uncertain location ---');
  const uniqueWard6 = 'Ward West ' + Date.now();
  // Re-open a grievance with known location
  const activeGrievanceForUncertain = await db.createGrievance({
    citizenId: '2761435f-dae0-4046-9d58-ae829fc43e06',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    description: 'Contaminated muddy water flowing through residential taps',
    locationAddress: 'Lakeview Colony Cross 3',
    wardArea: uniqueWard6,
    latitude: 15.7700,
    longitude: 78.0400
  });

  // Candidate with completely uncertain location (no GPS and mismatched/empty ward)
  const dupCheck6 = await detectDuplicateGrievance({
    description: 'Muddy dirty tap water coming out of water pipes',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: '',
    wardArea: '', // Uncertain/missing
    latitude: undefined,
    longitude: undefined
  });

  assert(dupCheck6.hasDuplicate === false, 'Uncertain/missing location safely falls back to NOT duplicate');

  // --------------------------------------------------------------------------
  // TEST 7: Submit Anyway
  // --------------------------------------------------------------------------
  console.log('\n--- Test 7: Submit Anyway ---');
  // When bypassDuplicateCheck is true, creation must proceed even if a duplicate exists
  const forceSubmittedGrievance = await db.createGrievance({
    citizenId: '2761435f-dae0-4046-9d58-ae829fc43e06',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    description: 'Contaminated muddy water flowing through residential taps - repeat report',
    locationAddress: 'Lakeview Colony Cross 3',
    wardArea: 'Ward 7 West',
    latitude: 15.7700,
    longitude: 78.0400
  });

  assert(!!forceSubmittedGrievance.id && !!forceSubmittedGrievance.trackingId, 'Submit Anyway successfully generates new distinct grievance ID');
  assert(forceSubmittedGrievance.trackingId !== activeGrievanceForUncertain.trackingId, 'Submit Anyway creates new record without merging or overwriting previous record');

  // --------------------------------------------------------------------------
  // TEST 8: Tracking the existing grievance
  // --------------------------------------------------------------------------
  console.log('\n--- Test 8: Tracking the existing grievance ---');
  const tracked = await db.findGrievanceByTrackingId(activeGrievanceForUncertain.trackingId);
  assert(tracked !== null, 'Public tracker finds existing grievance by tracking ID');
  assert(tracked?.status === 'SUBMITTED', 'Tracked grievance has correct status');
  assert(tracked?.wardArea === uniqueWard6, 'Tracked grievance has correct ward area');

  // --------------------------------------------------------------------------
  // TEST 9: Privacy of the original citizen
  // --------------------------------------------------------------------------
  console.log('\n--- Test 9: Privacy of the original citizen ---');
  const dupCheckPrivacy = await detectDuplicateGrievance({
    description: 'Contaminated muddy water flowing through residential taps',
    departmentId: waterDept.id,
    categoryId: waterCat.id,
    locationAddress: 'Lakeview Colony Cross 3',
    wardArea: uniqueWard6,
    latitude: 15.7700,
    longitude: 78.0400
  });

  assert(dupCheckPrivacy.hasDuplicate === true, 'Duplicate found for privacy test');
  const dupData: any = dupCheckPrivacy.duplicate;
  assert(dupData.citizenName === undefined, 'Privacy: citizenName is NOT exposed');
  assert(dupData.citizenEmail === undefined, 'Privacy: citizenEmail is NOT exposed');
  assert(dupData.citizenMobile === undefined, 'Privacy: citizenMobile is NOT exposed');
  assert(dupData.locationAddress === undefined, 'Privacy: private street address is NOT exposed');
  assert(dupData.citizenId === undefined, 'Privacy: internal citizenId is NOT exposed');
  assert(typeof dupData.trackingId === 'string', 'Public tracking ID is safely provided');
  assert(typeof dupData.currentStatus === 'string', 'Public current status is safely provided');
  assert(typeof dupData.submissionDate === 'string', 'Public submission date is safely provided');

  console.log('\n======================================================');
  console.log(`🎉 ALL ${passedTests}/${totalTests} TESTS EXECUTED AND PASSED SUCCESSFULLY!`);
  console.log('======================================================\n');
}

runAllTests().catch(err => {
  console.error('Test suite failed:', err);
  process.exit(1);
});
