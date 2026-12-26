import { GoogleGenAI } from '@google/genai';
import { db } from '../db.ts';
import { knnService } from '../ml/knnService.ts';
import type { AiAssignmentResult, Department, Category, UserProfile } from '../../src/types.ts';

let cachedAiClient: GoogleGenAI | null = null;
function getGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  if (!cachedAiClient) {
    cachedAiClient = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'smart-citizen-grievance-portal',
        }
      }
    });
  }
  return cachedAiClient;
}

interface OfficerWithWorkload extends UserProfile {
  assignedActiveCount: number;
  resolvedCount: number;
}

/**
 * Predicts Department and Category for a Grievance using K-Nearest Neighbors (KNN) ML.
 * Includes workload-balanced field officer recommendation based on actual database records.
 */
export async function predictComplaintAssignment(params: {
  description: string;
  locationAddress?: string;
  wardArea?: string;
  departmentId?: string;
  categoryId?: string;
}): Promise<AiAssignmentResult> {
  const { description, locationAddress, wardArea, departmentId, categoryId } = params;

  // 1. Fetch real portal data directly from Supabase / DB (Single Source of Truth)
  const [departments, categories, officers] = await Promise.all([
    db.getDepartments().catch(() => [] as Department[]),
    db.getCategories().catch(() => [] as Category[]),
    db.getOfficersWithWorkload().catch(() => [] as OfficerWithWorkload[])
  ]);

  if (departments.length === 0) {
    throw new Error('No departments configured in the database.');
  }

  // 2. PRIMARY CLASSIFIER: K-Nearest Neighbors (KNN) Machine Learning
  try {
    const knnResult = knnService.classify(description);

    if (knnResult) {
      // Find matching department in Supabase records (respecting explicit selection if provided)
      let matchedDept: Department | undefined;
      if (params.departmentId) {
        matchedDept = departments.find(d => d.id === params.departmentId);
      }
      if (!matchedDept) {
        matchedDept = departments.find(d => 
          d.id === knnResult.predictedDepartmentId ||
          d.name.toLowerCase() === knnResult.predictedDepartment.toLowerCase()
        );
      }

      if (!matchedDept && departments.length > 0) {
        matchedDept = departments[0];
      }

      if (matchedDept) {
        // Find matching category belonging strictly to the department
        const deptCategories = categories.filter(c => c.departmentId === matchedDept!.id);
        let matchedCat: Category | undefined;
        if (params.categoryId) {
          matchedCat = deptCategories.find(c => c.id === params.categoryId);
        }
        if (!matchedCat) {
          matchedCat = deptCategories.find(c => 
            c.id === knnResult.predictedCategoryId ||
            c.name.toLowerCase() === knnResult.predictedCategory.toLowerCase()
          );
        }

        if (!matchedCat && deptCategories.length > 0) {
          matchedCat = deptCategories[0];
        }

        // Retrieve eligible active officers for the predicted department
        const deptOfficers = officers.filter(o => o.departmentId === matchedDept!.id);
        let recommendedOfficer: OfficerWithWorkload | undefined;

        if (deptOfficers.length > 0) {
          // Sort ascending by active caseload for municipal workload balancing
          const sorted = [...deptOfficers].sort((a, b) => (a.assignedActiveCount || 0) - (b.assignedActiveCount || 0));
          recommendedOfficer = sorted[0];
        } else if (officers.length > 0) {
          recommendedOfficer = officers[0];
        }

        const officerName = recommendedOfficer ? recommendedOfficer.fullName : 'Field Officer';
        const officerWorkload = recommendedOfficer ? (recommendedOfficer.assignedActiveCount || 0) : 0;

        return {
          predictedDepartmentId: matchedDept.id,
          predictedDepartmentName: matchedDept.name,
          predictedCategoryId: matchedCat?.id || '',
          predictedCategoryName: matchedCat?.name || 'General',
          recommendedOfficerId: recommendedOfficer?.id || '',
          recommendedOfficerName: officerName,
          recommendedOfficerEmail: recommendedOfficer?.email,
          confidence: knnResult.confidence,
          isLowConfidence: knnResult.isLowConfidence,
          algorithm: 'Automated Redressal Classifier',
          topNeighbors: knnResult.topNeighbors.map(n => ({
            department: n.department,
            category: n.category,
            similarity: n.similarity
          })),
          reasoning: knnResult.isLowConfidence
            ? `Low confidence match (${(knnResult.confidence * 100).toFixed(1)}%). Please verify department and category assignment manually.`
            : `Classified into ${matchedDept.name} (${matchedCat?.name || 'General'}). Recommended ${officerName} to optimize active officer caseload (${officerWorkload} active cases).`,
          source: 'knn'
        };
      }
    }
  } catch (knnErr: any) {
    console.warn('[AI Assignment] KNN classifier warning, falling back:', knnErr?.message || knnErr);
  }

  // 3. SECONDARY FALLBACK: Gemini Generative AI (if KNN unavailable)
  try {
    const geminiPromise = callGeminiClassification({
      description,
      locationAddress,
      wardArea,
      departments,
      categories,
      officers
    });
    const timeoutPromise = new Promise<null>((_, reject) => 
      setTimeout(() => reject(new Error('Gemini API timeout')), 4000)
    );

    const geminiResult = await Promise.race([geminiPromise, timeoutPromise]);

    if (geminiResult) {
      return geminiResult;
    }
  } catch (err: any) {
    console.warn('[AI Assignment] Gemini fallback notice:', err?.message || err);
  }

  // 4. TERTIARY FALLBACK: Semantic Rule Heuristics
  return fallbackSemanticAssignment({
    description,
    locationAddress,
    wardArea,
    departmentId,
    categoryId,
    departments,
    categories,
    officers
  });
}

async function callGeminiClassification(params: {
  description: string;
  locationAddress?: string;
  wardArea?: string;
  departments: Department[];
  categories: Category[];
  officers: OfficerWithWorkload[];
}): Promise<AiAssignmentResult | null> {
  const { description, locationAddress, wardArea, departments, categories, officers } = params;

  const ai = getGeminiClient();
  if (!ai) {
    return null;
  }

  // Prepare database-exact lists for Gemini
  const deptList = departments.map(d => `- ${d.name} (Code: ${d.code}): ${d.description || ''}`).join('\n');
  
  const catList = categories.map(c => {
    const parentDept = departments.find(d => d.id === c.departmentId);
    return `- ${c.name} (Department: ${parentDept?.name || 'General'}, SLA: ${c.slaDays} days): ${c.description || ''}`;
  }).join('\n');

  const officerList = officers.map(o => {
    return `- ${o.fullName} (Department: ${o.departmentName}, Active Cases: ${o.assignedActiveCount || 0}, Resolved: ${o.resolvedCount || 0})`;
  }).join('\n');

  const prompt = `
You are the AI Redressal & Assignment Specialist for the Smart Citizen Grievance Portal.

Analyze the citizen complaint below and assign it to the most appropriate existing municipal department, category, and field officer.

MANDATORY RULES:
1. Department MUST be one of the existing departments listed below. NEVER invent departments.
2. Category MUST be one of the existing categories belonging to that department.
3. Recommended Officer MUST be one of the existing verified officers registered in that department. NEVER invent an officer name.
4. When choosing between officers of the same department, prefer the officer with fewer active cases to balance municipal workload.

EXISTING DEPARTMENTS:
${deptList}

EXISTING CATEGORIES:
${catList}

EXISTING OFFICERS (WITH WORKLOAD):
${officerList}

CITIZEN COMPLAINT TO CLASSIFY:
Description: "${description}"
Location: "${locationAddress || 'Not specified'}"
Ward / Area: "${wardArea || 'Not specified'}"

Return ONLY a JSON object in this exact structure:
{
  "departmentName": "Exact Name of Department",
  "categoryName": "Exact Name of Category",
  "recommendedOfficerName": "Exact Name of Officer",
  "reasoning": "Clear explanation of why this department, category, and officer were chosen"
}
`;

  const response = await ai.models.generateContent({
    model: 'gemini-3.8-flash',
    contents: prompt,
    config: {
      temperature: 0.1,
      responseMimeType: 'application/json'
    }
  });

  const rawText = response.text?.trim();
  if (!rawText) return null;

  const parsed = JSON.parse(rawText);
  if (!parsed || !parsed.departmentName) return null;

  // Validate department exists in Supabase
  const matchedDept = departments.find(d => 
    d.name.toLowerCase() === parsed.departmentName.trim().toLowerCase()
  );
  if (!matchedDept) return null;

  // Validate category exists in Supabase for this department
  const deptCategories = categories.filter(c => c.departmentId === matchedDept.id);
  let matchedCat = deptCategories.find(c => 
    c.name.toLowerCase() === parsed.categoryName?.trim().toLowerCase()
  );
  if (!matchedCat && deptCategories.length > 0) {
    matchedCat = deptCategories[0];
  }
  if (!matchedCat) return null;

  // Validate officer exists in Supabase for this department
  const deptOfficers = officers.filter(o => o.departmentId === matchedDept.id);
  let matchedOfficer = deptOfficers.find(o => 
    o.fullName.toLowerCase() === parsed.recommendedOfficerName?.trim().toLowerCase()
  );

  if (!matchedOfficer && deptOfficers.length > 0) {
    matchedOfficer = [...deptOfficers].sort((a, b) => (a.assignedActiveCount || 0) - (b.assignedActiveCount || 0))[0];
  }

  if (!matchedOfficer) return null;

  return {
    predictedDepartmentId: matchedDept.id,
    predictedDepartmentName: matchedDept.name,
    predictedCategoryId: matchedCat.id,
    predictedCategoryName: matchedCat.name,
    recommendedOfficerId: matchedOfficer.id,
    recommendedOfficerName: matchedOfficer.fullName,
    recommendedOfficerEmail: matchedOfficer.email,
    confidence: 0.88,
    isLowConfidence: false,
    algorithm: 'Gemini Generative AI (LLM Fallback)',
    reasoning: parsed.reasoning || `Gemini identified ${matchedDept.name} (${matchedCat.name}). Assigned to ${matchedOfficer.fullName} to balance active workload.`,
    source: 'gemini'
  };
}

function fallbackSemanticAssignment(params: {
  description: string;
  locationAddress?: string;
  wardArea?: string;
  departmentId?: string;
  categoryId?: string;
  departments: Department[];
  categories: Category[];
  officers: OfficerWithWorkload[];
}): AiAssignmentResult {
  const { description, departments, categories, officers } = params;
  const text = (description || '').toLowerCase();

  const scores: Record<string, number> = {
    Municipality: 0,
    Education: 0,
    Electricity: 0,
    'Water Supply': 0,
    'Public Works': 0
  };

  // Electricity
  if (/\b(street\s*light|street\s*lights|street\s*lamp|street\s*lamps|lamp\s*post|light\s*pole|non-functioning\s*light|dark\s*lane|tube\s*light|bulb|transformer|power\s*cut|power\s*outage|blackout|electric\s*shock|electric\s*wire|high\s*voltage|sparking|electricity)\b/.test(text)) {
    scores['Electricity'] += 25;
  }

  // Water Supply
  if (/\b(water\s*supply|drinking\s*water|water\s*leak|water\s*leakage|broken\s*pipe|broken\s*pipeline|supply\s*shortage|no\s*water|low\s*water\s*pressure|contaminated\s*water|dirty\s*water|borewell|water\s*tanker)\b/.test(text)) {
    if (/\b(school\s*drinking\s*water|mid\s*day\s*meal)\b/.test(text)) {
      scores['Education'] += 25;
    } else {
      scores['Water Supply'] += 25;
    }
  } else if (/\b(water|tap|pipeline|leak|leakage)\b/.test(text)) {
    scores['Water Supply'] += 15;
  }

  // Public Works
  if (/\b(road|roads|pothole|potholes|tar|asphalt|badly\s*damaged\s*road|crater|damaged\s*road|road\s*surface|uneven\s*road|broken\s*road|bridge|flyover|divider|footpath|pavement|highway|culvert)\b/.test(text)) {
    scores['Public Works'] += 25;
  }

  // Education
  if (/\b(school\s*toilet|school\s*washroom|school\s*infrastructure|school\s*building|classroom|damaged\s*classroom|school\s*bench|blackboard|midday\s*meal|mid-day\s*meal|school\s*food|student\s*welfare|government\s*school)\b/.test(text)) {
    scores['Education'] += 25;
  } else if (/\b(school|college|student|teacher|principal|headmaster|admissions)\b/.test(text)) {
    scores['Education'] += 8;
  }

  // Municipality
  if (/\b(garbage|trash|waste|dump|dustbin|public\s*bin|litter|street\s*sweeping|sweeper|sanitation|stinking|filthy|cleaning|uncollected\s*garbage|accumulated\s*waste|overflowing\s*dumpster)\b/.test(text)) {
    scores['Municipality'] += 25;
  }
  if (/\b(drain|drainage|clogged\s*drain|stormwater|gutter|sewage|sewer|manhole|stagnant\s*water)\b/.test(text)) {
    scores['Municipality'] += 25;
  }

  let bestDeptName = 'Municipality';
  let highestScore = -1;
  for (const [deptName, score] of Object.entries(scores)) {
    if (score > highestScore) {
      highestScore = score;
      bestDeptName = deptName;
    }
  }

  if (highestScore <= 0 && params.departmentId) {
    const existing = departments.find(d => d.id === params.departmentId);
    if (existing) bestDeptName = existing.name;
  }

  const matchedDept = departments.find(d => d.name.toLowerCase() === bestDeptName.toLowerCase()) || departments[0];
  const deptCategories = categories.filter(c => c.departmentId === matchedDept.id);

  let matchedCat: Category | undefined;
  if (matchedDept.name === 'Municipality') {
    if (/\b(drain|drainage|gutter|sewage|sewer|waterlogged|overflow)\b/.test(text)) {
      matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('drainage'));
    } else {
      matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('sanitation') || c.name.toLowerCase().includes('garbage'));
    }
  } else if (matchedDept.name === 'Education') {
    if (/\b(meal|food|lunch|diet|nutrition|drinking\s*water)\b/.test(text)) {
      matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('meal'));
    } else {
      matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('infrastructure') || c.name.toLowerCase().includes('facilities'));
    }
  } else if (matchedDept.name === 'Electricity') {
    matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('street') || c.name.toLowerCase().includes('light')) || deptCategories[0];
  } else if (matchedDept.name === 'Water Supply') {
    matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('water')) || deptCategories[0];
  } else if (matchedDept.name === 'Public Works') {
    matchedCat = deptCategories.find(c => c.name.toLowerCase().includes('road') || c.name.toLowerCase().includes('pothole')) || deptCategories[0];
  }

  if (!matchedCat && deptCategories.length > 0) {
    matchedCat = deptCategories[0];
  }
  if (!matchedCat && categories.length > 0) {
    matchedCat = categories[0];
  }

  const deptOfficers = officers.filter(o => o.departmentId === matchedDept.id);
  let recommendedOfficer: OfficerWithWorkload | undefined;

  if (deptOfficers.length > 0) {
    const sorted = [...deptOfficers].sort((a, b) => (a.assignedActiveCount || 0) - (b.assignedActiveCount || 0));
    recommendedOfficer = sorted[0];
  } else if (officers.length > 0) {
    recommendedOfficer = officers[0];
  }

  const officerName = recommendedOfficer ? recommendedOfficer.fullName : 'Field Officer';
  const officerWorkload = recommendedOfficer ? (recommendedOfficer.assignedActiveCount || 0) : 0;

  return {
    predictedDepartmentId: matchedDept.id,
    predictedDepartmentName: matchedDept.name,
    predictedCategoryId: matchedCat?.id || '',
    predictedCategoryName: matchedCat?.name || 'General',
    recommendedOfficerId: recommendedOfficer?.id || '',
    recommendedOfficerName: officerName,
    recommendedOfficerEmail: recommendedOfficer?.email,
    confidence: highestScore > 0 ? 0.75 : 0.40,
    isLowConfidence: highestScore <= 0,
    algorithm: 'Heuristic Rule-Based Semantic Matching',
    reasoning: `Rule-based analysis identified ${matchedDept.name} (${matchedCat?.name || 'General'}). Recommended ${officerName} to optimize active officer workload (${officerWorkload} active cases).`,
    source: 'rules'
  };
}
