import { Component, OnInit } from '@angular/core';
import { Router } from '@angular/router';

import { JobCategory, JobMatch } from '../../../../models/career.models';
import { AuthService } from '../../../../services/auth.service';
import { JobService } from '../../../../services/job.service';
import { MatchService } from '../../../../services/match.service';

/** The homepage shows a few offers. The search page shows them all. */
const FEATURED_COUNT = 6;

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrls: ['./home.component.css']
})
export class HomeComponent implements OnInit {
  searchTerm = '';
  selectedLocation = '';
  activeCategory: JobCategory = 'all';
  matches: JobMatch[] = [];

  constructor(
    public jobService: JobService,
    private auth: AuthService,
    private matchService: MatchService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.setCategory('all');
  }

  get hasSkills(): boolean {
    return !!this.auth.user?.skills.length;
  }

  /** Opens the search page with what the visitor typed. */
  search(): void {
    this.router.navigate(['/jobs'], {
      queryParams: { q: this.searchTerm.trim() || null, city: this.selectedLocation.trim() || null }
    });
  }

  setCategory(category: JobCategory): void {
    this.activeCategory = category;
    this.jobService.search({ term: '', location: '', category }).subscribe(jobs => {
      this.matches = this.matchService.rate(jobs, this.auth.user?.skills ?? []).slice(0, FEATURED_COUNT);
    });
  }

  scrollToJobs(): void {
    document.getElementById('opportunities')?.scrollIntoView();
  }
}
