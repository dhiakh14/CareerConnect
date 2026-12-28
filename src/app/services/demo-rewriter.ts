import { Job, Language, User } from '../models/career.models';
import { Suggestion } from './ai.service';
import { CvDraft, achievements, splitLabel, startsWithVerb } from './cv-draft';
import { asWord, isIn } from './skill-words';

/** "Développement de" becomes "Développé". */
const FRENCH_NOUNS: Record<string, string> = {
  développement: 'développé', conception: 'conçu', création: 'créé', réalisation: 'réalisé', analyse: 'analysé',
  intégration: 'intégré', automatisation: 'automatisé', optimisation: 'optimisé', gestion: 'géré', rédaction: 'rédigé',
  déploiement: 'déployé', test: 'testé', tests: 'testé', configuration: 'configuré', installation: 'installé',
  maintenance: 'maintenu', modélisation: 'modélisé', amélioration: 'amélioré', préparation: 'préparé',
  présentation: 'présenté', étude: 'étudié', implémentation: 'implémenté', entraînement: 'entraîné',
  organisation: 'organisé', animation: 'animé', 'mise en place': 'mis en place', 'mise en œuvre': 'mis en œuvre'
};
const ENGLISH_WORDS: Record<string, string> = {
  development: 'developed', developing: 'developed', design: 'designed', designing: 'designed', creation: 'created',
  creating: 'created', building: 'built', implementation: 'implemented', implementing: 'implemented', analysis: 'analysed',
  analysing: 'analysed', analyzing: 'analyzed', integration: 'integrated', integrating: 'integrated', management: 'managed',
  managing: 'managed', deployment: 'deployed', deploying: 'deployed', testing: 'tested', writing: 'wrote',
  automation: 'automated', automating: 'automated', improvement: 'improved', improving: 'improved', leading: 'led',
  preparation: 'prepared', preparing: 'prepared', organization: 'organized', organizing: 'organized'
};
const RESULT_COUNT = 2;
const LINE_COUNT = 6;

/** Rewrites a CV with fixed rules. It only uses facts from the CV and from the profile. */
export function suggestChanges(draft: CvDraft, user: User, job?: Job): Suggestion[] {
  const suggestions: Suggestion[] = [];
  const lines = achievements(draft);

  const summary = writeSummary(user, draft.language);
  const old = draft.sections.find(({ kind }) => kind === 'profile')?.lines.map(({ text }) => text).join(' ') ?? '';
  if (summary && summary !== old) {
    suggestions.push({ id: 'summary', kind: 'summary', before: old, after: summary });
  }

  for (const line of lines) {
    const { label, content } = splitLabel(line);
    const better = startsWithVerb(line, draft.language) ? undefined : withActionVerb(content, draft.language);
    if (better && suggestions.length < LINE_COUNT) {
      suggestions.push({ id: `line-${line.id}`, kind: 'line', lineId: line.id, before: line.text, after: label + better });
    }
  }

  // Skills of the profile requested by the offer and absent from the CV
  const text = draft.sections.flatMap(section => section.lines.map(line => line.text)).join('\n');
  const skills = user.skills.map(({ name }) => name).filter(name => !isIn(asWord(name), text));
  const useful = job ? skills.filter(name => job.tags.some(tag => tag.toLowerCase() === name.toLowerCase())) : skills;
  if (useful.length > 0) {
    suggestions.push({ id: 'skills', kind: 'skills', before: '', after: useful.join(', ') });
  }

  lines.filter(({ text: content }) => !/\d/.test(content)).slice(0, RESULT_COUNT).forEach(line =>
    suggestions.push({ id: `result-${line.id}`, kind: 'result', lineId: line.id, before: line.text, after: '' }));
  return suggestions;
}

/** Undefined when the profile does not say enough. */
function writeSummary(user: User, language: Language): string | undefined {
  if (!user.headline || user.skills.length === 0) {
    return undefined;
  }
  const french = language === 'fr';
  const order = { advanced: 0, intermediate: 1, beginner: 2 };
  const skills = [...user.skills]
    .sort((a, b) => order[a.level ?? 'intermediate'] - order[b.level ?? 'intermediate']).slice(0, 4).map(({ name }) => name);
  const list = new Intl.ListFormat(language, { type: 'conjunction' }).format(skills);
  const city = user.location?.split(',')[0].trim();
  const last = user.experience?.[0];
  const goal = {
    fr: { all: 'un stage ou un emploi', internship: 'un stage', fulltime: 'un emploi', remote: 'un poste à distance' },
    en: { all: 'an internship or a job', internship: 'an internship', fulltime: 'a job', remote: 'a remote position' }
  }[language][user.goal ?? 'all'];

  return [
    `${user.headline.replace(/[.\s]+$/, '')}${city ? `, ${city}` : ''}.`,
    french ? `Compétences principales : ${list}.` : `Main skills: ${list}.`,
    last?.title && (french ? `Dernière expérience : ${last.title}${last.company ? ` chez ${last.company}` : ''}.`
      : `Latest experience: ${last.title}${last.company ? ` at ${last.company}` : ''}.`),
    french ? `Je recherche ${goal}.` : `Looking for ${goal}.`
  ].filter(Boolean).join(' ');
}

/** Undefined when no rule is sure enough. */
function withActionVerb(text: string, language: Language): string | undefined {
  return language === 'fr' ? frenchVerb(text) : englishVerb(text);
}

function frenchVerb(text: string): string | undefined {
  const spoken = text.match(/^(j[’']ai|nous avons)\s+(\p{L}+(é|i|u|is|it)\s.+)$/iu);
  if (spoken) {
    return capital(spoken[2]);
  }
  const joined = text.match(/^participation\s+(à|au|aux)\s+(.+)$/i);
  if (joined) {
    return `Participé ${joined[1]} ${joined[2]}`;
  }
  const nouns = Object.keys(FRENCH_NOUNS).join('|');
  const match = text.match(new RegExp(`^(${nouns})(?:\\s+et\\s+(?:la\\s+|le\\s+|l[’'])?(${nouns}))?\\s+(d[’']|du\\s|des\\s|de\\s)(.+)$`, 'iu'));
  const object = match && frenchObject(match[3].trim().toLowerCase(), match[4]);
  if (!match || !object) {
    return undefined;
  }
  const verbs = [match[1], match[2]].filter(Boolean).map(noun => FRENCH_NOUNS[noun.toLowerCase()]);
  return capital(`${verbs.join(' et ')} ${object}`);
}

/** "d'une application" becomes "une application", and "de modules" becomes "des modules". */
function frenchObject(link: string, rest: string): string | undefined {
  if (link === 'du') {
    return `le ${rest}`;
  }
  if (link === 'des') {
    return `les ${rest}`;
  }
  if (/^(une?|la|l[’']|ce|cette|ces|mon|ma|mes|plusieurs|deux|trois|quatre|cinq|\d+)(\s|(?<=[’']))/i.test(rest)) {
    return rest;
  }
  // Without an article, only a plural is sure.
  return /^(\p{L}+[sx]|API)(?!\p{L})/u.test(rest) ? `des ${rest}` : undefined;
}

function englishVerb(text: string): string | undefined {
  const clean = text.replace(/^(i was |was )?(responsible for|in charge of|worked on|working on)\s+(the\s+)?/i, '').replace(/^i\s+(have\s+)?/i, '');
  const words = Object.keys(ENGLISH_WORDS).join('|');
  const match = clean.match(new RegExp(`^(${words})(?:\\s+and\\s+(${words}))?\\s+(?:of\\s+)?(.+)$`, 'i'));
  if (!match) {
    return undefined;
  }
  // "Design patterns" is a thing, but "design of a website" is an action.
  const isNoun = !/ing$/i.test(match[2] ?? match[1]);
  if (isNoun && !new RegExp(`^(${words})(\\s+and\\s+(${words}))?\\s+of\\s`, 'i').test(clean)) {
    return undefined;
  }
  return capital(`${[match[1], match[2]].filter(Boolean).map(word => ENGLISH_WORDS[word.toLowerCase()]).join(' and ')} ${match[3]}`);
}

function capital(text: string): string {
  return text.charAt(0).toUpperCase() + text.slice(1);
}
