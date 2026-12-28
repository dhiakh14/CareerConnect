import { Component, OnDestroy, OnInit } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { Subscription, forkJoin, switchMap } from 'rxjs';

import {
  Job, JobApplication, JobDetails, JobMatch, Language, Skill, Training
} from '../../../models/career.models';
import { ApplicationService } from '../../../services/application.service';
import { AuthService } from '../../../services/auth.service';
import { daysUntil, longDate, timeAgo } from '../../../services/job-dates';
import { JobService } from '../../../services/job.service';
import { LanguageService } from '../../../services/language.service';
import { MatchService } from '../../../services/match.service';

const SIMILAR_COUNT = 3;

@Component({
  selector: 'app-job-details',
  templateUrl: './job-details.component.html',
  styleUrls: ['../../dashboard/dashboard-pages.css', './job-details.component.css']
})
export class JobDetailsComponent implements OnInit, OnDestroy {
  readonly timeAgo = timeAgo;
  readonly longDate = longDate;
  readonly checklist = ['check1', 'check2', 'check3'];

  match?: JobMatch;
  details?: Record<Language, JobDetails>;
  similar: JobMatch[] = [];
  application?: JobApplication;
  /** True once the offer was looked for, so that "not found" never appears too early. */
  loaded = false;

  formOpen = false;
  message = '';
  copied = false;

  private subscription?: Subscription;

  constructor(
    public auth: AuthService,
    public jobService: JobService,
    public language: LanguageService,
    private applicationService: ApplicationService,
    private matchService: MatchService,
    private route: ActivatedRoute
  ) {}

  ngOnInit(): void {
    // The page stays open when the visitor goes to a similar offer, only the id changes.
    this.subscription = this.route.paramMap.pipe(
      switchMap(params => {
        const id = Number(params.get('id'));
        return forkJoin([this.jobService.getJob(id), this.jobService.getDetails(id)]);
      })
    ).subscribe(([job, details]) => {
      this.loaded = true;
      this.details = details;
      this.formOpen = false;
      this.message = '';
      this.copied = false;
      this.match = undefined;
      if (job) {
        this.show(job);
      }
    });
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  get skills(): Skill[] {
    return this.auth.user?.skills ?? [];
  }

  level(tag: string): string {
    return this.skills.find(({ name }) => name.toLowerCase() === tag.toLowerCase())?.level ?? 'intermediate';
  }

  training(tag: string): Training | undefined {
    return this.match && this.matchService.trainingsFor(this.match).find(({ skill }) => skill === tag);
  }

  /** The new skill starts at the first level, as in the dashboard. */
  addSkill(name: string, job: Job): void {
    this.auth.updateUser({ skills: [...this.skills, { name, level: 'beginner' }] });
    this.show(job);
  }

  scoreTitle(score: number): string {
    return 'jobs.details.scoreTitle.' + (score >= 70 ? 'high' : score >= 35 ? 'medium' : 'low');
  }

  isUrgent(deadline: string): boolean {
    return daysUntil(deadline) <= 7;
  }

  isClosed(job: Job): boolean {
    return !!job.deadline && daysUntil(job.deadline) < 0;
  }

  apply(job: Job): void {
    this.applicationService.apply(job, this.message);
    this.application = this.applicationService.find(job);
    this.formOpen = false;
    this.message = '';
  }

  withdraw(application: JobApplication): void {
    this.applicationService.withdraw(application);
    this.application = undefined;
  }

  copyLink(): void {
    // The clipboard only exists on localhost and on https addresses.
    navigator.clipboard?.writeText(location.href).then(() => this.copied = true, () => this.copied = false);
  }

  private show(job: Job): void {
    this.match = this.matchService.rate([job], this.skills)[0];
    this.application = this.applicationService.find(job);
    this.jobService.search({ term: '', location: '', category: 'all' }).subscribe(jobs => {
      const others = jobs.filter(({ id }) => id !== job.id);
      this.similar = this.matchService.rate(others, this.skills)
        .sort((a, b) => this.likeness(b.job, job) - this.likeness(a.job, job))
        .slice(0, SIMILAR_COUNT);
    });
  }

  /** Shared skills count the most, then the contract and the city. */
  private likeness(other: Job, job: Job): number {
    return other.tags.filter(tag => job.tags.includes(tag)).length * 3 +
      (other.type === job.type ? 2 : 0) + (other.region === job.region ? 1 : 0);
  }
}
