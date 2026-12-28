import { Component, EventEmitter, Input, Output } from '@angular/core';

import { Cv, JobMatch, User } from '../../../models/career.models';
import { findLanguages, hasReadableText } from '../../../services/cv-content';
import { LanguageService } from '../../../services/language.service';

/** What the file shows about a point of the list. */
interface Finding {
  seen: boolean;
  key: string;
  values?: Record<string, string | number>;
}

/** The points of a good CV. The candidate ticks them, helped by what the file shows. */
@Component({
  selector: 'app-cv-checklist',
  templateUrl: './cv-checklist.component.html',
  styleUrls: ['../dashboard-pages.css', './cv-checklist.component.css']
})
export class CvChecklistComponent {
  @Input({ required: true }) user!: User;
  /** The main CV, when there is one. */
  @Input() cv?: Cv;
  /** The offer the candidate is preparing for. */
  @Input() target?: JobMatch;
  /** Shows a link to the CV page. */
  @Input() showLink = false;

  @Output() changed = new EventEmitter<Partial<User>>();

  readonly points = CV_POINTS;

  constructor(private language: LanguageService) {}

  isChecked(point: string): boolean {
    return !!this.user.cvChecks?.includes(point);
  }

  toggle(point: string): void {
    const checks = this.user.cvChecks ?? [];
    this.changed.emit({
      cvChecks: this.isChecked(point) ? checks.filter(other => other !== point) : [...checks, point]
    });
  }

  get score(): number {
    return cvScore(this.user);
  }

  /** Only three points can be read in the file. The others need the eyes of the candidate. */
  finding(point: string): Finding | null {
    if (!this.cv) {
      return null;
    }
    if (point === 'page') {
      const { pages } = this.cv;
      return pages === 1 ? { seen: true, key: 'seenPage' } : { seen: false, key: 'notPage', values: { count: pages } };
    }
    if (point === 'links' && (this.cv.hasLink || hasReadableText(this.cv))) {
      return { seen: this.cv.hasLink, key: this.cv.hasLink ? 'seenLinks' : 'notLinks' };
    }
    if (point === 'languages' && hasReadableText(this.cv)) {
      const languages = findLanguages(this.cv, this.language.current);
      return languages.length > 1
        ? { seen: true, key: 'seenLanguages', values: { list: languages.join(', ') } }
        : { seen: false, key: 'notLanguages' };
    }
    return null;
  }
}

const CV_POINTS = ['page', 'jobTitle', 'verbs', 'results', 'links', 'languages'];

/** Share of the checklist that is done, from 0 to 100. */
export function cvScore(user: User): number {
  return Math.round((CV_POINTS.filter(point => user.cvChecks?.includes(point)).length / CV_POINTS.length) * 100);
}
