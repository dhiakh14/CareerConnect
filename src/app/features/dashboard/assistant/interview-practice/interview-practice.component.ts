import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { Subscription } from 'rxjs';

import { Job, User } from '../../../../models/career.models';
import { AiService, AnswerReview, InterviewQuestion } from '../../../../services/ai.service';

interface Step {
  question: InterviewQuestion;
  answer: string;
  review?: AnswerReview;
}

const GENERAL_QUESTIONS = ['introduce', 'why', 'project', 'weakness'];

/** A practice interview for an offer: one question at a time, with a comment on each answer. */
@Component({
  selector: 'app-interview-practice',
  templateUrl: './interview-practice.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './interview-practice.component.css']
})
export class InterviewPracticeComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) jobs: Job[] = [];
  @Input() jobId?: number;

  @Output() thinking = new EventEmitter<boolean>();
  @Output() changed = new EventEmitter<Partial<User>>();

  chosenJob?: Job;
  /** Empty before the start. */
  steps: Step[] = [];
  position = 0;
  finished = false;
  waiting = false;
  failed = false;
  /** Seconds spent on the question. */
  seconds = 0;

  private timer = 0;
  private subscription?: Subscription;

  constructor(public ai: AiService) {}

  ngOnChanges(changes: SimpleChanges): void {
    const job = this.jobs.find(({ id }) => id === this.jobId);
    // Another offer never stops an interview that has started.
    if (this.steps.length === 0 && (changes['jobId'] || !this.chosenJob)) {
      this.chosenJob = job ?? this.chosenJob ?? this.jobs[0];
    }
  }

  ngOnDestroy(): void {
    this.stop();
  }

  get step(): Step {
    return this.steps[this.position];
  }

  get average(): number {
    const scores = this.steps.flatMap(({ review }) => review?.score ?? []);
    return scores.length ? Math.round(scores.reduce((sum, score) => sum + score, 0) / scores.length) : 0;
  }

  get clock(): string {
    return `${Math.floor(this.seconds / 60)}:${String(this.seconds % 60).padStart(2, '0')}`;
  }

  start(): void {
    const { tags } = this.chosenJob!;
    // Same ids as the cards of the overview, so that both pages show the same progress.
    const questions = [
      { id: 'introduce', key: 'introduce' },
      ...tags.map(skill => ({ id: `skill-${skill}`, key: 'skill', skill })),
      ...GENERAL_QUESTIONS.slice(1).map(key => ({ id: key, key }))
    ];
    this.steps = questions.map(question => ({ question, answer: '' }));
    this.finished = false;
    this.show(0);
  }

  check(): void {
    const { step } = this;
    clearInterval(this.timer);
    this.failed = false;
    this.setWaiting(true);
    this.subscription = this.ai.reviewAnswer(step.question, step.answer).subscribe({
      next: review => {
        step.review = review;
        this.setWaiting(false);
        const practised = this.user.practisedQuestions ?? [];
        if (!practised.includes(step.question.id)) {
          this.changed.emit({ practisedQuestions: [...practised, step.question.id] });
        }
      },
      error: () => {
        this.failed = true;
        this.setWaiting(false);
      }
    });
  }

  /** Keeps the text, so that the candidate can make it better. */
  retry(): void {
    this.step.review = undefined;
    this.startTimer();
  }

  next(): void {
    if (this.position + 1 < this.steps.length) {
      this.show(this.position + 1);
    } else {
      this.stop();
      this.finished = true;
    }
  }

  quit(): void {
    this.stop();
    this.steps = [];
    this.finished = false;
  }

  private show(position: number): void {
    this.stop();
    this.position = position;
    this.startTimer();
  }

  private startTimer(): void {
    clearInterval(this.timer);
    this.seconds = 0;
    this.timer = window.setInterval(() => this.seconds++, 1000);
  }

  private stop(): void {
    clearInterval(this.timer);
    this.subscription?.unsubscribe();
    if (this.waiting) {
      this.setWaiting(false);
    }
  }

  private setWaiting(waiting: boolean): void {
    this.waiting = waiting;
    this.thinking.emit(waiting);
  }
}
