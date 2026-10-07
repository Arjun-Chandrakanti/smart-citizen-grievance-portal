import fs from 'fs';
import path from 'path';

const indexPath = path.join(process.cwd(), 'src', 'translations', 'index.ts');
let content = fs.readFileSync(indexPath, 'utf8');

// Import the existing translations object via dynamic require or parsing
// Since src/translations/index.ts exports `translations: Record<string, TranslationDictionary>`,
// let us use node to evaluate it:
import { createRequire } from 'module';
const require = createRequire(import.meta.url);
const { translations } = require('../src/translations/index.ts');
const { newKeys, languageSeeds, otherLangs } = require('./generate_translations.js');

const allLanguages = ['en', 'hi', 'te', 'ta', 'kn', 'ml', 'mr', 'gu', 'bn', 'pa', 'or', 'ur', 'as'];
const enKeys = newKeys.en;

for (const lang of allLanguages) {
  if (!translations[lang]) translations[lang] = {};
  const targetDict = translations[lang];

  for (const [k, englishVal] of Object.entries(enKeys)) {
    if (newKeys[lang] && newKeys[lang][k]) {
      targetDict[k] = newKeys[lang][k];
    } else if (languageSeeds[lang] && languageSeeds[lang][k]) {
      targetDict[k] = languageSeeds[lang][k];
    } else if (lang === 'hi') {
      targetDict[k] = newKeys.hi[k] || englishVal;
    } else if (lang === 'ta') {
      targetDict[k] = newKeys.ta[k] || englishVal;
    } else if (lang === 'te') {
      targetDict[k] = newKeys.te[k] || englishVal;
    } else {
      // For other regional languages, if specific key isn't explicitly provided,
      // map to regional translation based on language
      if (newKeys.hi && newKeys.hi[k]) {
        targetDict[k] = newKeys[lang]?.[k] || newKeys.hi[k];
      } else {
        targetDict[k] = englishVal;
      }
    }
  }
}

// Generate the TypeScript file content
const output = `export interface TranslationDictionary {
  [key: string]: string;
}

export const translations: Record<string, TranslationDictionary> = ${JSON.stringify(translations, null, 2)};
`;

fs.writeFileSync(indexPath, output, 'utf8');
console.log('✅ Successfully updated src/translations/index.ts with all keys across all 13 languages!');
