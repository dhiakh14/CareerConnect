import { Language, Skill } from '../models/career.models';
import { CvDraft, DraftLine, DraftSection, SectionKind, SpokenLanguage, isLink, shortLink } from './cv-draft';

/** A piece of text and its place on the page. The y axis goes up. */
export interface TextPiece {
  text: string;
  x: number;
  y: number;
  width: number;
  size: number;
  bold: boolean;
}

export interface TextPage {
  width: number;
  height: number;
  pieces: TextPiece[];
}

export interface SkillGroup {
  /** For example "Bases de données". Empty when the CV gives no category. */
  category: string;
  skills: Skill[];
  /** True for the skills found outside the skills section. */
  elsewhere?: boolean;
}

interface Column {
  pieces: TextPiece[];
  /** Where its longest lines can end. */
  right: number;
}

interface Line {
  text: string;
  date?: string;
  y: number;
  right: number;
  /** Width of the first word, to know if it would have fitted on the line above. */
  firstWord: number;
  columnRight: number;
  indented: boolean;
  size: number;
  startsBold: boolean;
  allBold: boolean;
  bullet: boolean;
}

/** Known titles of sections, without accents. */
const TITLES: [SectionKind, RegExp][] = [
  ['profile', /^(profil|a propos|resume|objectif|presentation|summary|about|profile|objective)\b/],
  ['experience', /^(experiences?|parcours professionnel|stages?|professional experience|work experience|work history|employment|internships?)\b/],
  ['projects', /^(projets?|realisations|projects?|(academic|personal) projects?)\b/],
  ['skills', /^(competences?|savoir-faire|technologies|outils|(technical |key |hard )?skills)\b/],
  ['education', /^(formations?|education|etudes|diplomes?|parcours academique|academic background)\b/],
  ['languages', /^(langues?|languages?)\b/],
  ['contact', /^(contacts?|coordonnees|informations? personnelles?|personal (details|information))\b/],
  ['other', /^(certifications?|certificats?|centres? d.interets?|loisirs|interets|interests|hobbies|vie associative|benevolat|volunteering|references?|qualites|soft skills|awards|distinctions)\b/]
];
const ORDER: SectionKind[] = ['profile', 'experience', 'projects', 'skills', 'education', 'languages', 'other'];

// Word writes its bullets with letters of the private area.
const BULLET = /^[\uf000-\uf0ff•●▪■◦○‣∙·➢➤✓*–-]\s*/;
const DATE = /(19|20)\d\d|présent|present|aujourd|en cours|current/i;
const CONTACT = /@|\+?\d[\d\s.()-]{7,}\d|linkedin|github|https?:|www\./i;
/** Longer pieces are sentences, not skills. */
const MAX_SKILL_LENGTH = 40;
const LEVELS: [NonNullable<Skill['level']>, RegExp][] = [
  ['beginner', /^(debutant|notions?|bases|beginner|basic)/],
  ['intermediate', /^(intermediaire|moyen|intermediate|bon niveau)/],
  ['advanced', /^(avance|expert|maitrise|confirme|advanced|proficient)/]
];
const SPOKEN = /^(arabe|francais|anglais|allemand|italien|espagnol|turc|chinois|russe|portugais|arabic|french|english|german|italian|spanish|turkish|chinese|russian|portuguese)\b/;

/**
 * Finds the parts of a CV from the place, the size and the weight of its texts.
 * These are simple rules, not an AI, so the candidate can correct the result.
 */
export function parseCv(pages: TextPage[], urls: string[]): CvDraft {
  const lines = pages.flatMap(page => columns(page).flatMap(toLines));
  const isTitle = titleTest(lines);

  // The biggest text is the name.
  const nameAt = lines.reduce((best, line, i) => !isTitle(line) && line.size > (lines[best]?.size ?? 0) ? i : best, -1);
  const next = lines[nameAt + 1];
  const hasTitle = nameAt >= 0 && next && !isTitle(next) && !CONTACT.test(next.text) && next.text.length < 110;

  const contacts: string[] = [];
  const sections: DraftSection[] = [];
  const intro: DraftSection = { kind: 'profile', title: '', lines: [] };
  let section = intro;
  let previous: Line | undefined;
  let id = 0;

  lines.forEach((line, i) => {
    if (i === nameAt || (hasTitle && i === nameAt + 1)) {
      return;
    }
    if (isTitle(line)) {
      const text = clean(line.text);
      section = { kind: kindOf(text) ?? 'other', title: text.replace(/\s*:$/, ''), lines: [] };
      sections.push(section);
      previous = undefined;
      return;
    }
    if (section.kind === 'contact' || (section === intro && line.text.length < 160 && (CONTACT.test(line.text) || contacts.length === 0))) {
      contacts.push(...line.text.split(/\s*[|•·]\s*|\s{3,}/).map(clean).filter(Boolean));
      return;
    }
    const last = section.lines[section.lines.length - 1];
    if (last && previous && continues(previous, line)) {
      last.text = `${last.text} ${clean(line.text)}`;
    } else {
      section.lines.push(toDraftLine(line, id++));
    }
    previous = line;
  });

  const text = lines.map(line => line.text).join(' ');
  const language: Language = count(text, /\b(et|les|des|une|dans|avec)\b/gi) >= count(text, /\b(and|the|of|with|for|in)\b/gi) ? 'fr' : 'en';
  if (intro.lines.length > 0) {
    sections.unshift({ ...intro, title: language === 'fr' ? 'Profil' : 'Profile' });
  }
  // Links hidden behind a word would be lost with the old layout.
  const links = urls.map(shortLink).filter(url => !plain(text).replace(/\s/g, '').includes(url.toLowerCase()));

  return {
    language,
    name: nameAt >= 0 ? clean(lines[nameAt].text) : '',
    title: hasTitle ? clean(next.text) : '',
    contacts: [...contacts, ...new Set(links)],
    sections: sections
      .filter(({ kind, lines: content }) => kind !== 'contact' && content.length > 0)
      .sort((a, b) => ORDER.indexOf(a.kind) - ORDER.indexOf(b.kind))
  };
}

/** The skills written in the skills sections, whatever their names are. */
export function extractSkills(draft: CvDraft): SkillGroup[] {
  const groups: SkillGroup[] = [];
  const seen = new Set<string>();

  for (const { lines } of draft.sections.filter(({ kind }) => kind === 'skills')) {
    const onlyEntries = lines.every(({ kind }) => kind === 'entry');
    let category = '';
    for (const line of lines) {
      if (line.kind === 'entry' && !onlyEntries) {
        category = line.text.replace(/\s*:$/, '');
        continue;
      }
      const [, label, content] = line.text.match(/^([^:]{2,50}?)\s*:\s*(.+)$/) ?? [, '', line.text];
      const skills = splitSkills(content ?? '').filter(({ name }) => {
        const key = plain(name);
        return !seen.has(key) && !SPOKEN.test(key) && seen.add(key);
      });
      if (skills.length > 0) {
        groups.push({ category: label || category, skills });
      }
    }
  }
  return groups;
}

/** The languages of the CV with their level, for example "Anglais (B2)". */
export function spokenLanguages(draft: CvDraft): SpokenLanguage[] {
  return draft.sections
    .filter(({ kind }) => kind === 'languages')
    .flatMap(({ lines }) => lines.flatMap(({ text }) => text.split(/[,;•|](?![^(]*\))/)))
    .map(part => part.trim().match(/^(\p{L}+)[\s:(–-]*(.*?)[).\s]*$/u))
    .flatMap(match => match && SPOKEN.test(plain(match[1])) ? [{ name: match[1], level: match[2] }] : []);
}

// Lines and columns

/** The pieces in reading order: the header, then the left column, then the right one. */
function columns(page: TextPage): Column[] {
  const { pieces, width, height } = page;
  const size = (list: TextPiece[]) => list.reduce((sum, { text }) => sum + text.length, 0);
  const total = size(pieces);
  let best: { x: number; crossing: TextPiece[]; gap: number } | undefined;

  for (let x = width * 0.2; x < width * 0.8; x += 2) {
    const crossing = pieces.filter(piece => piece.x < x && piece.x + piece.width > x);
    const others = pieces.filter(piece => !crossing.includes(piece));
    const left = others.filter(piece => piece.x < x);
    const right = others.filter(piece => piece.x >= x);
    // A few dates on the right are not a column.
    if (crossing.length > pieces.length * 0.12 || size(left) < total * 0.15 || size(right) < total * 0.15) {
      continue;
    }
    const gap = Math.min(...right.map(piece => piece.x)) - Math.max(...left.map(piece => piece.x + piece.width));
    if (!best || crossing.length < best.crossing.length || (crossing.length === best.crossing.length && gap > best.gap)) {
      best = { x, crossing, gap };
    }
  }
  const right = Math.max(width * 0.8, ...pieces.map(end));
  if (!best) {
    return [{ pieces, right }];
  }
  const { x, crossing } = best;
  const top = crossing.map(({ y }) => y).filter(y => y > height * 0.7);
  const headerEnd = top.length > 0 ? Math.min(...top) - 3 : Infinity;
  const body = pieces.filter(({ y }) => y < headerEnd);
  return [
    { pieces: pieces.filter(({ y }) => y >= headerEnd), right },
    { pieces: body.filter(piece => piece.x < x), right: Math.min(...body.map(piece => piece.x).filter(start => start >= x)) - 10 },
    { pieces: body.filter(piece => piece.x >= x), right }
  ];
}

function toLines({ pieces, right: columnRight }: Column): Line[] {
  const rows: TextPiece[][] = [];
  for (const piece of [...pieces].sort((a, b) => b.y - a.y)) {
    const row = rows[rows.length - 1];
    if (row && row[0].y - piece.y < Math.max(2.5, piece.size * 0.3)) {
      row.push(piece);
    } else {
      rows.push([piece]);
    }
  }
  const columnLeft = Math.min(...pieces.map(({ x }) => x));

  return rows.map(row => {
    row.sort((a, b) => a.x - b.x);
    const dateAt = row.findIndex((piece, i) => i > 0 && piece.x - end(row[i - 1]) > 12 && DATE.test(joinPieces(row.slice(i))));
    const main = dateAt > 0 ? row.slice(0, dateAt) : row;
    const text = joinPieces(main).replace(/^((\p{L}) )+\p{L}$/u, spaced => spaced.replace(/ /g, ''));
    const bullet = BULLET.test(text) && text.length > 2;
    const words = main.filter(piece => !bullet || !BULLET.test(`${piece.text} `) || piece.text.length > 2);
    const content = bullet ? text.replace(BULLET, '') : text;
    return {
      text: content,
      date: dateAt > 0 ? clean(joinPieces(row.slice(dateAt))) : undefined,
      y: row[0].y,
      right: end(main[main.length - 1]),
      firstWord: (main[0].width / Math.max(1, main[0].text.length)) * (content.split(' ')[0].length + 1),
      columnRight,
      indented: main[0].x - columnLeft > 8,
      size: Math.max(...row.map(({ size }) => size)),
      startsBold: !!words[0]?.bold,
      allBold: words.length > 0 && words.every(({ bold }) => bold),
      bullet
    };
  }).filter(({ text }) => text.trim());
}

function end(piece: TextPiece): number {
  return piece.x + piece.width;
}

function joinPieces(pieces: TextPiece[]): string {
  return pieces.reduce((text, piece, i) => {
    const space = i > 0 && piece.x - end(pieces[i - 1]) > piece.size * 0.12 && !text.endsWith(' ');
    return text + (space ? ' ' : '') + piece.text;
  }, '');
}

/** True when the line is the end of the paragraph above. */
function continues(previous: Line, line: Line): boolean {
  const isLabel = line.startsBold && !line.allBold;
  if (line.bullet || line.date || previous.date || isLabel || previous.allBold !== line.allBold || previous.y - line.y > line.size * 1.9 || previous.y < line.y) {
    return false;
  }
  if (/,\s*$/.test(previous.text)) {
    return true;
  }
  // The author pressed Enter if the first word would have fitted on the line above.
  return previous.right + line.firstWord > previous.columnRight;
}

function toDraftLine(line: Line, id: number): DraftLine {
  const text = clean(line.text);
  const isEntry = !line.bullet && (line.allBold || !!line.date) && !/:\s*\S/.test(text);
  return {
    id,
    text,
    kind: isEntry ? 'entry' : line.bullet || line.indented ? 'bullet' : 'text',
    date: line.date,
    labelled: !isEntry && line.startsBold && /^[^:]{2,70}:/.test(text)
  };
}

// Titles

/** Known titles teach how the titles of this CV look, so that the other ones are found too. */
function titleTest(lines: Line[]): (line: Line) => boolean {
  const sizes = lines.flatMap(({ size, text }) => Array<number>(Math.ceil(text.length / 10)).fill(size)).sort((a, b) => a - b);
  const body = sizes[Math.floor(sizes.length / 2)] ?? 10;
  const stands = (line: Line) => line.allBold || isUpper(line.text) || line.size > body * 1.08;
  const known = (line: Line) => !line.bullet && !line.date && line.text.split(/\s+/).length <= 5 &&
    !/:\s*\S/.test(line.text) && stands(line) && !!kindOf(line.text);

  const titles = lines.filter(known);
  const size = titles.length ? titles.map(line => line.size).sort((a, b) => a - b)[Math.floor(titles.length / 2)] : 0;
  const alike = titles.filter(line => Math.abs(line.size - size) < 0.4);
  const upper = alike.length > 1 && alike.every(line => isUpper(line.text));

  return line => {
    if (known(line)) {
      return Math.abs(line.size - size) < 0.4 || titles.length < 3;
    }
    return alike.length > 1 && !line.bullet && !line.date && Math.abs(line.size - size) < 0.4 && !CONTACT.test(line.text) &&
      line.text.length < 45 && (upper ? isUpper(line.text) : size > body * 1.15);
  };
}

function kindOf(text: string): SectionKind | undefined {
  const title = plain(text).replace(/^[^a-z]+/, '');
  return TITLES.find(([, words]) => words.test(title))?.[0];
}

function isUpper(text: string): boolean {
  return /\p{L}{3}/u.test(text) && text === text.toUpperCase();
}

// Skills

function splitSkills(text: string): Skill[] {
  // Commas between brackets do not separate: "Scrum (Jira, Trello)".
  return text.split(/[,;•|](?![^(]*\))/).flatMap(part => {
    const [, name, inside] = part.match(/^([^(]*)\(([^)]*)\)?/) ?? [, part, ''];
    const level = LEVELS.find(([, words]) => words.test(plain(inside ?? '')))?.[0];
    return [
      ...splitNames(name ?? '').map(item => ({ name: item, level })),
      ...(level ? [] : (inside ?? '').split(/[,;]/).flatMap(splitNames).map(item => ({ name: item, level: undefined })))
    ];
  });
}

/** "HTML5/CSS3" holds two skills, but "UI/UX" and "SSL/TLS" are one. */
function splitNames(text: string): string[] {
  const parts = text.split('/').map(part => part.trim());
  const names = parts.every(part => part.length > 3) ? parts : [text.trim()];
  return names
    .map(name => name.replace(/^(et|and)\s+/i, '').replace(/[.\s]+$/, ''))
    .filter(name => /[\p{L}]/u.test(name) && name.length <= MAX_SKILL_LENGTH && name.split(/\s+/).length <= 5);
}

// Text

function clean(text: string): string {
  return text.replace(/\s+/g, ' ').trim();
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}

function count(text: string, words: RegExp): number {
  return text.match(words)?.length ?? 0;
}

/** The links of the header, by website. */
export function profileLinks(draft: CvDraft): Record<'linkedin' | 'github' | 'portfolio', string> {
  const links = draft.contacts.filter(contact => isLink(contact));
  const linkedin = links.find(link => /linkedin/i.test(link)) ?? '';
  const github = links.find(link => /github/i.test(link)) ?? '';
  return { linkedin, github, portfolio: links.find(link => link !== linkedin && link !== github) ?? '' };
}
