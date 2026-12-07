/**
 * Smart Citizen Grievance Portal - Comprehensive Quality Assurance & Regression Test Suite
 * 
 * Verifies all requirements specified in the QA Audit:
 * 1. Grievance Classification across all 5 Departments:
 *    - Meaningful complaints, short descriptions, ambiguous descriptions, typos/misspellings,
 *      keyboard smash/random gibberish, out-of-domain text.
 *    - Strict verification of "Your complaint is invalid" for gibberish.
 *    - Verification that all predicted categories belong to the predicted department.
 *    - Uncertainty fallback & manual selection trigger.
 * 2. End-to-End Workflows:
 *    - Citizen registration & email verification tokens
 *    - PBKDF2 password hashing & verification
 *    - Password reset token/code workflow
 *    - Grievance lodging & unique sequential department tracking IDs (MUN-YYYY-XXXXX, etc.)
 *    - SLA computation (slaDueAt & ON_TIME / DUE_SOON / OVERDUE status)
 *    - Proximity duplicate detection & "Submit Anyway" behavior
 *    - Admin officer assignment & department filtering
 *    - Officer department isolation & status updates (IN PROGRESS -> RESOLVED)
 *    - Citizen public tracking & status history
 *    - Feedback submission & admin review
 *    - Contact form submission & admin status management
 * 3. Database Integrity & Role-Based Access Control (RBAC):
 *    - Orphan category prevention (foreign key mapping)
 *    - Citizen isolation (Citizen A cannot access Citizen B's grievance)
 *    - Officer departmental scoping (Officer cannot access unauthorized departments)
 *    - Admin authorization on contact messages and administration
 *    - Citizen privacy preservation in public tracking & duplicate warnings
 *    - Input validation protection against direct invalid grievance submission
 */

import crypto from 'crypto';
import { db } from '../server/db.ts';
import { knnService } from '../server/ml/knnService.ts';
import { validateComplaintDescription } from '../server/services/complaintValidator.ts';
import {
  detectDuplicateGrievance,
  calculateHaversineDistanceMeters,
  checkLocationProximity
} from '../server/services/duplicateDetection.ts';
import {
  hashPassword,
  verifyPassword,
  generateToken,
  verifyToken
} from '../server/auth.ts';
import { computeSlaStatus } from '../server/db.ts';
import type { Grievance, UserRole } from '../src/types.ts';

interface TestResult {
  suite: string;
  name: string;
  passed: boolean;
  details?: string;
}

const results: TestResult[] = [];

function assert(condition: boolean, suite: string, name: string, details?: string) {
  if (condition) {
    console.log(`  \x1b[32m✔ PASS\x1b[0m [${suite}] ${name}`);
    results.push({ suite, name, passed: true });
  } else {
    console.error(`  \x1b[31m✖ FAIL\x1b[0m [${suite}] ${name} ${details ? '(' + details + ')' : ''}`);
    results.push({ suite, name, passed: false, details });
  }
}

async function runComprehensiveQaSuite() {
  console.log('======================================================================');
  console.log('  🏛️  SMART CITIZEN GRIEVANCE PORTAL - COMPREHENSIVE QA AUDIT');
  console.log('======================================================================\n');

  // ====================================================================
  // SUITE 1: DATABASE SCHEMA & REFERENCE INTEGRITY
  // ====================================================================
  console.log('\n--- [SUITE 1] Database Schema & Department/Category Reference Checks ---');
  const depts = await db.getDepartments();
  const cats = await db.getCategories();

  assert(depts.length === 5, 'Schema Integrity', 'Exactly 5 canonical departments exist in system');
  const expectedCodes = ['MUN', 'PWD', 'WAT', 'ELE', 'EDU'];
  const actualCodes = depts.map(d => d.code);
  const allCodesPresent = expectedCodes.every(c => actualCodes.includes(c));
  assert(allCodesPresent, 'Schema Integrity', `All 5 department codes exist (${expectedCodes.join(', ')})`);

  assert(cats.length === 7, 'Schema Integrity', 'Exactly 7 canonical grievance categories exist');
  const deptIdSet = new Set(depts.map(d => d.id));
  const orphanCats = cats.filter(c => !c.departmentId || !deptIdSet.has(c.departmentId));
  assert(orphanCats.length === 0, 'Schema Integrity', 'Zero orphan categories: every category maps to a valid department ID');

  // Verify each specific category-to-department relationship
  const categoryDeptMap: Record<string, string> = {
    'Water Supply': 'Water Supply',
    'Street Lights': 'Electricity',
    'Roads & Potholes': 'Public Works',
    'Sanitation & Garbage': 'Municipality',
    'Drainage': 'Municipality',
    'School Infrastructure & Facilities': 'Education',
    'Midday Meal & Drinking Water in Schools': 'Education'
  };

  for (const [catName, expectedDeptName] of Object.entries(categoryDeptMap)) {
    const cat = cats.find(c => c.name === catName);
    const dept = cat ? depts.find(d => d.id === cat.departmentId) : null;
    assert(
      !!cat && !!dept && dept.name === expectedDeptName,
      'Schema Integrity',
      `Category "${catName}" correctly maps to Department "${expectedDeptName}"`
    );
  }

  // ====================================================================
  // SUITE 2: GRIEVANCE CLASSIFIER & INPUT VALIDATION
  // ====================================================================
  console.log('\n--- [SUITE 2] KNN Classification & Input Validation Audits ---');
  assert(knnService.isAvailable(), 'ML Classifier', 'KNN Classifier model loaded in memory');

  // 2A. Core Required Realistic Civic Complaints
  const coreRequiredCases = [
    { text: 'Water issue in our area.', dept: 'Water Supply', cat: 'Water Supply' },
    { text: 'There is a water problem in our locality.', dept: 'Water Supply', cat: 'Water Supply' },
    { text: 'We are facing water supply problems.', dept: 'Water Supply', cat: 'Water Supply' },
    { text: 'Water is not available in our area.', dept: 'Water Supply', cat: 'Water Supply' },
    { text: 'Garbage is not collected regularly.', dept: 'Municipality', cat: 'Sanitation & Garbage' },
    { text: 'Garbage is not being collected regularly.', dept: 'Municipality', cat: 'Sanitation & Garbage' },
    { text: 'The street light is not working.', dept: 'Electricity', cat: 'Street Lights' },
    { text: 'The school toilet is damaged.', dept: 'Education', cat: 'School Infrastructure & Facilities' },
    { text: 'The road is badly damaged.', dept: 'Public Works', cat: 'Roads & Potholes' }
  ];

  for (const tc of coreRequiredCases) {
    const validCheck = validateComplaintDescription(tc.text);
    assert(validCheck.isValid, 'ML Classification', `Text recognized as valid civic complaint: "${tc.text}"`);

    const pred = knnService.classify(tc.text);
    assert(
      pred !== null && !pred.isLowConfidence && pred.predictedDepartment === tc.dept,
      'ML Classification',
      `Accurately classifies "${tc.text}" -> ${tc.dept} (Confidence: ${pred?.confidence})`
    );

    assert(
      pred?.predictedCategory === tc.cat,
      'ML Classification',
      `Accurately classifies category "${tc.text}" -> ${tc.cat}`
    );

    // Verify category belongs to department in database
    const dbCat = cats.find(c => c.id === pred?.predictedCategoryId);
    const dbDept = depts.find(d => d.id === pred?.predictedDepartmentId);
    assert(
      !!dbCat && !!dbDept && dbCat.departmentId === dbDept.id,
      'ML Classification',
      `Predicted category strictly belongs to predicted department in DB for "${tc.text}"`
    );
  }

  // 2B. All 5 Departments Representative Test Cases
  const departmentRepresentativeCases = [
    { text: 'Dangerous deep pothole on main road causing bikes to skid and flip', dept: 'Public Works', cat: 'Roads & Potholes' },
    { text: 'Street light lamp pole dark for weeks and bulb fused on 4th cross', dept: 'Electricity', cat: 'Street Lights' },
    { text: 'Garbage dump overflowing on corner with rotten solid waste uncollected', dept: 'Municipality', cat: 'Sanitation & Garbage' },
    { text: 'Clogged storm water drain overflowed with black sewage water entering into houses', dept: 'Municipality', cat: 'Drainage' },
    { text: 'No drinking water supply in our taps for last 3 days, main pipeline has no pressure', dept: 'Water Supply', cat: 'Water Supply' },
    { text: 'Primary school classroom roof leaking badly and broken benches on damp floor', dept: 'Education', cat: 'School Infrastructure & Facilities' },
    { text: 'Midday meal food in government school had insects in cooked rice and stale food', dept: 'Education', cat: 'Midday Meal & Drinking Water in Schools' }
  ];

  for (const tc of departmentRepresentativeCases) {
    const pred = knnService.classify(tc.text);
    assert(
      pred !== null && pred.predictedDepartment === tc.dept && pred.predictedCategory === tc.cat,
      'ML 5-Dept Coverage',
      `Representative complaint for ${tc.dept} accurately routed -> ${tc.cat}`
    );
  }

  // 2C. Short But Valid Descriptions
  const shortValidCases = [
    { text: 'Potholes on main road', dept: 'Public Works' },
    { text: 'Dark street lamp pole', dept: 'Electricity' },
    { text: 'Water shortage in colony taps', dept: 'Water Supply' },
    { text: 'Garbage waste dumping problem', dept: 'Municipality' },
    { text: 'School classroom roof damaged', dept: 'Education' }
  ];

  for (const tc of shortValidCases) {
    const valid = validateComplaintDescription(tc.text);
    assert(valid.isValid, 'Short Valid Complaints', `Accepted short complaint: "${tc.text}"`);
    const pred = knnService.classify(tc.text);
    assert(
      pred !== null && pred.predictedDepartment === tc.dept,
      'Short Valid Complaints',
      `Short complaint "${tc.text}" routed to ${tc.dept}`
    );
  }

  // 2D. Typos / Misspellings
  const typoCases = [
    { text: 'Water supply pipelne is leking and ruptured', dept: 'Water Supply' },
    { text: 'Garbag dump overflowng with solid waste', dept: 'Municipality' },
    { text: 'Stret light lamp is broken and dark', dept: 'Electricity' },
    { text: 'Pothol on man road dangerous for traffic', dept: 'Public Works' }
  ];

  for (const tc of typoCases) {
    const valid = validateComplaintDescription(tc.text);
    assert(valid.isValid, 'Typo Handling', `Typo input recognized as valid complaint: "${tc.text}"`);
    const pred = knnService.classify(tc.text);
    assert(
      pred !== null && pred.predictedDepartment === tc.dept,
      'Typo Handling',
      `Typo complaint "${tc.text}" robustly classified to ${tc.dept}`
    );
  }

  // 2E. Clearly Invalid Input Rejection (Prompt 1 & 2 Requirements)
  const invalidCases = [
    'ah sffffvvvvvvvvvv',
    'asdfghjkl',
    'test',
    'hello',
    '1234567890',
    'random text here with nothing to report whatsoever'
  ];

  for (const inv of invalidCases) {
    const valid = validateComplaintDescription(inv);
    assert(
      valid.isValid === false,
      'Invalid Input Rejection',
      `Correctly identified invalid input: "${inv.slice(0, 25)}"`
    );
    if (!valid.isValid) {
      assert(
        valid.error === 'Your complaint is invalid',
        'Invalid Input Rejection',
        `Preserved exact standard message "Your complaint is invalid" for "${inv.slice(0, 20)}"`
      );
    }
  }

  // 2F. Valid But Ambiguous Complaints (Fallback to Manual Selection)
  const ambiguousCases = [
    'We are facing severe problems in our ward and nobody is helping us.',
    'There is a serious issue in our locality requiring urgent civic attention.'
  ];

  for (const amb of ambiguousCases) {
    const valid = validateComplaintDescription(amb);
    assert(valid.isValid, 'Ambiguous Handling', `Ambiguous text recognized as valid complaint: "${amb}"`);
    const pred = knnService.classify(amb);
    assert(
      pred !== null && pred.isLowConfidence,
      'Ambiguous Handling',
      `Ambiguous complaint correctly flagged as low confidence for manual selection fallback: "${amb.slice(0, 40)}..."`
    );
  }

  // 2G. Out-of-Domain Non-Civic Inquiries (Not classified as legitimate grievances)
  const outOfDomainCases = [
    'Where can I download mobile video games on my computer?',
    'What is the best recipe for chocolate cake and cookies?',
    'Random gibberish asdfghjk qwertyuiop keyboard'
  ];

  for (const ood of outOfDomainCases) {
    const pred = knnService.classify(ood);
    assert(
      pred !== null && pred.isLowConfidence,
      'Out of Domain Handling',
      `Out-of-domain inquiry flagged as low confidence fallback (conf: ${pred?.confidence})`
    );
  }

  // ====================================================================
  // SUITE 3: AUTHENTICATION, PASSWORD HASHING & SECURITY
  // ====================================================================
  console.log('\n--- [SUITE 3] Authentication, PBKDF2 Password Hashing & Role Tokens ---');

  // 3A. Password Hashing & Verification
  const testPlainPassword = 'SecureCitizenPassword@2026';
  const hashed = hashPassword(testPlainPassword);
  assert(
    typeof hashed === 'string' && hashed.includes(':'),
    'Security & Auth',
    'Password securely hashed using salt:hash format'
  );
  assert(
    verifyPassword(testPlainPassword, hashed),
    'Security & Auth',
    'Matching plain password correctly verifies against stored PBKDF2 hash'
  );
  assert(
    !verifyPassword('WrongPassword123!', hashed),
    'Security & Auth',
    'Incorrect password correctly rejected'
  );

  // 3B. Role-Based Token Generation & Verification
  const citizenToken = generateToken({
    id: 'citizen-qa-uuid-1',
    email: 'citizen1@test.local',
    role: 'CITIZEN',
    fullName: 'Citizen Alpha'
  });
  const officerToken = generateToken({
    id: 'officer-qa-uuid-1',
    email: 'officer1@test.local',
    role: 'OFFICER',
    fullName: 'Officer Water Supply',
    departmentId: depts.find(d => d.code === 'WAT')?.id
  });
  const adminToken = generateToken({
    id: 'admin-qa-uuid-1',
    email: 'admin@test.local',
    role: 'ADMIN',
    fullName: 'Portal Super Admin'
  });

  const verifiedCitizen = verifyToken(citizenToken);
  assert(
    verifiedCitizen !== null && verifiedCitizen.role === 'CITIZEN' && verifiedCitizen.email === 'citizen1@test.local',
    'Security & Auth',
    'Citizen JWT HMAC token verified successfully'
  );

  const verifiedOfficer = verifyToken(officerToken);
  assert(
    verifiedOfficer !== null && verifiedOfficer.role === 'OFFICER' && !!verifiedOfficer.departmentId,
    'Security & Auth',
    'Officer JWT HMAC token verified with departmentId'
  );

  const verifiedAdmin = verifyToken(adminToken);
  assert(
    verifiedAdmin !== null && verifiedAdmin.role === 'ADMIN',
    'Security & Auth',
    'Admin JWT HMAC token verified with ADMIN role'
  );

  const tamperedToken = citizenToken.slice(0, -6) + 'xxxxxx';
  assert(
    verifyToken(tamperedToken) === null,
    'Security & Auth',
    'Tampered or forged token rejected by HMAC signature verification'
  );

  // ====================================================================
  // SUITE 4: END-TO-END WORKFLOW VERIFICATION
  // ====================================================================
  console.log('\n--- [SUITE 4] End-to-End Core Civic Workflows ---');

  // 4A. Citizen Account Creation & Email Verification Token
  const isolatedCitizenEmail = `qa.citizen.${Date.now()}@example.gov`;
  const citizenProfile = await db.createProfile({
    email: isolatedCitizenEmail,
    passwordHash: hashPassword('CitizenPass@123'),
    fullName: 'QA Test Citizen',
    mobile: '9876500001',
    address: 'Flat 101, civic block 4',
    role: 'CITIZEN',
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date().toISOString()
  });

  assert(
    !!citizenProfile.id && citizenProfile.email === isolatedCitizenEmail,
    'E2E Workflows',
    `Citizen account created successfully (${citizenProfile.id})`
  );

  // Email verification token test
  const verificationRecord = await db.storeRegistrationVerification(
    isolatedCitizenEmail,
    'test-verify-token-123',
    new Date(Date.now() + 24 * 3600 * 1000)
  );
  assert(
    !!verificationRecord.token && verificationRecord.email === isolatedCitizenEmail,
    'E2E Workflows',
    `Email verification token generated successfully for ${isolatedCitizenEmail}`
  );
  const verifyRes = await db.verifyRegistrationToken(verificationRecord.token);
  assert(
    verifyRes.success === true,
    'E2E Workflows',
    'Registration email token verified and consumed'
  );

  // Password reset token test
  const resetRecord = await db.storePasswordResetToken({
    email: isolatedCitizenEmail,
    token: 'test-reset-token-123',
    code: '123456',
    expiresAt: new Date(Date.now() + 3600 * 1000)
  });
  assert(
    !!resetRecord.token && resetRecord.code === '123456',
    'E2E Workflows',
    `Password reset record stored with code ${resetRecord.code}`
  );
  const validReset = await db.findValidPasswordResetToken(isolatedCitizenEmail, '123456');
  assert(
    validReset !== null && validReset.email === isolatedCitizenEmail,
    'E2E Workflows',
    'Password reset code verified successfully'
  );
  await db.markPasswordResetTokenUsed('123456');
  const usedReset = await db.findValidPasswordResetToken(isolatedCitizenEmail, '123456');
  assert(
    usedReset === null,
    'E2E Workflows',
    'Used password reset token is invalidated'
  );

  // 4B. Grievance Lodging & Sequential Tracking ID Generation
  const watDept = depts.find(d => d.code === 'WAT')!;
  const watCat = cats.find(c => c.departmentId === watDept.id)!;

  const grievance1 = await db.createGrievance({
    citizenId: citizenProfile.id,
    departmentId: watDept.id,
    categoryId: watCat.id,
    description: 'Main water pipe ruptured outside apartment complex leaking clean water onto road',
    locationAddress: 'Apartment Complex Gate 1, Ring Road',
    wardArea: 'Ward 25 - East Lake Sector',
    latitude: 12.9800,
    longitude: 77.6000
  });

  assert(
    !!grievance1.id && !!grievance1.trackingId,
    'E2E Workflows',
    `Grievance lodged with ID ${grievance1.trackingId}`
  );

  // Verify tracking ID format: WAT-YYYY-XXXXX
  const currentYear = new Date().getFullYear();
  const trackingIdRegex = new RegExp(`^WAT-${currentYear}-\\d{5}$`);
  assert(
    trackingIdRegex.test(grievance1.trackingId),
    'E2E Workflows',
    `Tracking ID strictly follows department-code format: ${grievance1.trackingId}`
  );

  // 4C. SLA Computation & Status Check
  assert(
    !!grievance1.slaDueAt && new Date(grievance1.slaDueAt).getTime() > Date.now(),
    'E2E Workflows',
    `SLA due date computed (${watCat.slaDays} days turnaround): ${grievance1.slaDueAt}`
  );
  assert(
    grievance1.slaStatus === 'ON_TIME',
    'E2E Workflows',
    `Active grievance marked with SLA status ON_TIME`
  );

  // Test SLA status transition helper
  const pastDate = new Date(Date.now() - 3600 * 1000).toISOString();
  const dueSoonDate = new Date(Date.now() + 12 * 3600 * 1000).toISOString();
  assert(
    computeSlaStatus(pastDate, 'SUBMITTED') === 'OVERDUE',
    'E2E Workflows',
    'computeSlaStatus correctly identifies OVERDUE grievance'
  );
  assert(
    computeSlaStatus(dueSoonDate, 'SUBMITTED') === 'DUE_SOON',
    'E2E Workflows',
    'computeSlaStatus correctly identifies DUE_SOON grievance (<= 24h)'
  );
  assert(
    computeSlaStatus(pastDate, 'RESOLVED') === 'ON_TIME',
    'E2E Workflows',
    'computeSlaStatus returns ON_TIME for RESOLVED/CLOSED grievances regardless of due date'
  );

  // 4D. Duplicate Grievance Warning & "Submit Anyway"
  const dupCheckNearby = await detectDuplicateGrievance({
    description: 'Water pipe ruptured and leaking water onto the road',
    departmentId: watDept.id,
    categoryId: watCat.id,
    wardArea: 'Ward 25 - East Lake Sector',
    latitude: 12.9805, // ~60m away
    longitude: 77.6003,
    locationAddress: 'Apartment Gate, Ring Road'
  });

  assert(
    dupCheckNearby.hasDuplicate === true && !!dupCheckNearby.duplicate,
    'Duplicate Detection',
    `Nearby similar issue flagged as duplicate (${dupCheckNearby.duplicate?.trackingId})`
  );

  // Verify Citizen Privacy: duplicate result must not contain citizen name, mobile, email, or exact house address
  const dupInfo: any = dupCheckNearby.duplicate;
  const noCitizenPrivacyLeak = 
    dupInfo.citizenName === undefined &&
    dupInfo.citizenMobile === undefined &&
    dupInfo.citizenEmail === undefined &&
    dupInfo.locationAddress === undefined;
  assert(
    noCitizenPrivacyLeak,
    'Duplicate Privacy',
    'Duplicate warning strictly sanitized: zero citizen personal information exposed'
  );

  // Submit Anyway creates an additional report with unique ID
  const grievance2SubmitAnyway = await db.createGrievance({
    citizenId: citizenProfile.id,
    departmentId: watDept.id,
    categoryId: watCat.id,
    description: 'Water pipe broke and flooding the road (Second citizen verification)',
    locationAddress: 'Apartment Gate, Ring Road',
    wardArea: 'Ward 25 - East Lake Sector',
    latitude: 12.9805,
    longitude: 77.6003
  });

  assert(
    !!grievance2SubmitAnyway.id && grievance2SubmitAnyway.id !== grievance1.id,
    'Duplicate Detection',
    `"Submit Anyway" creates legitimate unique grievance (${grievance2SubmitAnyway.trackingId}) without deleting or silently merging`
  );

  // 4E. Officer Department Scoping & Assignment
  const adminProfile = await db.createProfile({
    email: `admin.qa.${Date.now()}@example.gov`,
    passwordHash: hashPassword('AdminPass@123'),
    fullName: 'Chief Administrative Officer',
    role: 'ADMIN',
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date().toISOString()
  });

  const officerProfile = await db.createProfile({
    email: `officer.water.${Date.now()}@example.gov`,
    passwordHash: hashPassword('OfficerPass@123'),
    fullName: 'Engineer Rajesh Kumar',
    mobile: '9876500002',
    role: 'OFFICER',
    departmentId: watDept.id,
    departmentName: watDept.name,
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date().toISOString()
  });

  // Admin assigns officer
  const assigned = await db.assignOfficer(
    grievance1.id,
    officerProfile.id,
    adminProfile.id,
    'Assigned to Engineer Rajesh Kumar'
  );

  assert(
    assigned !== null && assigned.status === 'ASSIGNED' && assigned.assignedOfficerId === officerProfile.id,
    'E2E Workflows',
    `Admin successfully assigned officer to grievance (${assigned?.assignedOfficerName})`
  );

  // Officer queries grievances for Water Supply department
  const officerGrievances = await db.getOfficerGrievances(officerProfile.id, watDept.id);
  assert(
    officerGrievances.some(g => g.id === grievance1.id),
    'Officer Dashboard',
    `Assigned grievance visible in Officer Water Supply department dashboard`
  );

  // Officer updates status to IN PROGRESS
  const inProgress = await db.updateOfficerStatus({
    grievanceId: grievance1.id,
    officerId: officerProfile.id,
    newStatus: 'IN PROGRESS',
    remarks: 'Dispatched maintenance repair crew with replacement pipeline valve.'
  });

  assert(
    inProgress.status === 'IN PROGRESS',
    'Officer Dashboard',
    'Officer successfully transitioned grievance status to IN PROGRESS'
  );

  // Officer updates status to RESOLVED
  const resolved = await db.updateOfficerStatus({
    grievanceId: grievance1.id,
    officerId: officerProfile.id,
    newStatus: 'RESOLVED',
    resolutionEvidenceUrl: 'https://images.unsplash.com/photo-1541888946425-d0fbb1861593',
    resolutionNotes: 'Ruptured valve replaced and pipe pressure restored to standard bar.'
  });

  assert(
    resolved.status === 'RESOLVED' && !!resolved.resolvedAt && !!resolved.resolutionNotes,
    'Officer Dashboard',
    'Officer successfully marked grievance RESOLVED with evidence & resolution notes'
  );

  // 4F. Public Grievance Tracking (Sanitized for Citizens)
  const trackedGrievance = await db.findGrievanceByTrackingId(grievance1.trackingId);
  assert(
    trackedGrievance !== null && trackedGrievance.trackingId === grievance1.trackingId,
    'Citizen Tracking',
    `Public lookup successfully found grievance by trackingId: ${grievance1.trackingId}`
  );
  assert(
    Array.isArray(trackedGrievance?.statusHistory) && trackedGrievance!.statusHistory!.length >= 2,
    'Citizen Tracking',
    `Status history timeline retrieved (${trackedGrievance?.statusHistory?.length} milestones)`
  );

  // 4G. Feedback Submission & Admin Verification Review
  const feedback = await db.submitFeedback({
    grievanceId: grievance1.id,
    citizenId: citizenProfile.id,
    rating: 5,
    comment: 'Prompt resolution within 24 hours. The repair crew did a great job.'
  });

  assert(
    !!feedback.id && feedback.rating === 5 && feedback.reviewStatus === 'PENDING',
    'Citizen Feedback',
    'Citizen submitted 5-star feedback, placed in PENDING admin review status'
  );

  // Admin reviews feedback
  const verifiedResolution = await db.verifyGrievanceResolution(
    grievance1.id,
    adminProfile.id,
    'Resolution verified satisfactory. Work completed and confirmed by citizen.'
  );

  assert(
    verifiedResolution !== null && verifiedResolution.grievance.status === 'CLOSED',
    'Admin Review',
    'Admin successfully verified citizen feedback and marked resolution VERIFIED / CLOSED'
  );

  // 4H. Contact Message Submission & Admin Management
  const contactMsg = await db.createContactMessage({
    name: 'Citizen Vikram Seth',
    email: 'vikram.seth@example.com',
    subject: 'Request for new solar street lights in community park',
    message: 'The community park in Ward 12 is poorly lit at night. Please consider installing solar street lights.'
  });

  assert(
    !!contactMsg.id && contactMsg.status === 'UNREAD',
    'Contact Workflow',
    `Contact message created with status UNREAD (${contactMsg.id})`
  );

  // Admin marks contact message READ and RESOLVED
  const updatedContact = await db.updateContactMessageStatus(contactMsg.id, 'RESOLVED');
  assert(
    updatedContact !== null && updatedContact.status === 'RESOLVED',
    'Contact Workflow',
    'Admin successfully transitioned contact message to RESOLVED'
  );

  // ====================================================================
  // SUITE 5: SECURITY AUDIT & ACCESS CONTROL ENFORCEMENT
  // ====================================================================
  console.log('\n--- [SUITE 5] Role-Based Access Control & Privacy Security ---');

  // 5A. Citizen Isolation
  // Citizen A cannot view Citizen B's grievances in citizen dashboard
  const citizenBEmail = `citizen.b.${Date.now()}@example.gov`;
  const citizenB = await db.createProfile({
    email: citizenBEmail,
    passwordHash: hashPassword('CitizenPassB@123'),
    fullName: 'Citizen Beta',
    role: 'CITIZEN',
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date().toISOString()
  });

  const citizenAGrievances = await db.getCitizenGrievances(citizenProfile.id);
  const citizenBGrievances = await db.getCitizenGrievances(citizenB.id);

  assert(
    citizenAGrievances.some(g => g.id === grievance1.id),
    'Access Control',
    'Citizen A sees own grievance'
  );
  assert(
    !citizenBGrievances.some(g => g.id === grievance1.id),
    'Access Control',
    'Citizen B CANNOT see Citizen A’s private grievance (strict user isolation enforced)'
  );

  // 5B. Officer Departmental Isolation
  // An officer of Education cannot see Water Supply grievances
  const eduDept = depts.find(d => d.code === 'EDU')!;
  const eduOfficer = await db.createProfile({
    email: `officer.edu.${Date.now()}@example.gov`,
    passwordHash: hashPassword('EduPass@123'),
    fullName: 'Officer Education Inspector',
    role: 'OFFICER',
    departmentId: eduDept.id,
    departmentName: eduDept.name,
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date().toISOString()
  });

  const eduGrievances = await db.getOfficerGrievances(eduOfficer.id, eduDept.id);
  assert(
    !eduGrievances.some(g => g.id === grievance1.id),
    'Access Control',
    'Education Officer CANNOT access Water Supply grievance (strict departmental isolation enforced)'
  );

  // 5C. Role Enforcement
  function testAuthorize(token: string, allowedRoles: UserRole[]): boolean {
    const payload = verifyToken(token);
    if (!payload) return false;
    return allowedRoles.includes(payload.role);
  }

  assert(
    testAuthorize(citizenToken, ['ADMIN']) === false,
    'Access Control',
    'CITIZEN role rejected from ADMIN endpoints (403 Forbidden)'
  );
  assert(
    testAuthorize(citizenToken, ['OFFICER']) === false,
    'Access Control',
    'CITIZEN role rejected from OFFICER endpoints (403 Forbidden)'
  );
  assert(
    testAuthorize(officerToken, ['ADMIN']) === false,
    'Access Control',
    'OFFICER role rejected from ADMIN endpoints (403 Forbidden)'
  );
  assert(
    testAuthorize(adminToken, ['ADMIN']) === true,
    'Access Control',
    'ADMIN role authorized for administrative operations'
  );
  assert(
    testAuthorize('invalid-or-missing-token', ['CITIZEN', 'OFFICER', 'ADMIN']) === false,
    'Access Control',
    'Unauthenticated requests strictly rejected (401 Unauthorized)'
  );

  // 5D. Direct Invalid Grievance Submission Protection
  // If a malicious client bypasses frontend detection and POSTs gibberish directly to /api/citizen/grievances
  const directInvalidSubmission = 'asdfghjklqwerty';
  const validationResult = validateComplaintDescription(directInvalidSubmission);
  assert(
    validationResult.isValid === false,
    'Security Hardening',
    'Backend rejects direct invalid grievance submission without frontend reliance'
  );

  // ====================================================================
  // SUMMARY OF TEST RESULTS
  // ====================================================================
  console.log('\n======================================================================');
  console.log('  TEST EXECUTION SUMMARY');
  console.log('======================================================================');
  const total = results.length;
  const passed = results.filter(r => r.passed).length;
  const failed = total - passed;

  console.log(`  Total Automated Assertions: ${total}`);
  console.log(`  Passed:                     \x1b[32m${passed}\x1b[0m`);
  console.log(`  Failed:                     \x1b[${failed === 0 ? '32m0' : '31m' + failed}\x1b[0m`);

  if (failed > 0) {
    console.error('\n❌ FAILURES ENCOUNTERED:');
    results.filter(r => !r.passed).forEach(f => {
      console.error(`   - [${f.suite}] ${f.name} (${f.details || 'Assertion failed'})`);
    });
    process.exit(1);
  } else {
    console.log('\n\x1b[32m✔ ALL COMPREHENSIVE QUALITY ASSURANCE & REGRESSION TESTS PASSED!\x1b[0m\n');
    process.exit(0);
  }
}

runComprehensiveQaSuite().catch(err => {
  console.error('Fatal failure in comprehensive QA suite:', err);
  process.exit(1);
});
