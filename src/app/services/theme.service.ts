import { Injectable } from '@angular/core';

const STORAGE_KEY = 'careerconnect-theme';

/** The light or dark theme of the whole application. The colors are in styles.css. */
@Injectable({ providedIn: 'root' })
export class ThemeService {
  isDark = localStorage.getItem(STORAGE_KEY) === 'dark';

  constructor() {
    this.apply();
  }

  toggle(): void {
    this.isDark = !this.isDark;
    localStorage.setItem(STORAGE_KEY, this.isDark ? 'dark' : 'light');
    this.apply();
  }

  private apply(): void {
    document.documentElement.classList.toggle('dark', this.isDark);
  }
}
