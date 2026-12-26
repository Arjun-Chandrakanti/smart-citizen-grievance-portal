import { Router } from 'express';
import { GoogleGenAI } from '@google/genai';
import { verifyToken, type TokenPayload } from '../auth.ts';
import { db } from '../db.ts';

const router = Router();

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

const LANGUAGE_NAMES: Record<string, string> = {
  en: 'English',
  hi: 'Hindi (हिंदी)',
  te: 'Telugu (తెలుగు)',
  ta: 'Tamil (தமிழ்)',
  kn: 'Kannada (ಕನ್ನಡ)',
  ml: 'Malayalam (മലയാളം)',
  mr: 'Marathi (मराठी)',
  gu: 'Gujarati (ગુજરાતી)',
  bn: 'Bengali (বাংলা)',
  pa: 'Punjabi (ਪੰਜਾਬੀ)',
  or: 'Odia (ଓଡ଼ିଆ)',
  ur: 'Urdu (اردو)',
  as: 'Assamese (অসমীয়া)'
};

router.post('/', async (req, res) => {
  try {
    const { message, language = 'en', conversationHistory = [] } = req.body;

    if (!message || typeof message !== 'string' || !message.trim()) {
      return res.status(400).json({ error: 'Message is required.' });
    }

    // 1. Authenticate user if token provided
    let user: TokenPayload | null = null;
    const authHeader = req.headers.authorization;
    if (authHeader && authHeader.startsWith('Bearer ')) {
      const token = authHeader.substring(7);
      user = verifyToken(token);
    }

    const role = user?.role || 'PUBLIC';
    const targetLanguage = LANGUAGE_NAMES[language] || 'English';

    // 2. Fetch portal metadata (departments, categories, SLAs)
    const departments = await db.getDepartments().catch(() => []);
    const categories = await db.getCategories().catch(() => []);

    const deptList = departments.map(d => `${d.name} (${d.code})`).join(', ');
    const catList = categories.map(c => `${c.name} (SLA: ${c.slaDays} days)`).join(', ');

    // 3. Assemble Role-Specific Context safely
    let roleSpecificContext = '';
    if (role === 'CITIZEN' && user) {
      const grievances = await db.getCitizenGrievances(user.id).catch(() => []);
      const userGrievancesSummary = grievances.slice(0, 5).map(g => 
        `- ID: ${g.trackingId} | Category: ${g.categoryName} | Status: ${g.status} | Submitted: ${new Date(g.createdAt).toLocaleDateString()} | SLA Due: ${g.slaDueAt ? new Date(g.slaDueAt).toLocaleDateString() : 'N/A'}`
      ).join('\n');

      roleSpecificContext = `
The user is logged in as an authenticated CITIZEN.
Citizen Name: ${user.fullName}
Citizen Email: ${user.email}
Their registered grievances in the database:
${userGrievancesSummary || 'No complaints lodged yet.'}

Citizen permissions:
- Can lodge new grievances with GPS location & photo proof.
- Can track their grievances using Tracking ID.
- Can provide feedback / star rating on resolved grievances.
- CANNOT see other citizens' private data or admin console.
`;
    } else if (role === 'OFFICER' && user) {
      const assigned = await db.getOfficerGrievances(user.id).catch(() => []);
      const activeCount = assigned.filter(g => ['ASSIGNED', 'IN PROGRESS'].includes(g.status)).length;
      const assignedSummary = assigned.slice(0, 5).map(g => 
        `- ID: ${g.trackingId} | Area: ${g.wardArea} | Status: ${g.status} | SLA Status: ${g.slaStatus || 'ON TIME'}`
      ).join('\n');

      roleSpecificContext = `
The user is logged in as a municipal FIELD OFFICER.
Officer Name: ${user.fullName}
Department: ${user.departmentId ? 'Assigned Department' : 'Civic Redressal'}
Active assigned cases: ${activeCount}
Assigned cases summary:
${assignedSummary || 'No active cases currently.'}

Officer instructions:
- Guide them on conducting site inspection, updating status to "IN PROGRESS" or "RESOLVED".
- Uploading resolution completion photo and inspection remarks.
- Adhering to the SLA turnaround due dates.
`;
    } else if (role === 'ADMIN' && user) {
      const stats = await db.getAdminStats().catch(() => null);
      roleSpecificContext = `
The user is logged in as a CENTRAL ADMINISTRATOR.
Admin Name: ${user.fullName}
System Stats: Total: ${stats?.totalGrievances || 0}, Pending: ${stats?.pending || 0}, In Progress: ${stats?.inProgress || 0}, Resolved: ${stats?.resolved || 0}
Admin capabilities:
- Reviewing incoming grievances and assigning to designated field officers.
- Managing officers directory and departments.
- Adjusting SLA category turnaround days.
- Inspecting analytical reports & SLA compliance rates.
`;
    } else {
      roleSpecificContext = `
The user is a PUBLIC VISITOR (Not logged in).
Public capabilities:
- Can browse the public homepage and look up complaints using Grievance Tracking ID (e.g. GRV-2026-0001).
- Can inspect the Officers Directory to contact nodal officers.
- To lodge a complaint, they must Register or Sign In with email verification.
`;
    }

    // 4. System Instruction with strict safety, role awareness, and language directive
    const systemInstruction = `
You are the AI Assistant for the Smart Citizen Grievance Portal (SCGP).
SCGP is a centralized civic grievance redressal portal connecting citizens, municipal officers, and administrators.

CRITICAL DIRECTIVES:
1. Tone: Professional, courteous, helpful, and empathetic municipal assistant.
2. Identity: You are the portal's AI Assistant. DO NOT claim to be a government minister, police officer, or official magistrate.
3. Language: The user's preferred language is ${targetLanguage}.
   - You MUST answer in ${targetLanguage}.
   - If the user addresses you in another Indian language or English, reply naturally in that language or ${targetLanguage}.
4. Role Awareness:
${roleSpecificContext}
5. Portal Data & Facts:
   - Available Departments: ${deptList}
   - Categories & SLA turnaround: ${catList}
   - Grievance Lifecycle: SUBMITTED -> UNDER REVIEW -> ASSIGNED -> IN PROGRESS -> RESOLVED -> CLOSED (or REJECTED)
   - SLA Statuses: ON TIME (within deadline) or OVERDUE (past deadline).
6. Security & Confidentiality Rules:
   - NEVER reveal passwords, auth tokens, database connection strings, or service role keys.
   - NEVER expose another citizen's contact details, phone number, address, or email.
   - NEVER invent or hallucinate fake grievance IDs or fake resolution dates.
   - If a citizen asks about their complaints, refer strictly to the real list provided above or tell them where to click in the portal.
   - If asked about information not in the database, clearly and politely say that the information is not currently recorded.
7. Keep responses concise, clear, and well-structured with bullet points when providing step-by-step instructions.
`;

    // 5. Build conversation history for multi-turn chat
    const contents: any[] = [];
    if (Array.isArray(conversationHistory)) {
      conversationHistory.slice(-6).forEach(item => {
        if (item.text && item.role) {
          contents.push({
            role: item.role === 'assistant' ? 'model' : 'user',
            parts: [{ text: item.text }]
          });
        }
      });
    }
    contents.push({
      role: 'user',
      parts: [{ text: message.trim() }]
    });

    // 6. Call Gemini API server-side when GEMINI_API_KEY is configured
    const ai = getGeminiClient();
    if (!ai) {
      const fallbackReply = generateFallbackResponse(message, role, targetLanguage);
      return res.json({ reply: fallbackReply, role, language });
    }

    try {
      const response = await ai.models.generateContent({
        model: 'gemini-3.8-flash',
        contents,
        config: {
          systemInstruction,
          temperature: 0.7,
        }
      });

      const reply = response.text || "I'm here to help you navigate the Smart Citizen Grievance Portal. Please feel free to ask your question.";
      return res.json({ reply, role, language });
    } catch (apiErr: any) {
      console.warn('Gemini API call warning:', apiErr?.message || apiErr);

      // Safe local knowledge-base fallback if Gemini API is unreachable
      const fallbackReply = generateFallbackResponse(message, role, targetLanguage);
      return res.json({ reply: fallbackReply, role, language });
    }
  } catch (err: any) {
    console.error('Chat endpoint error:', err);
    return res.status(500).json({ 
      error: "Sorry, I couldn't process that question right now. Please try again." 
    });
  }
});

// Built-in rule-based knowledge fallback in case of transient API connectivity issues
function generateFallbackResponse(message: string, role: string, langName: string): string {
  const q = message.toLowerCase();

  if (q.includes('lodge') || q.includes('submit') || q.includes('complaint') || q.includes('शिकायत') || q.includes('ఫిర్యాదు')) {
    return `To lodge a grievance on the portal:\n1. Log in to your Citizen account.\n2. Click on "Lodge Grievance" from the navigation menu.\n3. Select the appropriate issue category (e.g., Roads, Sanitation, Water Supply).\n4. Click "Detect Current Location" or type your address and Ward/Area.\n5. Upload a photo proof (optional but recommended).\n6. Click "Submit Grievance". You will immediately receive a unique Grievance Tracking ID (e.g., GRV-2026-0001).`;
  }

  if (q.includes('track') || q.includes('status') || q.includes('ట్రాక్') || q.includes('स्थिति')) {
    return `To track your grievance:\n1. Go to the "Track Grievance" page or use the Public Grievance Tracker on the Home page.\n2. Enter your unique Grievance ID (e.g., GRV-2026-0001).\n3. Click "Track Grievance" to view chronological milestone history, handling department, assigned officer, and SLA due date.`;
  }

  if (q.includes('register') || q.includes('sign up') || q.includes('account') || q.includes('खाता') || q.includes('నమోదు')) {
    return `To register as a citizen:\n1. Click "Register" in the top navigation header.\n2. Enter your email address and click "Verify Email".\n3. Check your email inbox and complete registration with your full name, mobile number, and password.\n4. Once verified, you can immediately log in to lodge and manage grievances.`;
  }

  if (q.includes('officer') || q.includes('assign') || q.includes('अधिकारी') || q.includes('అధికారి')) {
    if (role === 'OFFICER') {
      return `As an Officer, you can view your assigned cases under the "Assigned Grievances" tab. Inspect the site, update progress status to "In Progress" or "Resolved", add physical inspection remarks, and upload resolution proof photos.`;
    }
    if (role === 'ADMIN') {
      return `As an Administrator, you can assign grievances by opening any submitted case in the "Grievances" section and clicking "Assign Officer". You can also register and manage field officers in the "Officers" tab.`;
    }
    return `Field officers are municipal inspection officers designated to investigate civic complaints on the ground. You can view the list of officers and their contact numbers on the Home page under the "Officers List" section.`;
  }

  if (q.includes('sla') || q.includes('time') || q.includes('days') || q.includes('deadline')) {
    return `SLA (Service Level Agreement) turnaround defines the maximum number of working days allocated to redress a grievance:\n- Water Supply: 2 days\n- Sanitation & Garbage: 3 days\n- Street Lights: 4 days\n- Drainage: 5 days\n- Roads & Potholes: 7 days\nIf a complaint exceeds this duration, its SLA status automatically changes to "OVERDUE".`;
  }

  return `Welcome to the Smart Citizen Grievance Portal Assistant. You can ask me how to lodge a grievance, track complaints with your Grievance ID, understand SLA turnaround rules, or navigate officer and admin tools. How can I assist you today?`;
}

export default router;
