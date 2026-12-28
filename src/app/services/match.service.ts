import { Injectable } from '@angular/core';

import { MOCK_TRAININGS } from '../mocks/trainings.mock';
import { Job, JobMatch, Skill, Training } from '../models/career.models';

/** How much a skill counts, depending on its level. */
const LEVEL_WEIGHT = { beginner: 0.5, intermediate: 0.8, advanced: 1 };

/**
 * Compares jobs with skills. This is a simple rule, not an AI: the score is the share of the
 * requested skills that the candidate has, weighted by their level.
 */
@Injectable({ providedIn: 'root' })
export class MatchService {

  /** The best matches come first. */
  rate(jobs: Job[], skills: Skill[]): JobMatch[] {
    return jobs
      .map(job => {
        const weights = job.tags.map(tag => this.weight(tag, skills));
        return {
          job,
          score: Math.round((weights.reduce((sum, weight) => sum + weight, 0) / job.tags.length) * 100),
          owned: job.tags.filter((_, i) => weights[i] > 0),
          missing: job.tags.filter((_, i) => weights[i] === 0)
        };
      })
      .sort((a, b) => b.score - a.score || a.job.id - b.job.id);
  }

  /** The trainings that teach the skills missing for a job. */
  trainingsFor(match: JobMatch): Training[] {
    return MOCK_TRAININGS.filter(training => match.missing.includes(training.skill));
  }

  /** The skills requested by the jobs that the candidate does not have, the most requested first. */
  suggestSkills(jobs: Job[], skills: Skill[]): string[] {
    const requests = new Map<string, number>();
    jobs.forEach(job => job.tags.forEach(tag => requests.set(tag, (requests.get(tag) ?? 0) + 1)));

    return [...requests.keys()]
      .filter(tag => this.weight(tag, skills) === 0)
      .sort((a, b) => requests.get(b)! - requests.get(a)!);
  }

  private weight(tag: string, skills: Skill[]): number {
    const skill = skills.find(({ name }) => name.toLowerCase() === tag.toLowerCase());
    return skill ? LEVEL_WEIGHT[skill.level ?? 'intermediate'] : 0;
  }
}
