import { knnService } from '../server/ml/knnService.ts';
import { validateComplaintDescription } from '../server/services/complaintValidator.ts';
import { db } from '../server/db.ts';

async function runTests() {
  console.log('====================================================');
  console.log('🧪 Running KNN Classifier Unit & Integration Tests');
  console.log('====================================================\n');

  let passed = 0;
  let failed = 0;

  function assert(condition: boolean, testName: string, detail?: string) {
    if (condition) {
      console.log(`  ✅ PASS: ${testName}`);
      passed++;
    } else {
      console.error(`  ❌ FAIL: ${testName} ${detail ? '(' + detail + ')' : ''}`);
      failed++;
    }
  }

  // 1. Model Initialization
  assert(knnService.isAvailable(), 'KNN Model is loaded and available in memory');
  const info = knnService.getModelInfo();
  assert(info !== null && info.k > 0, `Model info retrieved (K=${info?.k}, Total samples=${info?.totalTrainingSamples})`);

  // 2. The 8 Required Realistic Training Examples (Requirement 4 & 3)
  console.log('\n[Suite 1] Explicit User-Required Realistic Civic Complaints:');
  const requiredCases = [
    {
      description: 'Water issue in our area.',
      expectedDept: 'Water Supply',
      expectedCat: 'Water Supply'
    },
    {
      description: 'There is a water problem in our locality.',
      expectedDept: 'Water Supply',
      expectedCat: 'Water Supply'
    },
    {
      description: 'We are facing water supply problems.',
      expectedDept: 'Water Supply',
      expectedCat: 'Water Supply'
    },
    {
      description: 'Water is not available in our area.',
      expectedDept: 'Water Supply',
      expectedCat: 'Water Supply'
    },
    {
      description: 'Garbage is not collected regularly.',
      expectedDept: 'Municipality',
      expectedCat: 'Sanitation & Garbage'
    },
    {
      description: 'The street light is not working.',
      expectedDept: 'Electricity',
      expectedCat: 'Street Lights'
    },
    {
      description: 'The school toilet is damaged.',
      expectedDept: 'Education',
      expectedCat: 'School Infrastructure & Facilities'
    },
    {
      description: 'The road is badly damaged.',
      expectedDept: 'Public Works',
      expectedCat: 'Roads & Potholes'
    }
  ];

  for (const tc of requiredCases) {
    const res = knnService.classify(tc.description);
    assert(
      res !== null && res.predictedDepartment === tc.expectedDept,
      `Classifies "${tc.description}" -> ${tc.expectedDept}`,
      `Predicted: ${res?.predictedDepartment}, Expected: ${tc.expectedDept}`
    );
    assert(
      res !== null && res.predictedCategory === tc.expectedCat,
      `Category for "${tc.description}" -> ${tc.expectedCat}`,
      `Predicted: ${res?.predictedCategory}, Expected: ${tc.expectedCat}`
    );
    assert(
      res !== null && !res.isLowConfidence,
      `High confidence prediction for "${tc.description}" (conf: ${res?.confidence})`,
      `LowConfidence was ${res?.isLowConfidence}`
    );
  }

  // 3. Representative Department & Category Coverage (All 5 Departments, All 7 Categories)
  console.log('\n[Suite 2] Representative Complaints Across All 5 Departments:');
  const departmentCases = [
    {
      description: 'Dangerous deep pothole on main road causing bikes to skid and flip',
      expectedDept: 'Public Works',
      expectedCat: 'Roads & Potholes'
    },
    {
      description: 'Street light lamp pole dark for weeks and bulb fused on 4th cross',
      expectedDept: 'Electricity',
      expectedCat: 'Street Lights'
    },
    {
      description: 'Garbage dump overflowing on corner with rotten solid waste uncollected',
      expectedDept: 'Municipality',
      expectedCat: 'Sanitation & Garbage'
    },
    {
      description: 'Clogged storm water drain overflowed with black sewage water entering into houses',
      expectedDept: 'Municipality',
      expectedCat: 'Drainage'
    },
    {
      description: 'No drinking water supply in our taps for last 3 days, main pipeline has no pressure',
      expectedDept: 'Water Supply',
      expectedCat: 'Water Supply'
    },
    {
      description: 'Primary school classroom roof leaking badly and broken benches on damp floor',
      expectedDept: 'Education',
      expectedCat: 'School Infrastructure & Facilities'
    },
    {
      description: 'Midday meal food in government school had insects in cooked rice and stale food',
      expectedDept: 'Education',
      expectedCat: 'Midday Meal & Drinking Water in Schools'
    }
  ];

  for (const tc of departmentCases) {
    const res = knnService.classify(tc.description);
    assert(
      res !== null && res.predictedDepartment === tc.expectedDept,
      `Department matched: ${tc.expectedDept}`,
      `Predicted: ${res?.predictedDepartment}`
    );
    assert(
      res !== null && res.predictedCategory === tc.expectedCat,
      `Category matched: ${tc.expectedCat}`,
      `Predicted: ${res?.predictedCategory}`
    );
    assert(
      res !== null && !res.isLowConfidence,
      `Confident classification for ${tc.expectedDept} -> ${tc.expectedCat} (${res?.confidence})`
    );
  }

  // 4. Valid Ambiguous Complaints
  console.log('\n[Suite 3] Valid But Ambiguous Complaints (Fallback to Manual Selection):');
  const ambiguousText1 = 'We are facing severe problems in our ward and nobody is helping us.';
  const val1 = validateComplaintDescription(ambiguousText1);
  assert(val1.isValid, `Valid complaint description check passes for ambiguous text`);
  const ambRes1 = knnService.classify(ambiguousText1);
  assert(
    ambRes1 !== null && ambRes1.isLowConfidence,
    `Correctly marks department-ambiguous text as low confidence for manual selection fallback`,
    `lowConf: ${ambRes1?.isLowConfidence}, conf: ${ambRes1?.confidence}`
  );

  // 5. Clearly Invalid Input Validation (Requirement 6)
  console.log('\n[Suite 4] Clearly Invalid Input Rejection:');
  const invalidInputs = [
    { text: 'ah sffffvvvvvvvvvv', reason: 'repeated characters / unpronounceable' },
    { text: 'asdfghjkl', reason: 'keyboard row sequence' },
    { text: 'test', reason: 'placeholder word' },
    { text: 'hello', reason: 'greeting / non-complaint' },
    { text: '1234567890', reason: 'numeric sequence' },
    { text: 'random text here with nothing to report whatsoever', reason: 'non-civic content' }
  ];

  for (const inv of invalidInputs) {
    const res = validateComplaintDescription(inv.text);
    assert(
      !res.isValid && res.error === 'Your complaint is invalid',
      `Rejects invalid input "${inv.text}" with exact message "Your complaint is invalid" (${inv.reason})`,
      `Got isValid=${res.isValid}, error=${res.error}`
    );
  }

  // 6. Out-of-Domain & Unrelated Inquiries (Thresholding Check)
  console.log('\n[Suite 5] Out-of-Domain Non-Civic Inquiries (Thresholding):');
  const outOfDomainQueries = [
    'What is the secret recipe for Italian pasta bolognese?',
    'Random gibberish asdfghjk qwerty 998877',
    'Where to download multiplayer video games on windows?'
  ];

  for (const query of outOfDomainQueries) {
    const res = knnService.classify(query);
    assert(
      res !== null && res.isLowConfidence,
      `Correctly flags out-of-domain text as low-confidence: "${query.slice(0, 30)}..."`,
      `Confidence: ${res?.confidence}, LowConfidence: ${res?.isLowConfidence}`
    );
  }

  // 7. Database IDs Consistency
  console.log('\n[Suite 6] Supabase Database Category-to-Department Association:');
  const allDepts = await db.getDepartments();
  const allCats = await db.getCategories();

  for (const tc of requiredCases) {
    const res = knnService.classify(tc.description);
    const dbDept = allDepts.find(d => d.id === res?.predictedDepartmentId);
    const dbCat = allCats.find(c => c.id === res?.predictedCategoryId);

    assert(
      !!dbDept && !!dbCat && dbCat.departmentId === dbDept.id,
      `Valid Supabase database pairing for ${tc.expectedDept}: ${dbDept?.name} -> ${dbCat?.name}`
    );
  }

  console.log('\n====================================================');
  console.log(`Test Summary: ${passed} passed, ${failed} failed.`);
  console.log('====================================================\n');

  if (failed > 0) {
    process.exit(1);
  } else {
    process.exit(0);
  }
}

runTests().catch(err => {
  console.error('Test runner failure:', err);
  process.exit(1);
});
