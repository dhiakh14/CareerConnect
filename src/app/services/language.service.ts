import { Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable, catchError, of, tap } from 'rxjs';

import { Language } from '../models/career.models';

const STORAGE_KEY = 'careerconnect-language';

/** The language of the whole application. The texts are in src/assets/i18n. */
@Injectable({ providedIn: 'root' })
export class LanguageService {
  current: Language = localStorage.getItem(STORAGE_KEY) === 'en' ? 'en' : 'fr';

  constructor(private translate: TranslateService) {}

  /** Runs before the first page is shown, see app.module.ts. */
  init(): Observable<unknown> {
    return this.use(this.current);
  }

  toggle(): void {
    this.use(this.current === 'fr' ? 'en' : 'fr').subscribe();
  }

  private use(language: Language): Observable<unknown> {
    return this.translate.use(language).pipe(
      tap(() => {
        this.current = language;
        localStorage.setItem(STORAGE_KEY, language);
        document.documentElement.lang = language;
      }),
      catchError(error => {
        console.error(`Could not load the "${language}" translations`, error);
        return of(null);
      })
    );
  }
}
