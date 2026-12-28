import { Injectable } from '@angular/core';

import { MOCK_TRAININGS } from '../mocks/trainings.mock';
import { Cv, Job, JobDetails, Language, Training, User } from '../models/career.models';
import { findEmail, findPhone } from './cv-content';
import { CvDraft, achievements, hasResult, isLink, startsWithVerb } from './cv-draft';
import { spokenLanguages } from './cv-parser';
import { KnownWord, asWord, findWords, isIn, same } from './skill-words';

export interface Check {
  key: 'readable' | 'contact' | 'links' | 'verbs' | 'results' | 'languages' | 'page' | 'summary';
  ok: boolean;
  values?: Record<string, string | number>;
}

export interface Analysis {
  /** From 0 to 100. */
  score: number;
  /** Requested, and written in the CV. */
  found: string[];
  /** Requested and in the profile, but not written in the CV. */
  profileOnly: string[];
  missing: string[];
  /** Useful words of the offer that the CV does not use. They do not change the score. */
  keywords: string[];
  trainings: Training[];
}

/**
 * Compares a CV with an offer. The results come from the real texts, with simple rules and not with an AI:
 * a skill of the CV counts 1, and a skill that is only in the profile counts 0.5.
 */
@Injectable({ providedIn: 'root' })
export class AnalysisService {

  /** The words requested by an offer of the application. */
  wordsOfJob(job: Job, details: JobDetails | undefined): KnownWord[] {
    const text = details ? [details.description, ...details.responsibilities, ...details.qualifications].join('\n') : '';
    const tags = job.tags.map(asWord);
    return [...tags, ...findWords(text).filter(word => !tags.some(tag => tag.name.en === word.name.en))];
  }

  /** The words requested by a pasted offer. The skills of the candidate are looked for too. */
  wordsOfText(text: string, user: User): KnownWord[] {
    return findWords(text, user.skills.map(({ name }) => name));
  }

  /** Undefined when the offer has no skill to compare. */
  compare(words: KnownWord[], cvText: string, user: User, language: Language): Analysis | undefined {
    const counted = words.filter(({ kind }) => kind === 'tool' || kind === 'language');
    if (counted.length === 0) {
      return undefined;
    }
    const inProfile = ({ words: spellings }: KnownWord) =>
      [...user.skills, ...(user.languages ?? [])].some(({ name }) => spellings.some(item => same(item, name)));
    const found = counted.filter(word => isIn(word, cvText));
    const profileOnly = counted.filter(word => !found.includes(word) && inProfile(word));
    const missing = counted.filter(word => !found.includes(word) && !profileOnly.includes(word));
    const names = (list: KnownWord[]) => list.map(({ name }) => name[language]);

    return {
      score: Math.round(((found.length + profileOnly.length * 0.5) / counted.length) * 100),
      found: names(found),
      profileOnly: names(profileOnly),
      missing: names(missing),
      keywords: names(words.filter(word => !counted.includes(word) && !isIn(word, cvText))),
      trainings: MOCK_TRAININGS.filter(({ skill }) => missing.some(({ name }) => same(name.en, skill)))
    };
  }

  /** What is good in the CV, and what can be better, whatever the offer is. */
  check(cv: Cv, draft: CvDraft | undefined): Check[] {
    if (!draft) {
      return [{ key: 'readable', ok: false }];
    }
    const lines = achievements(draft);
    const withVerb = lines.filter(line => startsWithVerb(line, draft.language)).length;
    return [
      { key: 'contact', ok: !!findEmail(cv) && !!findPhone(cv) },
      { key: 'summary', ok: draft.sections.some(({ kind }) => kind === 'profile') },
      { key: 'verbs', ok: lines.length > 0 && withVerb === lines.length, values: { count: withVerb, total: lines.length } },
      { key: 'results', ok: hasResult(draft) },
      { key: 'links', ok: cv.hasLink || draft.contacts.some(isLink) },
      { key: 'languages', ok: spokenLanguages(draft).some(({ level }) => level) },
      { key: 'page', ok: cv.pages === 1, values: { count: cv.pages } }
    ];
  }

  /** The texts of the profile, for a candidate who has no CV yet. */
  profileText(user: User): string {
    return [
      user.headline, user.summary, ...user.skills.map(({ name }) => name),
      ...(user.languages ?? []).map(({ name }) => name),
      ...(user.experience ?? []).flatMap(({ title, description }) => [title, description]),
      ...(user.education ?? []).map(({ degree }) => degree)
    ].filter(Boolean).join('\n');
  }
}
