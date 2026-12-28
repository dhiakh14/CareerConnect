import { Location } from '@angular/common';
import { AfterViewInit, Component, ElementRef, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { ActivatedRoute, Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Cv, Job, User } from '../../../models/career.models';
import { AiService, AssistantTab } from '../../../services/ai.service';
import { AuthService } from '../../../services/auth.service';
import { CvService } from '../../../services/cv.service';
import { JobService } from '../../../services/job.service';

interface Tab {
  id: AssistantTab;
  /** Drawing of the icon, on a 24 x 24 grid. */
  icon: string;
}

/** The AI career assistant. An address such as ?tab=analysis&job=3 opens a tool with an offer. */
@Component({
  selector: 'app-assistant',
  templateUrl: './assistant.component.html',
  styleUrls: ['../dashboard-pages.css', '../dashboard-kit.css', './assistant.component.css']
})
export class AssistantComponent implements OnInit, AfterViewInit, OnDestroy {
  readonly tabs: Tab[] = [
    { id: 'chat', icon: 'M4 5h16v11H11l-4.5 4v-4H4zM8.5 9h7M8.5 12h4' },
    { id: 'analysis', icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4M8 11l2.2 2.2L14.5 9' },
    { id: 'rewrite', icon: 'M4 20l1-4L16 5l3 3L8 19zM14 7l3 3M13 20h7' },
    { id: 'recommendations', icon: 'M12 3l2.2 6.3L20.5 12l-6.3 2.5L12 21l-2.2-6.5L3.5 12l6.3-2.7z' },
    { id: 'interview', icon: 'M12 3a3 3 0 0 0-3 3v5a3 3 0 0 0 6 0V6a3 3 0 0 0-3-3zM6 11a6 6 0 0 0 12 0M12 17v4' }
  ];

  @ViewChild('tools') private tools!: ElementRef<HTMLElement>;

  tab: AssistantTab = 'chat';
  /** A tool keeps its content when the candidate goes to another one. */
  readonly visited = new Set<AssistantTab>();
  jobs: Job[] = [];
  /** Undefined until they are loaded. */
  cvs?: Cv[];
  /** The offer chosen by the address or by another tool. */
  jobId?: number;
  cvId?: number;
  thinking = false;

  private subscription?: Subscription;

  constructor(
    public auth: AuthService,
    public ai: AiService,
    private cvService: CvService,
    private jobService: JobService,
    private route: ActivatedRoute,
    private router: Router,
    private location: Location
  ) {}

  ngOnInit(): void {
    this.jobService.search({ term: '', location: '', category: 'all' }).subscribe(jobs => this.jobs = jobs);
    this.loadCvs();
    this.subscription = this.route.queryParamMap.subscribe(params => {
      const tab = this.tabs.find(({ id }) => id === params.get('tab'))?.id;
      this.jobId = Number(params.get('job')) || undefined;
      this.cvId = Number(params.get('cv')) || undefined;
      this.show(tab ?? 'chat');
    });
  }

  ngAfterViewInit(): void {
    if (this.route.snapshot.queryParamMap.has('tab')) {
      // After the router, which always goes to the top of a new page.
      setTimeout(() => {
        // Ends the router's smooth scroll first, or it would carry on to the top.
        window.scrollTo({ top: 0, behavior: 'instant' });
        this.tools.nativeElement.scrollIntoView({ block: 'start' });
      }, 60);
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  open(tab: AssistantTab, jobId = this.jobId): void {
    this.jobId = jobId;
    this.show(tab);
    // Changes the address without going back to the top of the page.
    this.location.replaceState(this.router.createUrlTree([], {
      relativeTo: this.route, queryParams: { tab, job: jobId }
    }).toString());
  }

  update(changes: Partial<User>): void {
    this.auth.updateUser(changes);
  }

  loadCvs(): void {
    this.cvService.getCvs().subscribe({ next: cvs => this.cvs = cvs, error: () => this.cvs = [] });
  }

  private show(tab: AssistantTab): void {
    this.tab = tab;
    this.visited.add(tab);
  }
}
