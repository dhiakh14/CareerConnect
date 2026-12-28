import {
  Component, ElementRef, EventEmitter, Input, OnDestroy, OnInit, Output, ViewChild
} from '@angular/core';
import { Router } from '@angular/router';
import { Subscription } from 'rxjs';

import { Job, User } from '../../../../models/career.models';
import { AiService, AssistantLink, AssistantTab, ChatMessage } from '../../../../services/ai.service';
import { LanguageService } from '../../../../services/language.service';
import { MatchService } from '../../../../services/match.service';

const STORAGE_KEY = 'careerconnect-demo-chat';
/** The browser only keeps the end of a long conversation. */
const KEPT_MESSAGES = 40;

@Component({
  selector: 'app-assistant-chat',
  templateUrl: './assistant-chat.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './assistant-chat.component.css']
})
export class AssistantChatComponent implements OnInit, OnDestroy {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) jobs: Job[] = [];

  @Output() thinking = new EventEmitter<boolean>();
  @Output() tabOpened = new EventEmitter<AssistantTab>();

  @ViewChild('scroll') private scroll!: ElementRef<HTMLElement>;

  readonly ideas = ['offers', 'training', 'cv', 'letter', 'interview', 'applications'];

  messages: ChatMessage[] = [];
  question = '';
  waiting = false;
  failed = false;

  private subscription?: Subscription;

  constructor(
    public ai: AiService,
    private language: LanguageService,
    private matchService: MatchService,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.messages = this.read();
    if (this.messages.length) this.scrollDown();
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  send(text: string): void {
    const question = text.trim();
    if (!question || this.waiting) {
      return;
    }
    this.question = '';
    this.messages = [...this.messages, { role: 'user', text: question }];
    this.ask();
  }

  ask(): void {
    this.failed = false;
    this.setWaiting(true);
    this.scrollDown();
    this.subscription = this.ai.chat(this.messages, this.user, this.language.current).subscribe({
      next: answer => {
        this.messages = [...this.messages, answer];
        this.save();
        this.setWaiting(false);
        this.scrollDown();
      },
      error: () => {
        this.failed = true;
        this.setWaiting(false);
      }
    });
  }

  /** Enter sends the question, and Shift + Enter starts a new line. */
  onEnter(event: Event): void {
    if (!(event as KeyboardEvent).shiftKey) {
      event.preventDefault();
      this.send(this.question);
    }
  }

  clear(): void {
    this.subscription?.unsubscribe();
    this.setWaiting(false);
    this.failed = false;
    this.messages = [];
    this.save();
  }

  open({ tab, path }: AssistantLink): void {
    if (tab) {
      this.tabOpened.emit(tab);
    } else if (path) {
      this.router.navigateByUrl(path);
    }
  }

  jobsOf(message: ChatMessage): Job[] {
    return (message.jobIds ?? []).flatMap(id => this.jobs.find(job => job.id === id) ?? []);
  }

  score(job: Job): number {
    return this.matchService.rate([job], this.user.skills)[0].score;
  }

  private setWaiting(waiting: boolean): void {
    this.waiting = waiting;
    this.thinking.emit(waiting);
  }

  private scrollDown(): void {
    // After Angular has added the new message to the page.
    setTimeout(() => {
      const box = this.scroll.nativeElement;
      box.scrollTop = box.scrollHeight;
    });
  }

  private read(): ChatMessage[] {
    try {
      const all = JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}');
      return Array.isArray(all[this.user.id]) ? all[this.user.id] : [];
    } catch {
      return [];
    }
  }

  private save(): void {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ [this.user.id]: this.messages.slice(-KEPT_MESSAGES) }));
  }
}
