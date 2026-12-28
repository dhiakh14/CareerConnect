import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

import { MOCK_JOB_DETAILS } from '../mocks/job-details.mock';
import { MOCK_JOBS } from '../mocks/jobs.mock';
import { Job, JobDetails, JobFilters, Language, isInternship } from '../models/career.models';

const STORAGE_KEY = 'careerconnect-saved-jobs';

@Injectable({ providedIn: 'root' })
export class JobService {
  private readonly savedIds = new Set<number>(this.readSavedIds());

  // Demo data for now. HTTP calls can replace the bodies of these three methods without changing the pages.

  search(filters: JobFilters): Observable<Job[]> {
    return of(MOCK_JOBS.filter(job => this.accepts(job, filters)));
  }

  getJob(id: number): Observable<Job | undefined> {
    return of(MOCK_JOBS.find(job => job.id === id));
  }

  getDetails(id: number): Observable<Record<Language, JobDetails> | undefined> {
    return of(MOCK_JOB_DETAILS[id]);
  }

  /** True when the offer passes every filter. Upper case and accents make no difference. */
  accepts(job: Job, { term, location, category, types, levels, modes, minSalary }: JobFilters): boolean {
    const words = plain(term).split(/\s+/);
    const text = plain([job.title, job.company, ...job.tags].join(' '));
    const place = plain(location);

    return words.every(word => text.includes(word)) &&
      // "Tunis" must not find every city of "Tunisie".
      (['tunisie', 'tunisia'].includes(place) ||
        plain(job.location.split(',')[0]).includes(place) || plain(job.region).includes(place)) &&
      (category === 'all' ||
        (category === 'internship' && isInternship(job)) ||
        (category === 'fulltime' && !isInternship(job)) ||
        (category === 'remote' && job.mode === 'remote')) &&
      (!types?.length || types.includes(job.type)) &&
      (!levels?.length || levels.includes(job.level)) &&
      (!modes?.length || modes.includes(job.mode)) &&
      (!minSalary || (job.salary?.max ?? 0) >= minSalary);
  }

  get savedJobs(): Job[] {
    return MOCK_JOBS.filter(job => this.isSaved(job));
  }

  isSaved(job: Job): boolean {
    return this.savedIds.has(job.id);
  }

  /** Saved in this browser only, until user accounts exist. */
  toggleSaved(job: Job): void {
    if (!this.savedIds.delete(job.id)) {
      this.savedIds.add(job.id);
    }
    localStorage.setItem(STORAGE_KEY, JSON.stringify([...this.savedIds]));
  }

  private readSavedIds(): number[] {
    try {
      const ids = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '[]');
      return Array.isArray(ids) ? ids : [];
    } catch {
      return [];
    }
  }
}

/** "Développeur " becomes "developpeur". */
function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
