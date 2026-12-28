import { CdkDragDrop } from '@angular/cdk/drag-drop';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, startWith } from 'rxjs';

import { ApplicationStatus, JobApplication, Reminder } from '../../../models/career.models';
import { ApplicationChanges, ApplicationService } from '../../../services/application.service';
import { dateAndTime, longDate, timeAgo } from '../../../services/job-dates';
import { LanguageService } from '../../../services/language.service';
import { ReminderService } from '../../../services/reminder.service';

type View = 'board' | 'list';
type Sort = 'recent' | 'oldest' | 'company';

const REMINDER_COUNT = 4;

@Component({
  selector: 'app-applications',
  templateUrl: './applications.component.html',
  styleUrls: ['../dashboard-pages.css', '../dashboard-kit.css', './applications.component.css']
})
export class ApplicationsComponent implements OnInit, OnDestroy {
  readonly statuses: ApplicationStatus[] = ['applied', 'review', 'interview', 'accepted', 'rejected'];
  readonly views: View[] = ['board', 'list'];
  readonly sorts: Sort[] = ['recent', 'oldest', 'company'];
  readonly longDate = longDate;
  readonly timeAgo = timeAgo;
  readonly dateAndTime = dateAndTime;

  applications: JobApplication[] = [];
  reminders: Reminder[] = [];
  /** The applications of each column, after the search. */
  columns: Record<ApplicationStatus, JobApplication[]> = this.emptyColumns();
  /** The rows of the list, after the search and the status. */
  rows: JobApplication[] = [];

  view: View = 'board';
  sort: Sort = 'recent';
  term = '';
  status: ApplicationStatus | 'all' = 'all';
  opened?: JobApplication;
  /** Names of the statuses, for the 3D scene. */
  labels!: Record<ApplicationStatus, string>;

  private subscription?: Subscription;

  constructor(
    public language: LanguageService,
    private applicationService: ApplicationService,
    private reminderService: ReminderService,
    private translate: TranslateService
  ) {}

  ngOnInit(): void {
    this.subscription = this.translate.onLangChange.pipe(startWith(null)).subscribe(() => {
      this.labels = this.translate.instant('dashboard.status');
    });
    this.refresh();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  count(status: ApplicationStatus): number {
    return this.applications.filter(application => application.status === status).length;
  }

  get active(): number {
    return this.applications.length - this.count('accepted') - this.count('rejected');
  }

  /** Share of the companies that gave an answer, from 0 to 100. */
  get answerRate(): number {
    const answered = this.count('interview') + this.count('accepted') + this.count('rejected');
    return this.applications.length ? Math.round((answered / this.applications.length) * 100) : 0;
  }

  get hasExamples(): boolean {
    return this.applications.some(({ example }) => example);
  }

  /** Applies the search, the status and the order. */
  filter(): void {
    const words = plain(this.term).split(/\s+/);
    const found = this.applications
      .filter(({ job, privateNotes }) => {
        const text = plain([job.title, job.company, job.location, privateNotes].join(' '));
        return words.every(word => text.includes(word));
      })
      .sort((a, b) => this.sort === 'company'
        ? a.job.company.localeCompare(b.job.company)
        : a.appliedAt.localeCompare(b.appliedAt) * (this.sort === 'recent' ? -1 : 1));

    this.columns = this.emptyColumns();
    found.forEach(application => this.columns[application.status].push(application));
    this.rows = this.status === 'all' ? found : this.columns[this.status];
  }

  open(id?: number): void {
    this.opened = this.applications.find(application => application.id === id);
  }

  drop(event: CdkDragDrop<ApplicationStatus, ApplicationStatus, JobApplication>): void {
    this.setStatus(event.item.data, event.container.data);
  }

  setStatus(application: JobApplication, status: ApplicationStatus): void {
    this.applicationService.setStatus(application, status);
    this.refresh();
  }

  update(application: JobApplication, changes: ApplicationChanges): void {
    this.applicationService.update(application, changes);
    this.refresh();
  }

  withdraw(application: JobApplication): void {
    this.applicationService.withdraw(application);
    this.refresh();
  }

  removeExamples(): void {
    this.applicationService.removeExamples();
    this.refresh();
  }

  trackById(_index: number, application: JobApplication): number {
    return application.id;
  }

  private refresh(): void {
    this.applicationService.getApplications().subscribe(applications => {
      this.applications = applications;
      this.reminders = this.reminderService.find(applications).slice(0, REMINDER_COUNT);
      this.open(this.opened?.id);
      this.filter();
    });
  }

  private emptyColumns(): Record<ApplicationStatus, JobApplication[]> {
    return { applied: [], review: [], interview: [], accepted: [], rejected: [] };
  }
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
