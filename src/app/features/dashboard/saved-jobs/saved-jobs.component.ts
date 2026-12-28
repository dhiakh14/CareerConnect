import { Component } from '@angular/core';

import { Job, JobMatch } from '../../../models/career.models';
import { AuthService } from '../../../services/auth.service';
import { JobService } from '../../../services/job.service';
import { MatchService } from '../../../services/match.service';

@Component({
  selector: 'app-saved-jobs',
  templateUrl: './saved-jobs.component.html',
  styleUrls: ['../dashboard-pages.css']
})
export class SavedJobsComponent {
  /** The saved jobs, with the score of this candidate. */
  matches: JobMatch[] = [];

  constructor(public auth: AuthService, private jobService: JobService, private matchService: MatchService) {
    this.refresh();
  }

  remove(job: Job): void {
    this.jobService.toggleSaved(job);
    this.refresh();
  }

  private refresh(): void {
    this.matches = this.matchService.rate(this.jobService.savedJobs, this.auth.user?.skills ?? []);
  }
}
