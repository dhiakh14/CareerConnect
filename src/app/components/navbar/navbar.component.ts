import { Location } from '@angular/common';
import { Component, HostListener } from '@angular/core';
import { Router } from '@angular/router';

import { JobCategory } from '../../models/career.models';
import { AuthService } from '../../services/auth.service';
import { LanguageService } from '../../services/language.service';
import { ThemeService } from '../../services/theme.service';

interface NavLink {
  label: string;
  path: string;
  fragment?: string;
  category?: JobCategory;
}

@Component({
  selector: 'app-navbar',
  templateUrl: './navbar.component.html',
  styleUrls: ['./navbar.component.css']
})
export class NavbarComponent {
  readonly links: NavLink[] = [
    { label: 'nav.home', path: '/' },
    { label: 'nav.jobs', path: '/jobs' },
    { label: 'nav.internships', path: '/jobs', category: 'internship' },
    { label: 'nav.training', path: '/', fragment: 'how-it-works' }
  ];

  menuOpen = false;

  constructor(
    public theme: ThemeService,
    public language: LanguageService,
    public auth: AuthService,
    private router: Router,
    private location: Location
  ) {}

  isActive(link: NavLink): boolean {
    // The search page changes the address itself, so the browser knows better than the router.
    const url = this.router.parseUrl(this.location.path(true));
    const page = url.root.children['primary']?.segments[0]?.path ?? '';
    const onInternships = url.queryParamMap.get('category') === 'internship';
    return link.path === `/${page}` &&
      (page === 'jobs'
        ? onInternships === (link.category === 'internship')
        : (url.fragment ?? undefined) === link.fragment);
  }

  logout(): void {
    this.auth.logout();
    this.menuOpen = false;
    this.router.navigateByUrl('/');
  }

  @HostListener('document:keydown.escape')
  closeMenu(): void {
    this.menuOpen = false;
  }
}
