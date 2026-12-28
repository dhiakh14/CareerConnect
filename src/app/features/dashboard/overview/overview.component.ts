import { Component, OnInit } from '@angular/core';

import {
  ApplicationStatus, Job, JobApplication, JobCategory, JobMatch, Training, User
} from '../../../models/career.models';
import { ApplicationService } from '../../../services/application.service';
import { AuthService } from '../../../services/auth.service';
import { JobService } from '../../../services/job.service';
import { LanguageService } from '../../../services/language.service';
import { MatchService } from '../../../services/match.service';
import { profileCompletion } from '../../../services/profile-completion';

const RECENT_COUNT = 4;
const OFFER_COUNT = 4;
/** More planets would hide each other. */
const RADAR_COUNT = 7;

/** Number of steps already passed, out of four. */
const PROGRESS: Record<ApplicationStatus, number> = {
  applied: 1, review: 2, interview: 3, accepted: 4, rejected: 4
};

@Component({
  selector: 'app-overview',
  templateUrl: './overview.component.html',
  styleUrls: ['../dashboard-pages.css', './overview.component.css']
})
export class OverviewComponent implements OnInit {
  readonly goals: JobCategory[] = ['all', 'internship', 'fulltime'];
  readonly steps = [1, 2, 3, 4];
  readonly completion = profileCompletion;

  applications: JobApplication[] = [];
  /** The offers for the chosen goal, the best match first. */
  matches: JobMatch[] = [];
  /** The offers shown in 3D: the best ones, and always the chosen one. */
  radarMatches: JobMatch[] = [];
  /** The offer the candidate is preparing for. */
  target?: JobMatch;
  showAll = false;
  trainings: Training[] = [];
  suggestions: string[] = [];
  /** Score of the target once its trainings are done. */
  scoreAfterTraining = 0;

  constructor(
    public auth: AuthService,
    public jobService: JobService,
    private applicationService: ApplicationService,
    private matchService: MatchService,
    private language: LanguageService
  ) {}

  ngOnInit(): void {
    this.applicationService.getApplications().subscribe(applications => this.applications = applications);
    this.refresh();
  }

  // Profile

  get goal(): JobCategory {
    return this.auth.user?.goal ?? 'all';
  }

  update(changes: Partial<User>): void {
    this.auth.updateUser(changes);
    this.refresh();
  }

  // Offers and trainings

  choose(match: JobMatch): void {
    this.target = match;
    const first = this.matches.slice(0, RADAR_COUNT);
    this.radarMatches = first.includes(match) ? first : [...first.slice(0, -1), match];
    this.trainings = this.matchService.trainingsFor(match);
    this.scoreAfterTraining = this.scoreWith(match.job, match.missing);
  }

  /** The first offers, or all of them when the chosen one is further down. */
  get visibleMatches(): JobMatch[] {
    const first = this.matches.slice(0, OFFER_COUNT);
    const showsTarget = !this.target || first.some(match => match.job.id === this.target?.job.id);
    return this.showAll || !showsTarget ? this.matches : first;
  }

  /** Points that a training adds to the score of the chosen offer. */
  gain(training: Training): number {
    return this.target ? this.scoreWith(this.target.job, [training.skill]) - this.target.score : 0;
  }

  /** The new skill starts at the first level. */
  learned(training: Training): void {
    this.update({ skills: [...(this.auth.user?.skills ?? []), { name: training.skill, level: 'beginner' }] });
  }

  topics(training: Training): string[] {
    return training.topics[this.language.current];
  }

  trackByJob(_index: number, match: JobMatch): number {
    return match.job.id;
  }

  trackBySkill(_index: number, training: Training): string {
    return training.skill;
  }

  // Applications

  get recentApplications(): JobApplication[] {
    return this.applications.slice(0, RECENT_COUNT);
  }

  get interviewCount(): number {
    return this.applications.filter(application => application.status === 'interview').length;
  }

  progress(status: ApplicationStatus): number {
    return PROGRESS[status];
  }

  formatDate(date: string): string {
    return new Date(`${date}T00:00:00`).toLocaleDateString(this.language.current, {
      day: 'numeric', month: 'long', year: 'numeric'
    });
  }

  /** Compares the offers with the profile again, and keeps the chosen offer. */
  private refresh(): void {
    const skills = this.auth.user?.skills ?? [];
    this.jobService.search({ term: '', location: '', category: this.goal }).subscribe(jobs => {
      this.matches = this.matchService.rate(jobs, skills);
      this.suggestions = this.matchService.suggestSkills(jobs, skills);

      const target = this.matches.find(match => match.job.id === this.target?.job.id) ?? this.matches[0];
      if (target) {
        this.choose(target);
      }
    });
  }

  private scoreWith(job: Job, newSkills: string[]): number {
    const skills = [
      ...(this.auth.user?.skills ?? []),
      ...newSkills.map(name => ({ name, level: 'beginner' as const }))
    ];
    return this.matchService.rate([job], skills)[0].score;
  }
}
