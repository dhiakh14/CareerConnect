import { Component, EventEmitter, Input, OnChanges, OnInit, Output, SimpleChanges } from '@angular/core';

import { Cv, JobMatch, User } from '../../../models/career.models';
import { CvService } from '../../../services/cv.service';

interface Question {
  id: string;
  /** Translation key of the question and of its advice. */
  key: string;
  skill?: string;
}

const GENERAL_QUESTIONS = ['introduce', 'why', 'project', 'weakness', 'ask'];

/** A CV checklist and interview questions, both adapted to the chosen offer. */
@Component({
  selector: 'app-preparation-panel',
  templateUrl: './preparation-panel.component.html',
  styleUrls: ['../dashboard-pages.css', './preparation-panel.component.css']
})
export class PreparationPanelComponent implements OnChanges, OnInit {
  @Input({ required: true }) user!: User;
  @Input() target?: JobMatch;

  @Output() changed = new EventEmitter<Partial<User>>();

  mainCv?: Cv;

  questions: Question[] = [];
  position = 0;
  flipped = false;

  constructor(private cvService: CvService) {}

  ngOnInit(): void {
    this.cvService.getCvs().subscribe({
      next: cvs => this.mainCv = cvs.find(cv => cv.isMain),
      error: () => {} // The checklist also works without a file.
    });
  }

  ngOnChanges(changes: SimpleChanges): void {
    // Another offer brings other questions.
    if (changes['target'] && changes['target'].previousValue?.job.id !== this.target?.job.id) {
      this.questions = [
        ...(this.target?.job.tags ?? []).map(skill => ({ id: `skill-${skill}`, key: 'skill', skill })),
        ...GENERAL_QUESTIONS.map(id => ({ id, key: id }))
      ];
      this.position = 0;
      this.flipped = false;
    }
  }

  // Interview

  get question(): Question {
    return this.questions[this.position];
  }

  isPractised(question: Question): boolean {
    return !!this.user.practisedQuestions?.includes(question.id);
  }

  get practisedCount(): number {
    return this.questions.filter(question => this.isPractised(question)).length;
  }

  togglePractised(): void {
    this.changed.emit({ practisedQuestions: this.toggle(this.user.practisedQuestions, this.question.id) });
  }

  show(position: number): void {
    this.position = position % this.questions.length;
    this.flipped = false;
  }

  private toggle(list: string[] = [], value: string): string[] {
    return list.includes(value) ? list.filter(other => other !== value) : [...list, value];
  }
}
