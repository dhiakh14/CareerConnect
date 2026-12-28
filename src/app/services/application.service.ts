import { Injectable } from '@angular/core';
import { Observable, of } from 'rxjs';

import { MOCK_APPLICATIONS } from '../mocks/applications.mock';
import { MOCK_JOBS } from '../mocks/jobs.mock';
import { ApplicationEvent, ApplicationStatus, Job, JobApplication } from '../models/career.models';
import { AuthService } from './auth.service';
import { isoDay } from './job-dates';

const STORAGE_KEY = 'careerconnect-demo-applications';
const EXAMPLES_KEY = 'careerconnect-demo-application-examples';

/** What the candidate can change in an application. */
export type ApplicationChanges = Partial<Pick<JobApplication, 'privateNotes' | 'interviewAt'>>;

interface Changes extends ApplicationChanges {
  history?: ApplicationEvent[];
}

/** What the browser keeps: the offer is found again with its id. */
interface StoredApplication extends Changes {
  id: number;
  userId: number;
  jobId: number;
  appliedAt: string;
  notes: string;
}

/** What the candidate did with an example. */
interface StoredExample extends Changes {
  id: number;
  userId: number;
  removed?: boolean;
}

/** DEMO ONLY: applications stay in this browser and are never sent to a company. */
@Injectable({ providedIn: 'root' })
export class ApplicationService {
  constructor(private auth: AuthService) {}

  /** The applications of the candidate, then the examples. HTTP calls can replace these methods later. */
  getApplications(): Observable<JobApplication[]> {
    const own = this.ownApplications();
    return of([...own, ...this.examples().filter(({ job }) => !own.some(item => item.job.id === job.id))]);
  }

  /** The application made by the candidate for this offer, if there is one. */
  find(job: Job): JobApplication | undefined {
    return this.ownApplications().find(application => application.job.id === job.id);
  }

  apply(job: Job, notes: string): void {
    const user = this.auth.user;
    if (!user || this.find(job)) {
      return;
    }
    const application: StoredApplication = {
      id: Date.now(),
      userId: user.id,
      jobId: job.id,
      appliedAt: isoDay(),
      notes: notes.trim()
    };
    this.write(STORAGE_KEY, [application, ...this.read<StoredApplication>(STORAGE_KEY)]);
  }

  /** Adds a step to the history. Going back to an earlier status removes the steps after it. */
  setStatus(application: JobApplication, status: ApplicationStatus): void {
    if (status === application.status) {
      return;
    }
    const known = application.history.findIndex(event => event.status === status);
    this.save(application, {
      history: known >= 0
        ? application.history.slice(0, known + 1)
        : [...application.history, { status, date: isoDay() }]
    });
  }

  update(application: JobApplication, changes: ApplicationChanges): void {
    this.save(application, changes);
  }

  withdraw(application: JobApplication): void {
    if (application.example) {
      this.saveExample(application.id, { removed: true });
    } else {
      this.write(STORAGE_KEY, this.read<StoredApplication>(STORAGE_KEY).filter(({ id }) => id !== application.id));
    }
  }

  removeExamples(): void {
    MOCK_APPLICATIONS.forEach(({ id }) => this.saveExample(id, { removed: true }));
  }

  /** Forgets everything about the logged-in candidate. */
  clear(): void {
    const userId = this.auth.user?.id;
    this.write(STORAGE_KEY, this.read<StoredApplication>(STORAGE_KEY).filter(item => item.userId !== userId));
    this.write(EXAMPLES_KEY, this.read<StoredExample>(EXAMPLES_KEY).filter(item => item.userId !== userId));
  }

  private ownApplications(): JobApplication[] {
    return this.read<StoredApplication>(STORAGE_KEY)
      .filter(({ userId }) => userId === this.auth.user?.id)
      .flatMap(({ id, jobId, appliedAt, notes, history, privateNotes, interviewAt }) => {
        const job = MOCK_JOBS.find(item => item.id === jobId);
        const steps = history ?? [{ status: 'applied' as const, date: appliedAt }];
        return job ? [{
          id, job, appliedAt, notes, interviewAt,
          status: steps[steps.length - 1].status, history: steps, privateNotes: privateNotes ?? '', example: false
        }] : [];
      });
  }

  private examples(): JobApplication[] {
    const changes = this.read<StoredExample>(EXAMPLES_KEY).filter(({ userId }) => userId === this.auth.user?.id);
    return MOCK_APPLICATIONS.flatMap(example => {
      const change = changes.find(({ id }) => id === example.id);
      if (change?.removed) {
        return [];
      }
      const history = change?.history ?? example.history;
      return [{
        ...example,
        history,
        status: history[history.length - 1].status,
        privateNotes: change?.privateNotes ?? example.privateNotes,
        interviewAt: change?.interviewAt ?? example.interviewAt
      }];
    });
  }

  private save({ id, example }: JobApplication, changes: Changes): void {
    if (example) {
      this.saveExample(id, changes);
    } else {
      this.write(STORAGE_KEY, this.read<StoredApplication>(STORAGE_KEY)
        .map(item => item.id === id ? { ...item, ...changes } : item));
    }
  }

  private saveExample(id: number, changes: Changes & { removed?: boolean }): void {
    const userId = this.auth.user?.id;
    if (!userId) {
      return;
    }
    const all = this.read<StoredExample>(EXAMPLES_KEY);
    const old = all.find(item => item.id === id && item.userId === userId);
    this.write(EXAMPLES_KEY, [...all.filter(item => item !== old), { ...old, ...changes, id, userId }]);
  }

  private read<T>(key: string): T[] {
    try {
      const items = JSON.parse(localStorage.getItem(key) ?? '[]');
      return Array.isArray(items) ? items : [];
    } catch {
      return [];
    }
  }

  private write(key: string, items: unknown[]): void {
    localStorage.setItem(key, JSON.stringify(items));
  }
}
