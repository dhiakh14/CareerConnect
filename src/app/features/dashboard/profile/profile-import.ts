import { Education, Experience, LanguageLevel, SpokenLanguageLevel, User } from '../../../models/career.models';
import { CvDraft, DraftSection } from '../../../services/cv-draft';
import { profileLinks, spokenLanguages } from '../../../services/cv-parser';

type Imported = Pick<User, 'headline' | 'summary' | 'links' | 'languages' | 'education' | 'experience'>;

/** The first letters of the months, in French and in English, without accents. */
const MONTHS = [/^jan/, /^(fev|feb)/, /^mar/, /^(avr|apr)/, /^(mai|may)/, /^(juin|jun)/, /^(juil|jul)/, /^(aou|aug)/, /^sep/, /^oct/, /^nov/, /^dec/];
const NOW = /present|aujourd|en cours|current|now/i;

/** What a CV can fill in the profile. The candidate checks everything before saving. */
export function readProfile(draft: CvDraft): Imported {
  const summary = draft.sections.find(({ kind }) => kind === 'profile')?.lines.map(({ text }) => text).join(' ');
  return {
    headline: draft.title.slice(0, 80),
    summary: (summary ?? '').slice(0, 600),
    links: profileLinks(draft),
    languages: spokenLanguages(draft).flatMap(({ name, level }): SpokenLanguageLevel[] => {
      const known = toLevel(level);
      return known ? [{ name, level: known }] : [];
    }),
    education: entries(draft, 'education').map(({ title, place, date }): Education => {
      const years = (date.match(/(19|20)\d\d/g) ?? []).map(Number);
      // A single year is the year of the diploma.
      const ongoing = NOW.test(plain(date));
      return {
        degree: title, school: place,
        startYear: years.length > 1 || ongoing ? years[0] ?? null : null,
        endYear: ongoing ? null : years[years.length - 1] ?? null
      };
    }),
    experience: entries(draft, 'experience').map(({ title, place, date, details }): Experience => {
      const months = toMonths(date);
      return {
        title, company: place,
        start: months[0] ?? '',
        end: NOW.test(plain(date)) ? '' : months[1] ?? '',
        description: details.join('\n').slice(0, 1000)
      };
    })
  };
}

interface Entry {
  title: string;
  place: string;
  date: string;
  details: string[];
}

/** Each title of a section, with the lines under it. */
function entries(draft: CvDraft, kind: DraftSection['kind']): Entry[] {
  const list: Entry[] = [];
  for (const line of draft.sections.filter(section => section.kind === kind).flatMap(({ lines }) => lines)) {
    if (line.kind === 'entry') {
      const [title, ...place] = line.text.split(/\s+[–—|·-]\s+/);
      list.push({ title: title.trim(), place: place.join(' – ').trim(), date: line.date ?? '', details: [] });
      continue;
    }
    const last = list[list.length - 1];
    if (last && !last.place && last.details.length === 0 && line.kind === 'text' && line.text.length < 90) {
      last.place = line.text;
      last.date ||= line.date ?? '';
    } else {
      last?.details.push(line.text);
    }
  }
  return list.slice(0, 8);
}

/** "juillet 2025 - 08/2025" becomes ["2025-07", "2025-08"]. A year alone does not give a month. */
function toMonths(date: string): string[] {
  const found = plain(date).matchAll(/(\d{1,2})[/.](\d{4})|([a-z]{3,})\.?\s+(\d{4})/g);
  return [...found].flatMap(([, number, year, name, nameYear]) => {
    const month = number ? Number(number) : MONTHS.findIndex(start => start.test(name)) + 1;
    return month >= 1 && month <= 12 ? [`${year ?? nameYear}-${String(month).padStart(2, '0')}`] : [];
  });
}

function toLevel(level: string): LanguageLevel | undefined {
  const text = plain(level);
  const code = text.match(/\b([abc][12])\b/)?.[1].toUpperCase();
  return code ? code as LanguageLevel :
    /matern|native|mother/.test(text) ? 'native' :
    /courant|fluent|bilingue|bilingual/.test(text) ? 'C1' :
    /intermed/.test(text) ? 'B1' :
    /debut|notion|begin|basic/.test(text) ? 'A2' : undefined;
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
