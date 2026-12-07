import type { PreprocessedDocument } from './types.ts';

// Civic-specific stopwords to remove (common grammar words without discriminatory value for classification)
const STOP_WORDS = new Set([
  'a', 'about', 'above', 'after', 'again', 'against', 'all', 'am', 'an', 'and', 'any', 'are', 'as',
  'at', 'be', 'because', 'been', 'before', 'being', 'below', 'between', 'both', 'but', 'by',
  'could', 'did', 'do', 'does', 'doing', 'down', 'during', 'each', 'few', 'for', 'from', 'further',
  'had', 'has', 'have', 'having', 'he', 'her', 'here', 'hers', 'herself', 'him', 'himself', 'his',
  'how', 'i', 'if', 'in', 'into', 'is', 'it', 'its', 'itself', 'just', 'me', 'more', 'most', 'my',
  'myself', 'nor', 'of', 'off', 'on', 'once', 'only', 'or', 'other', 'our', 'ours', 'ourselves',
  'out', 'over', 'own', 'same', 'she', 'should', 'so', 'some', 'such', 'than', 'that', 'the',
  'their', 'theirs', 'them', 'themselves', 'then', 'there', 'these', 'they', 'this', 'those',
  'through', 'to', 'too', 'under', 'until', 'up', 'very', 'was', 'we', 'were', 'what', 'when',
  'where', 'which', 'while', 'who', 'whom', 'why', 'with', 'would', 'you', 'your', 'yours',
  'yourself', 'yourselves', 'please', 'sir', 'madam', 'kindly', 'help', 'urgent', 'request',
  'dear', 'officer', 'department', 'complaint', 'grievance', 'matter',
  'area', 'areas', 'locality', 'localities', 'colony', 'colonies', 'vicinity', 'neighborhood', 'neighborhoods', 'neighbourhood', 'neighbourhoods', 'zone', 'zones', 'sector', 'sectors', 'ward', 'wards',
  'home', 'house', 'houses', 'daily', 'day', 'days', 'yesterday', 'today', 'morning', 'evening',
  'night', 'time', 'times', 'come', 'coming', 'go', 'going', 'get', 'getting', 'make', 'making',
  'people', 'resident', 'residents', 'citizen', 'citizens', 'also', 'want', 'like', 'know'
]);

// Basic rule-based stemmer / normalizer for common English morphological variations
function basicStem(word: string): string {
  if (word.length <= 3) return word;

  let stem = word;

  // Suffix reduction
  if (stem.endsWith('sses')) {
    stem = stem.slice(0, -2);
  } else if (stem.endsWith('ies')) {
    stem = stem.slice(0, -3) + 'y';
  } else if (stem.endsWith('ss')) {
    // Keep 'ss' (e.g. cross, grass)
  } else if (stem.endsWith('s') && !stem.endsWith('us') && !stem.endsWith('is')) {
    stem = stem.slice(0, -1);
  }

  if (stem.endsWith('ing') && stem.length > 5) {
    stem = stem.slice(0, -3);
    // Double consonant rollback (e.g. leaking -> leak, cutting -> cut)
    if (stem.length > 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      stem = stem.slice(0, -1);
    }
  } else if (stem.endsWith('ed') && stem.length > 4) {
    stem = stem.slice(0, -2);
    if (stem.length > 3 && stem[stem.length - 1] === stem[stem.length - 2]) {
      stem = stem.slice(0, -1);
    }
  }

  return stem;
}

export function preprocessText(text: string): PreprocessedDocument {
  if (!text || typeof text !== 'string') {
    return { tokens: [], ngrams: [], terms: [] };
  }

  // 1. Lowercase and clean non-alphanumeric (keep whitespace and hyphens for words like mid-day)
  const cleaned = text
    .toLowerCase()
    .replace(/https?:\/\/\S+/g, ' ') // Strip URLs
    .replace(/[^\w\s-]/g, ' ') // Replace punctuation with space
    .replace(/\s+/g, ' ') // Normalize spaces
    .trim();

  // 2. Tokenize into words
  const rawTokens = cleaned.split(/[\s-]+/).filter(t => t.length >= 2);

  // 3. Filter stopwords and apply basic stemming
  const tokens: string[] = [];
  for (const token of rawTokens) {
    if (!STOP_WORDS.has(token) && !/^\d+$/.test(token)) {
      const stemmed = basicStem(token);
      if (stemmed.length >= 2) {
        tokens.push(stemmed);
      }
    }
  }

  // 4. Generate bigrams for capturing civic phrases (e.g., 'street light', 'midday meal', 'pothole road')
  const ngrams: string[] = [];
  for (let i = 0; i < tokens.length - 1; i++) {
    ngrams.push(`${tokens[i]}_${tokens[i + 1]}`);
  }

  // 5. Combine unigrams + bigrams into terms
  const terms = [...tokens, ...ngrams];

  return { tokens, ngrams, terms };
}
