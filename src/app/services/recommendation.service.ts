import { Injectable } from '@angular/core';

import { MOCK_TRAININGS } from '../mocks/trainings.mock';
import { Experience, Job, JobMatch, Training, User, isInternship } from '../models/career.models';
import { JobService } from './job.service';
import { MatchService } from './match.service';

export interface Reason {
  key: 'skills' | 'contract' | 'level' | 'city' | 'mode';
  /** Points earned, and the most that can be earned. */
  points: number;
  max: number;
  /** End of the translation key that explains the points. */
  text: string;
  values?: Record<string, string | number>;
}

export interface Recommendation {
  match: JobMatch;
  /** From 0 to 100. */
  score: number;
  reasons: Reason[];
  /** What the profile does not say yet. These points are left out of the score. */
  unknown: Reason['key'][];
}

export interface TrainingAdvice {
  training: Training;
  /** Number of recommended offers that request the skill. */
  offers: number;
}

const MAX = { skills: 60, contract: 15, level: 10, city: 10, mode: 5 };
const EXPERIENCED_MONTHS = 24;

/** Sorts the offers for a profile and explains why. Simple rules, not an AI. */
@Injectable({ providedIn: 'root' })
export class RecommendationService {
  constructor(private jobService: JobService, private matchService: MatchService) {}

  /** The best offers come first. */
  recommend(jobs: Job[], user: User): Recommendation[] {
    return this.matchService.rate(jobs, user.skills)
      .map(match => this.explain(match, user))
      .sort((a, b) => b.score - a.score || b.match.score - a.match.score);
  }

  /** The skills that open the most recommended offers. */
  trainings(recommendations: Recommendation[]): TrainingAdvice[] {
    return MOCK_TRAININGS
      .map(training => ({
        training, offers: recommendations.filter(({ match }) => match.missing.includes(training.skill)).length
      }))
      .filter(({ offers }) => offers > 0)
      .sort((a, b) => b.offers - a.offers || a.training.hours - b.training.hours);
  }

  private explain(match: JobMatch, user: User): Recommendation {
    const { job } = match;
    const all: (Reason | Reason['key'])[] = [
      user.skills.length === 0 ? 'skills' : {
        key: 'skills', points: Math.round((match.score / 100) * MAX.skills), max: MAX.skills,
        text: match.missing.length === 0 ? 'skillsAll' : match.owned.length > 0 ? 'skillsSome' : 'skillsNone',
        values: { owned: match.owned.join(', '), missing: match.missing.join(', ') }
      },
      this.contract(job, user),
      this.level(job, user),
      this.city(job, user),
      this.mode(job, user)
    ];
    const reasons = all.filter((item): item is Reason => typeof item !== 'string');
    const max = reasons.reduce((sum, reason) => sum + reason.max, 0);
    const points = reasons.reduce((sum, reason) => sum + reason.points, 0);
    return {
      match,
      reasons,
      score: max ? Math.round((points / max) * 100) : 0,
      unknown: all.filter((item): item is Reason['key'] => typeof item === 'string')
    };
  }

  private contract(job: Job, { goal }: User): Reason | 'contract' {
    if (!goal || goal === 'all') {
      return 'contract';
    }
    const fits = (goal === 'internship') === isInternship(job);
    return this.reason('contract', fits, fits ? 'contractYes' : 'contractNo');
  }

  private level(job: Job, user: User): Reason | 'level' {
    if (!user.education?.length && !user.experience?.length) {
      return 'level';
    }
    const months = experienceMonths(user.experience ?? []);
    const studying = !!user.education?.some(({ endYear }) => !endYear || endYear >= new Date().getFullYear());
    if (job.level === 'experienced') {
      const fits = months >= EXPERIENCED_MONTHS;
      return this.reason('level', fits, fits ? 'levelYes' : 'levelExperience', { months });
    }
    if (job.level === 'student') {
      return this.reason('level', studying, studying ? 'levelStudent' : 'levelNotStudent');
    }
    return this.reason('level', true, 'levelJunior');
  }

  private city(job: Job, { location }: User): Reason | 'city' {
    if (job.mode === 'remote') {
      return this.reason('city', true, 'cityRemote');
    }
    const city = location?.split(',')[0].trim();
    if (!city) {
      return 'city';
    }
    const near = this.jobService.accepts(job, { term: '', location: city, category: 'all' });
    return this.reason('city', near, near ? 'cityYes' : 'cityNo', { city: job.location.split(',')[0] });
  }

  private mode(job: Job, { workModes }: User): Reason | 'mode' {
    if (!workModes?.length) {
      return 'mode';
    }
    const fits = workModes.includes(job.mode);
    return this.reason('mode', fits, fits ? 'modeYes' : 'modeNo');
  }

  private reason(key: Reason['key'], fits: boolean, text: string, values?: Reason['values']): Reason {
    return { key, points: fits ? MAX[key] : 0, max: MAX[key], text, values };
  }
}

/** The months of work. Two jobs at the same time count once. */
export function experienceMonths(experience: Experience[]): number {
  const now = new Date();
  const number = (month: string) => Number(month.slice(0, 4)) * 12 + Number(month.slice(5, 7));
  const months = new Set<number>();
  for (const { start, end } of experience) {
    if (start) {
      const last = end ? number(end) : now.getFullYear() * 12 + now.getMonth() + 1;
      for (let month = number(start); month <= last; month++) {
        months.add(month);
      }
    }
  }
  return months.size;
}
