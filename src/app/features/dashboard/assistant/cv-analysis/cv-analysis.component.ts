import { Component, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, forkJoin, of } from 'rxjs';

import { Cv, Job, User } from '../../../../models/career.models';
import { AssistantTab } from '../../../../services/ai.service';
import { Analysis, AnalysisService, Check } from '../../../../services/analysis.service';
import { hasReadableText } from '../../../../services/cv-content';
import { CvReaderService } from '../../../../services/cv-reader.service';
import { JobService } from '../../../../services/job.service';
import { LanguageService } from '../../../../services/language.service';

/** Compares a CV with an offer of the application, or with the text of any other offer. */
@Component({
  selector: 'app-cv-analysis',
  templateUrl: './cv-analysis.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './cv-analysis.component.css']
})
export class CvAnalysisComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) jobs: Job[] = [];
  @Input({ required: true }) cvs: Cv[] = [];
  @Input() jobId?: number;
  @Input() cvId?: number;

  @Output() tabOpened = new EventEmitter<{ tab: AssistantTab; jobId?: number }>();

  readonly hasText = hasReadableText;

  mode: 'job' | 'text' = 'job';
  chosenJob?: Job;
  /** Undefined means the profile, for a candidate without a CV. */
  chosenCv?: Cv;
  text = '';

  running = false;
  /** Translation key. */
  error = '';
  result?: Analysis;
  checks: Check[] = [];
  /** The offer of the result shown now. */
  resultJob?: Job;

  private running$?: Subscription;
  private languageChange?: Subscription;

  constructor(
    public language: LanguageService,
    private analysis: AnalysisService,
    private reader: CvReaderService,
    private jobService: JobService,
    private translate: TranslateService
  ) {}

  ngOnInit(): void {
    // The names of the results follow the language.
    this.languageChange = this.translate.onLangChange.subscribe(() => this.result && this.run());
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['jobId'] || !this.chosenJob) {
      const job = this.jobs.find(({ id }) => id === this.jobId);
      if (job) {
        this.mode = 'job';
      }
      this.chosenJob = job ?? this.chosenJob ?? this.jobs[0];
    }
    if (changes['cvs'] || changes['cvId']) {
      this.chosenCv = this.cvs.find(({ id }) => id === (this.chosenCv?.id ?? this.cvId)) ??
        this.cvs.find(({ isMain }) => isMain);
    }
  }

  ngOnDestroy(): void {
    this.running$?.unsubscribe();
    this.languageChange?.unsubscribe();
  }

  get good(): Check[] {
    return this.checks.filter(({ ok }) => ok);
  }

  get toImprove(): Check[] {
    return this.checks.filter(({ ok }) => !ok);
  }

  run(): void {
    this.error = '';
    const cv = this.chosenCv;
    const job = this.mode === 'job' ? this.chosenJob : undefined;
    if (!job && this.text.trim().length < 30) {
      this.error = 'assistant.analysis.errors.short';
      return;
    }
    if (cv && !hasReadableText(cv)) {
      this.error = 'assistant.analysis.errors.image';
      return;
    }

    this.running = true;
    this.running$?.unsubscribe();
    this.running$ = forkJoin([
      cv ? this.reader.read(cv) : of(undefined),
      job ? this.jobService.getDetails(job.id) : of(undefined)
    ]).subscribe({
      next: ([draft, details]) => {
        this.running = false;
        const words = job
          ? this.analysis.wordsOfJob(job, details?.[this.language.current])
          : this.analysis.wordsOfText(this.text, this.user);
        this.result = this.analysis.compare(
          words, cv ? cv.text : this.analysis.profileText(this.user), this.user, this.language.current);
        this.resultJob = job;
        this.checks = cv ? this.analysis.check(cv, draft) : [];
        this.error = this.result ? '' : 'assistant.analysis.errors.noSkill';
      },
      error: () => {
        this.running = false;
        this.error = 'cv.errors.unreadable';
      }
    });
  }
}
