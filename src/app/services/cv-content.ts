import { Cv, Language } from '../models/career.models';

/** Below this number of characters, the CV is most likely a picture. */
const MIN_TEXT_LENGTH = 100;

const EMAIL = /[\w.+-]+@[\w-]+(\.[\w-]+)+/;
/** International numbers, then Tunisian ones with 8 digits, then French ones. */
const PHONE = /(?<!\d)((\+|00)\d{1,3}[\s.()-]*(\d[\s.()-]*){7,10}\d|[2-9]\d[\s.-]?\d{3}[\s.-]?\d{3}|0\d([\s.-]?\d{2}){4})(?!\d)/;

const LANGUAGES: { words: RegExp; names: Record<Language, string> }[] = [
  { words: /\b(arabe|arabic)\b/, names: { fr: 'arabe', en: 'Arabic' } },
  { words: /\b(francais|french)\b/, names: { fr: 'français', en: 'French' } },
  { words: /\b(anglais|english)\b/, names: { fr: 'anglais', en: 'English' } },
  { words: /\b(allemand|german)\b/, names: { fr: 'allemand', en: 'German' } },
  { words: /\b(italien|italian)\b/, names: { fr: 'italien', en: 'Italian' } },
  { words: /\b(espagnol|spanish)\b/, names: { fr: 'espagnol', en: 'Spanish' } }
];

// Simple searches in the text of a CV. This is not an AI.

export function hasReadableText(cv: Cv): boolean {
  return cv.text.length >= MIN_TEXT_LENGTH;
}

export function findEmail(cv: Cv): string | undefined {
  return cv.text.match(EMAIL)?.[0];
}

export function findPhone(cv: Cv): string | undefined {
  return cv.text.match(PHONE)?.[0].trim();
}

export function findLanguages(cv: Cv, language: Language): string[] {
  const text = cv.text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return LANGUAGES.filter(({ words }) => words.test(text)).map(({ names }) => names[language]);
}

/** True when the skill is written in the CV as a whole word: "Java" is not found in "JavaScript". */
export function mentions(cv: Pick<Cv, 'text'>, skill: string): boolean {
  const word = skill.replace(/[.*+?^${}()|[\]\\]/g, '\\$&').replace(/\s+/g, '\\s+');
  // Very short names must have the same upper case letters: "AI" is not the French word "ai".
  return new RegExp(`(?<![\\p{L}\\d])${word}(?![\\p{L}\\d+#])`, skill.length > 3 ? 'iu' : 'u').test(cv.text);
}
