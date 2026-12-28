import { Component, EventEmitter, Input, OnChanges, Output } from '@angular/core';

import { Job, JobCategory, User } from '../../../../models/career.models';
import { AssistantTab } from '../../../../services/ai.service';
import { JobService } from '../../../../services/job.service';
import { LanguageService } from '../../../../services/language.service';
import { Recommendation, RecommendationService, TrainingAdvice } from '../../../../services/recommendation.service';

const FIRST_COUNT = 4;
/** The trainings are chosen for the best offers only. */
const TRAINING_OFFERS = 6;
const TRAINING_COUNT = 4;

/** The offers sorted for the profile, with the reason for each point. */
@Component({
  selector: 'app-recommendations',
  templateUrl: './recommendations.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './recommendations.component.css']
})
export class RecommendationsComponent implements OnChanges {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) jobs: Job[] = [];

  @Output() changed = new EventEmitter<Partial<User>>();
  @Output() tabOpened = new EventEmitter<{ tab: AssistantTab; jobId?: number }>();

  readonly goals: JobCategory[] = ['all', 'internship', 'fulltime'];

  recommendations: Recommendation[] = [];
  trainings: TrainingAdvice[] = [];
  showAll = false;

  constructor(
    public jobService: JobService,
    public language: LanguageService,
    private service: RecommendationService
  ) {}

  ngOnChanges(): void {
    this.recommendations = this.service.recommend(this.jobs, this.user);
    this.trainings = this.service.trainings(this.recommendations.slice(0, TRAINING_OFFERS)).slice(0, TRAINING_COUNT);
  }

  get visible(): Recommendation[] {
    return this.showAll ? this.recommendations : this.recommendations.slice(0, FIRST_COUNT);
  }

  /** What the profile does not say yet, apart from the goal that is on this page. */
  get unknown(): string[] {
    return [...new Set(this.recommendations.flatMap(({ unknown }) => unknown))].filter(key => key !== 'contract');
  }

  trackByJob(_index: number, { match }: Recommendation): number {
    return match.job.id;
  }
}
