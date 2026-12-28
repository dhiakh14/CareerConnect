import { Location } from '@angular/common';
import { Component, OnDestroy, OnInit } from '@angular/core';
import { NavigationEnd, ParamMap, Router } from '@angular/router';
import { Subscription, filter } from 'rxjs';

import { Job, JobCategory, JobFilters, JobLevel, JobMatch, JobType, WorkMode } from '../../../models/career.models';
import { AuthService } from '../../../services/auth.service';
import { daysUntil, timeAgo } from '../../../services/job-dates';
import { JobService } from '../../../services/job.service';
import { LanguageService } from '../../../services/language.service';
import { MatchService } from '../../../services/match.service';

type Sort = 'match' | 'recent' | 'deadline' | 'salary';
type ListFilter = 'types' | 'levels' | 'modes';

const PAGE_SIZE = 6;
const NEW_DAYS = 3;

const TYPES: JobType[] = ['pfe', 'summer', 'apprenticeship', 'cdi', 'cdd'];
const LEVELS: JobLevel[] = ['student', 'junior', 'experienced'];
const MODES: WorkMode[] = ['onsite', 'hybrid', 'remote'];
const CATEGORIES: JobCategory[] = ['all', 'internship', 'fulltime'];
const SORTS: Sort[] = ['match', 'recent', 'deadline', 'salary'];

@Component({
  selector: 'app-job-search',
  templateUrl: './job-search.component.html',
  styleUrls: ['../../dashboard/dashboard-pages.css', './job-search.component.css']
})
export class JobSearchComponent implements OnInit, OnDestroy {
  readonly categories = CATEGORIES;
  readonly maxSalary = 2500;
  readonly timeAgo = timeAgo;

  /** The three groups of checkboxes. "texts" is the place of their translations. */
  readonly groups: { key: ListFilter; label: string; texts: string; options: string[] }[] = [
    { key: 'types', label: 'jobs.filters.type', texts: 'job.types.', options: TYPES },
    { key: 'levels', label: 'jobs.filters.level', texts: 'job.levels.', options: LEVELS },
    { key: 'modes', label: 'jobs.filters.mode', texts: 'job.modes.', options: MODES }
  ];

  filters: Required<JobFilters> = this.noFilters();
  sort: Sort = 'recent';
  shownCount = PAGE_SIZE;
  filtersOpen = false;

  matches: JobMatch[] = [];
  /** Offers for each area of the map, whatever the chosen city is. */
  cityCounts: Record<string, number> = {};
  /** Offers behind each checkbox, for example optionCounts['cdi']. */
  optionCounts: Record<string, number> = {};

  private jobs: Job[] = [];
  private readonly subscriptions = new Subscription();

  constructor(
    public auth: AuthService,
    public jobService: JobService,
    public language: LanguageService,
    private matchService: MatchService,
    private router: Router,
    private location: Location
  ) {}

  ngOnInit(): void {
    this.subscriptions.add(this.jobService.search(this.noFilters()).subscribe(jobs => {
      this.jobs = jobs;
      this.readAddress();
    }));

    // For example the "Internships" link of the menu, clicked while this page is open.
    this.subscriptions.add(this.router.events
      .pipe(filter(event => event instanceof NavigationEnd))
      .subscribe(() => this.readAddress()));
  }

  ngOnDestroy(): void {
    this.subscriptions.unsubscribe();
  }

  // Filters

  get hasSkills(): boolean {
    return !!this.auth.user?.skills.length;
  }

  get sorts(): Sort[] {
    return this.hasSkills ? SORTS : SORTS.filter(sort => sort !== 'match');
  }

  /** The chosen checkboxes, shown above the results so that they are easy to remove. */
  get activeOptions(): { key: ListFilter; option: string; text: string }[] {
    return this.groups.flatMap(({ key, texts }) =>
      this.selection(key).map(option => ({ key, option, text: texts + option })));
  }

  get hasFilters(): boolean {
    const { term, location, category, minSalary } = this.filters;
    return !!term || !!location || category !== 'all' || minSalary > 0 || this.activeOptions.length > 0;
  }

  /** Applies a change and goes back to the first offers. */
  update(changes: Partial<JobFilters>): void {
    this.filters = { ...this.filters, ...changes };
    this.shownCount = PAGE_SIZE;
    this.apply();
  }

  setCategory(category: JobCategory): void {
    // A contract of the other category would leave no result.
    this.update({ category, types: [] });
  }

  isChecked(key: ListFilter, option: string): boolean {
    return this.selection(key).includes(option);
  }

  toggle(key: ListFilter, option: string): void {
    const selection = this.selection(key);
    this.update({
      [key]: selection.includes(option) ? selection.filter(item => item !== option) : [...selection, option]
    });
  }

  reset(): void {
    this.update(this.noFilters());
  }

  setSort(sort: Sort): void {
    this.sort = sort;
    this.apply();
  }

  showMore(): void {
    this.shownCount += PAGE_SIZE;
    this.writeAddress();
  }

  scrollToResults(): void {
    document.getElementById('results')?.scrollIntoView();
  }

  // Offers

  get shownMatches(): JobMatch[] {
    return this.matches.slice(0, this.shownCount);
  }

  isNew(job: Job): boolean {
    return daysUntil(job.postedAt) >= -NEW_DAYS;
  }

  isUrgent(deadline: string): boolean {
    return daysUntil(deadline) <= 7;
  }

  trackByJob(_index: number, match: JobMatch): number {
    return match.job.id;
  }

  private apply(): void {
    this.matches = this.matchService.rate(this.find({}), this.auth.user?.skills ?? []);
    this.sortMatches();

    this.cityCounts = {};
    this.find({ location: '' }).forEach(({ region }) => {
      this.cityCounts[region] = (this.cityCounts[region] ?? 0) + 1;
    });
    this.optionCounts = {};
    this.groups.forEach(({ key, options }) => options.forEach(option => {
      this.optionCounts[option] = this.find({ [key]: [option] }).length;
    }));
    this.writeAddress();
  }

  private find(changes: Partial<JobFilters>): Job[] {
    return this.jobs.filter(job => this.jobService.accepts(job, { ...this.filters, ...changes }));
  }

  /** MatchService already puts the best matches first. */
  private sortMatches(): void {
    const byDate = (a: string, b: string) => a.localeCompare(b);
    if (this.sort === 'recent') {
      this.matches.sort((a, b) => byDate(b.job.postedAt, a.job.postedAt));
    } else if (this.sort === 'deadline') {
      // The offers without a deadline come last.
      this.matches.sort((a, b) => byDate(a.job.deadline ?? '9999', b.job.deadline ?? '9999'));
    } else if (this.sort === 'salary') {
      this.matches.sort((a, b) => (b.job.salary?.max ?? 0) - (a.job.salary?.max ?? 0));
    }
  }

  private selection(key: ListFilter): string[] {
    return this.filters[key];
  }

  private noFilters(): Required<JobFilters> {
    return { term: '', location: '', category: 'all', types: [], levels: [], modes: [], minSalary: 0 };
  }

  // Address: /jobs?category=internship&city=Sfax can be shared, and "Back" finds the same results.

  private get defaultSort(): Sort {
    return this.hasSkills ? 'match' : 'recent';
  }

  private readAddress(): void {
    const params = this.router.parseUrl(this.location.path()).queryParamMap;
    this.filters = {
      term: params.get('q') ?? '',
      location: params.get('city') ?? '',
      category: this.known(params, 'category', CATEGORIES)[0] ?? 'all',
      types: this.known(params, 'type', TYPES),
      levels: this.known(params, 'level', LEVELS),
      modes: this.known(params, 'mode', MODES),
      minSalary: Math.min(Math.max(Number(params.get('salary')) || 0, 0), this.maxSalary)
    };
    this.sort = this.known(params, 'sort', this.sorts)[0] ?? this.defaultSort;
    this.shownCount = Math.max(Number(params.get('shown')) || 0, PAGE_SIZE);
    this.apply();
  }

  /** Ignores the values that do not exist. */
  private known<T extends string>(params: ParamMap, name: string, values: T[]): T[] {
    const asked = (params.get(name) ?? '').split(',');
    return values.filter(value => asked.includes(value));
  }

  private writeAddress(): void {
    const { term, location, category, types, levels, modes, minSalary } = this.filters;
    const queryParams = {
      q: term.trim() || null,
      city: location.trim() || null,
      category: category === 'all' ? null : category,
      type: types.join() || null,
      level: levels.join() || null,
      mode: modes.join() || null,
      salary: minSalary || null,
      sort: this.sort === this.defaultSort ? null : this.sort,
      shown: this.shownCount === PAGE_SIZE ? null : this.shownCount
    };
    // Not a router navigation, which would scroll to the top after each click.
    this.location.replaceState(
      this.router.createUrlTree(['/jobs'], { queryParams }).toString(), '', this.location.getState()
    );
  }
}
