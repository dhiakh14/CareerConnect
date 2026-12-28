import { Language } from '../models/career.models';

export type SectionKind =
  'profile' | 'experience' | 'projects' | 'skills' | 'education' | 'languages' | 'contact' | 'other';

export interface DraftLine {
  id: number;
  text: string;
  /** An entry is the title of a job, a project or a diploma. */
  kind: 'entry' | 'bullet' | 'text';
  /** The date written on the right of an entry. */
  date?: string;
  /** True when the words before the colon are in bold, for example "Tools: Git, Jira". */
  labelled?: boolean;
}

export interface DraftSection {
  kind: SectionKind;
  title: string;
  lines: DraftLine[];
}

/** The content of a CV, without its layout. */
export interface CvDraft {
  language: Language;
  name: string;
  title: string;
  /** Address, phone, email and links. */
  contacts: string[];
  sections: DraftSection[];
}

export interface SpokenLanguage {
  name: string;
  level: string;
}

/** What the candidate typed for the points of the checklist. */
export interface Improvements {
  jobTitle: string;
  links: Record<'linkedin' | 'github' | 'portfolio', string>;
  languages: SpokenLanguage[];
  resultLineId: number | null;
  result: string;
}

export const ACTION_VERBS: Record<Language, string[]> = {
  fr: ['Développé', 'Conçu', 'Créé', 'Analysé', 'Automatisé', 'Amélioré', 'Déployé', 'Testé', 'Intégré', 'Piloté', 'Présenté', 'Rédigé'],
  en: ['Developed', 'Designed', 'Created', 'Analysed', 'Automated', 'Improved', 'Deployed', 'Tested', 'Integrated', 'Led', 'Presented', 'Wrote']
};

const LANGUAGE_TITLE = { fr: 'Langues', en: 'Languages' };
/** "2025" or "3D" is not a result, "30 %" and "12 users" are. */
const RESULT = /(?<![\p{L}\d.,/-])(?!(19|20)\d\d(?!\d))\d[\d.,]*(\s?%|\s\p{L}{3,})/u;
const TOOL_LIST = /^(technologies?|technos|stack|outils|environnement|tools|tech stack)[^:]{0,25}:/i;
const LINK = /^(https?:\/\/)?([\w-]+\.)+[a-z]{2,}(\/\S*)?$/i;

/** True for "github.com/name", with or without https. */
export function isLink(text: string): boolean {
  return LINK.test(text.trim());
}

/** The lines that tell what the candidate did. */
export function achievements(draft: CvDraft): DraftLine[] {
  return draft.sections
    .filter(({ kind }) => kind === 'experience' || kind === 'projects')
    .flatMap(({ lines }) => lines)
    // "Technologies: Angular, Docker" is a list, not something the candidate did.
    .filter(({ kind, text }) => kind !== 'entry' && text.length > 25 && !TOOL_LIST.test(text));
}

export function hasResult(draft: CvDraft): boolean {
  return achievements(draft).some(({ text }) => RESULT.test(text));
}

export function startsWithVerb(line: DraftLine, language: Language): boolean {
  const word = splitLabel(line).content.match(/^[\p{L}'’-]+/u)?.[0] ?? '';
  return ACTION_VERBS[language].some(verb => verb.toLowerCase() === word.toLowerCase()) ||
    (language === 'fr' ? /.{2}(é|ée|és|er|ir)$|^(réduit|écrit|construit|conduit|traduit|produit|mis|suivi|fourni|établi|appris|obtenu|tenu|fait|rejoint)$/i : /.{2}ed$|^(built|led|wrote|made|ran|taught|won)$/i).test(word);
}

/** Puts a verb at the start of the line, after its label if it has one. */
export function withVerb(line: DraftLine, verb: string): string {
  const { label, content } = splitLabel(line);
  // Keeps the capitals of names such as "API" or "JavaScript".
  const plainWord = /^\p{Lu}\p{Ll}+(?!\p{L})/u.test(content);
  return `${label}${verb} ${plainWord ? content.charAt(0).toLowerCase() + content.slice(1) : content}`;
}

export function splitLabel(line: DraftLine): { label: string; content: string } {
  const label = line.labelled ? line.text.match(/^[^:]{2,70}:\s*/)?.[0] ?? '' : '';
  return { label, content: line.text.slice(label.length) };
}

/** Applies the ticked points to a copy of the draft. Nothing is invented: an empty answer changes nothing. */
export function improve(draft: CvDraft, points: string[], answers: Improvements): CvDraft {
  const result = { ...draft, contacts: [...draft.contacts], sections: [...draft.sections] };

  if (points.includes('jobTitle') && answers.jobTitle.trim()) {
    result.title = answers.jobTitle.trim();
  }

  if (points.includes('results') && answers.result.trim() && answers.resultLineId !== null) {
    result.sections = result.sections.map(section => ({
      ...section,
      lines: section.lines.map(line => line.id === answers.resultLineId
        ? { ...line, text: `${line.text.replace(/[.\s]+$/, '')} – ${answers.result.trim()}` }
        : line)
    }));
  }

  if (points.includes('links')) {
    const links = Object.values(answers.links).map(link => link.trim()).filter(isLink).map(shortLink);
    // A link typed again replaces the old one of the same website.
    const sites = links.map(site);
    result.contacts = [
      ...result.contacts.filter(contact => !isLink(contact) || !sites.includes(site(contact))),
      ...links
    ];
  }

  if (points.includes('languages')) {
    const languages = answers.languages.filter(({ name, level }) => name.trim() && level.trim());
    if (languages.length > 0) {
      const old = result.sections.find(({ kind }) => kind === 'languages');
      const section: DraftSection = {
        kind: 'languages',
        title: old?.title ?? LANGUAGE_TITLE[draft.language],
        lines: [{ id: -1, kind: 'text', text: languages.map(({ name, level }) => `${name.trim()} (${level.trim()})`).join(', ') }]
      };
      result.sections = [...result.sections.filter(other => other !== old), section];
    }
  }
  return result;
}

/** "https://www.github.com/name/" becomes "github.com/name". */
export function shortLink(link: string): string {
  return link.trim().replace(/^https?:\/\/(www\.)?/i, '').replace(/\/$/, '');
}

function site(link: string): string {
  return shortLink(link).split('/')[0].toLowerCase();
}
