/**
 * Input-Quality and Meaningful Grievance Validation
 *
 * Validates whether the grievance description contains meaningful, relevant civic complaint information.
 * Rejects:
 * - Empty or whitespace-only input
 * - Random characters or repeated letters (e.g. "ah sffffvvvvvvvvvv")
 * - Keyboard row mash (e.g. "asdfghjkl")
 * - Placeholder words or trivial greetings (e.g. "hello", "test", "demo")
 * - Nonsensical text with unpronounceable words or abnormal consonant clusters
 * - Text that does not describe an issue, problem, or civic grievance
 */

export interface ComplaintValidationResult {
  isValid: boolean;
  error?: string;
  reason?: string;
}

const EXACT_NON_COMPLAINTS = new Set([
  'hello', 'hi', 'hey', 'test', 'testing', 'check', 'checking',
  'sample', 'trial', 'demo', 'asdf', 'qwerty', 'asdfghjkl',
  'hello world', 'good morning', 'good evening', 'good afternoon',
  'please help', 'help me', 'nothing', 'none', 'n/a', 'na', 'ok',
  'okay', 'random', 'testing 123', 'test complaint', 'sample test',
  'random text', 'lorem ipsum', 'something'
]);

const KEYBOARD_ROWS = [
  'qwertyuiop', 'poiuytrewq',
  'asdfghjkl', 'lkjhgfdsa',
  'zxcvbnm', 'mnbvcxz',
  '1234567890', '0987654321',
  'qazwsxedc', 'wsxedcrfv', 'edcrfvtgb',
  'asdfgh', 'dfghjk', 'ghjkl', 'fghjkl'
];

const CIVIC_PROBLEM_KEYWORDS = [
  // Sanitation, Waste & Cleanliness
  'garbage', 'waste', 'trash', 'debris', 'litter', 'rubbish', 'dustbin', 'dump', 'dumping', 'filth', 'bin', 'solid waste', 'cleaning', 'sweeper',
  // Lighting & Power
  'light', 'streetlight', 'street light', 'lamp', 'pole', 'dark', 'darkness', 'wire', 'cable', 'transformer', 'spark', 'sparking', 'shock', 'electricity', 'power', 'blackout', 'outage', 'voltage', 'current',
  // Water, Drainage & Sewage
  'water', 'pipe', 'pipeline', 'leak', 'leaking', 'leakage', 'burst', 'tap', 'supply', 'drinking', 'muddy', 'contaminat', 'contamination', 'sewage', 'drain', 'drainage', 'gutter', 'manhole', 'sewer', 'choke', 'choked', 'clog', 'clogged', 'overflow', 'overflowing', 'stagnant',
  // Roads, Pavements & Traffic
  'road', 'pothole', 'potholes', 'street', 'footpath', 'pavement', 'asphalt', 'tar', 'bitumen', 'curb', 'traffic', 'signal', 'speedbreaker', 'bridge', 'divider', 'crossing', 'lane', 'manhole cover',
  // Public Infrastructure & Education
  'school', 'classroom', 'toilet', 'washroom', 'teacher', 'desk', 'bench', 'student', 'midday', 'meal', 'library', 'books', 'book', 'hospital', 'clinic', 'doctor', 'medicine', 'dispensary', 'park', 'garden', 'tree', 'branch', 'fallen', 'bus', 'transport', 'tax', 'bill', 'property', 'encroach', 'encroachment', 'illegal',
  // Health, Animals & Environmental Hazards
  'mosquito', 'mosquitoes', 'stray', 'dog', 'dogs', 'animal', 'smell', 'odor', 'odour', 'stench', 'foul', 'smoke', 'fire', 'pollution', 'noise',
  // Grievance, Distress, Defect & Maintenance Actions
  'problem', 'issue', 'complaint', 'grievance', 'trouble', 'damage', 'damaged', 'damaging', 'broken', 'repair', 'repaired', 'repairs', 'fix', 'fixing', 'clean', 'cleaned', 'urgent', 'urgently', 'danger', 'dangerous', 'hazardous', 'risk', 'accident', 'not working', 'not collected', 'no water', 'no power', 'no supply', 'delay', 'ruined', 'storm', 'flood', 'suffering', 'neglect', 'poor', 'bad', 'terrible', 'worst', 'failed', 'failing', 'stopped', 'irregular', 'defect', 'defective', 'inconvenience', 'distress', 'restoration', 'attention', 'disrepair'
];

export function validateComplaintDescription(text: string): ComplaintValidationResult {
  if (!text || typeof text !== 'string') {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'empty_input' };
  }

  const trimmed = text.trim();
  if (trimmed.length < 5) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'too_short' };
  }

  const lower = trimmed.toLowerCase();

  // 1. Trivial non-complaint words, greetings or placeholder phrases
  if (EXACT_NON_COMPLAINTS.has(lower)) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'placeholder_phrase' };
  }

  // 2. Character Repetition (4+ identical characters in a row: e.g. "vvvvvvvvvv", "sffff")
  if (/(.)\1{3,}/i.test(trimmed)) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'character_repetition' };
  }

  // 3. Repeated 2-4 character patterns (e.g. "abcabcabc", "testtesttest", "asdasdasd", "hahahaha")
  const compactText = trimmed.replace(/\s+/g, '');
  if (/(.{2,4})\1{2,}/i.test(compactText)) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'pattern_repetition' };
  }

  // 4. Keyboard mash / sequential layout keys (>= 5 consecutive keys)
  const compactLetters = lower.replace(/[^a-z0-9]/g, '');
  for (const row of KEYBOARD_ROWS) {
    if (compactLetters.includes(row)) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'keyboard_mash' };
    }
  }

  // 5. Letter & Word Structure checks
  const rawWords = lower.replace(/[^a-z\s]/g, ' ').split(/\s+/).filter(w => w.length > 0);
  if (rawWords.length === 0) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'no_words' };
  }

  // Single word checks: a single short word cannot constitute a meaningful complaint
  if (rawWords.length === 1 && rawWords[0].length < 15) {
    const singleAllowed = ['waterleak', 'streetlight', 'potholes', 'blackout', 'waterlogging'];
    if (!singleAllowed.includes(rawWords[0])) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'single_trivial_word' };
    }
  }

  // Check for unpronounceable words or excessive consonant clusters
  for (const w of rawWords) {
    // English words >= 5 letters without vowels
    if (w.length >= 5 && !/[aeiouy]/.test(w)) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'unpronounceable_word' };
    }
    // 5+ consecutive consonants in a word (e.g. sffffv)
    if (/[bcdfghjklmnpqrstvwxz]{5,}/i.test(w)) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'consonant_cluster_gibberish' };
    }
  }

  // 6. Overall vowel-to-letter ratio across the text
  const letters = (lower.match(/[a-z]/g) || []).length;
  const vowels = (lower.match(/[aeiouy]/g) || []).length;
  if (letters >= 8 && vowels / letters < 0.18) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'abnormal_vowel_ratio' };
  }

  // 7. Check if repeated identical words make up >= 60% of words (e.g. "test test test test")
  const wordCounts = new Map<string, number>();
  for (const w of rawWords) {
    wordCounts.set(w, (wordCounts.get(w) || 0) + 1);
  }
  for (const count of wordCounts.values()) {
    if (rawWords.length >= 3 && count / rawWords.length >= 0.6) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'word_repetition' };
    }
  }

  // 8. Unique characters ratio for texts >= 12 letters
  const uniqueLetters = new Set(lower.replace(/[^a-z]/g, '')).size;
  if (letters >= 12 && uniqueLetters <= 3) {
    return { isValid: false, error: 'Your complaint is invalid', reason: 'low_unique_chars' };
  }

  // 9. Semantic / Civic Problem Relevance Check
  // Text must describe an issue, problem, or grievance
  const hasCivicRelevance = CIVIC_PROBLEM_KEYWORDS.some(kw => lower.includes(kw));
  if (!hasCivicRelevance) {
    // If no explicit civic keyword, check for a negation + action/problem pattern
    const hasNegation = /\b(not|no|never|none|unable|stop|stopped|without|cannot|can't)\b/i.test(lower);
    const hasActionOrState = /\b(work|working|service|collected|cleaned|supply|running|open|closed|clear|repaired|action|help|maintenance)\b/i.test(lower);
    if (!hasNegation || !hasActionOrState) {
      return { isValid: false, error: 'Your complaint is invalid', reason: 'not_a_complaint' };
    }
  }

  return { isValid: true };
}
