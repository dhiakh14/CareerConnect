import { Component } from '@angular/core';
import { IsActiveMatchOptions } from '@angular/router';

import { AuthService } from '../../services/auth.service';

interface SidebarLink {
  label: string;
  path: string;
  fragment?: string;
  /** Drawing of the icon, on a 24 x 24 grid. */
  icon: string;
}

@Component({
  selector: 'app-dashboard',
  templateUrl: './dashboard.component.html',
  styleUrls: ['./dashboard.component.css']
})
export class DashboardComponent {
  readonly links: SidebarLink[] = [
    { label: 'overview', path: '/dashboard', icon: 'M4 4h7v7H4zM13 4h7v4h-7zM13 11h7v9h-7zM4 14h7v6H4z' },
    { label: 'findJobs', path: '/jobs', icon: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM20 20l-4-4' },
    { label: 'training', path: '/dashboard', fragment: 'training', icon: 'M12 5 2.5 9.5 12 14l9.5-4.5zM6.5 11.7V16c1.6 1.4 3.4 2 5.5 2s3.9-.6 5.5-2v-4.3M21.5 9.5V15' },
    { label: 'applications', path: '/dashboard/applications', icon: 'M4 8h16v11H4zM9 8V5h6v3M4 13h16' },
    { label: 'cv', path: '/dashboard/cv', icon: 'M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6' },
    { label: 'interview', path: '/dashboard', fragment: 'interview', icon: 'M4 5h16v11H11l-4.5 4v-4H4zM8.5 9h7M8.5 12h4' },
    { label: 'assistant', path: '/dashboard/assistant', icon: 'M12 3l2.2 6.3L20.5 12l-6.3 2.5L12 21l-2.2-6.5L3.5 12l6.3-2.7z' },
    { label: 'saved', path: '/dashboard/saved', icon: 'M12 20s-7.5-4.6-7.5-10.2A4.3 4.3 0 0 1 12 7.2a4.3 4.3 0 0 1 7.5 2.6C19.5 15.4 12 20 12 20z' },
    { label: 'profile', path: '/dashboard/profile', icon: 'M12 4a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM4.5 20a7.5 7.5 0 0 1 15 0' },
    { label: 'settings', path: '/dashboard/settings', icon: 'M4 7h9M17 7h3M4 17h3M11 17h9M15 5v4M9 15v4' }
  ];

  /** Two links lead to a section of the overview, so the section counts too. */
  readonly exactMatch: IsActiveMatchOptions = {
    paths: 'exact', queryParams: 'ignored', fragment: 'exact', matrixParams: 'ignored'
  };

  constructor(public auth: AuthService) {}
}
