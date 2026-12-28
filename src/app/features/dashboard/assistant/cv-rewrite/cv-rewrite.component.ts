import { Component, EventEmitter, Input, OnChanges, OnDestroy, Output, SimpleChanges } from '@angular/core';
import { Subscription, finalize, firstValueFrom, map, switchMap } from 'rxjs';

import { Cv, Job, User } from '../../../../models/career.models';
import { AiService, Suggestion } from '../../../../services/ai.service';
import { BuiltCv, CvBuilderService } from '../../../../services/cv-builder.service';
import { hasReadableText } from '../../../../services/cv-content';
import { CvDraft, DraftSection } from '../../../../services/cv-draft';
import { CvReaderService } from '../../../../services/cv-reader.service';
import { CvService, MAX_CV_COUNT } from '../../../../services/cv.service';

interface Proposal extends Suggestion {
  state: 'waiting' | 'accepted' | 'refused';
  /** The text the candidate can change before accepting it. */
  text: string;
}

const TITLES = { fr: { profile: 'Profil', skills: 'Compétences' }, en: { profile: 'Profile', skills: 'Skills' } };

/** Better wordings for a CV. Only the accepted ones go into the new PDF, and the original file never changes. */
@Component({
  selector: 'app-cv-rewrite',
  templateUrl: './cv-rewrite.component.html',
  styleUrls: ['../../dashboard-pages.css', '../../dashboard-kit.css', './cv-rewrite.component.css']
})
export class CvRewriteComponent implements OnChanges, OnDestroy {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) jobs: Job[] = [];
  @Input({ required: true }) cvs: Cv[] = [];
  @Input() jobId?: number;
  @Input() cvId?: number;

  @Output() thinking = new EventEmitter<boolean>();
  /** A new version of the CV was kept. */
  @Output() saved = new EventEmitter<void>();

  chosenCv?: Cv;
  chosenJob?: Job;
  running = false;
  building = false;
  /** Translation keys. */
  error = '';
  message = '';
  proposals?: Proposal[];

  private draft?: CvDraft;
  /** The CV of the proposals shown now. */
  private source?: Cv;
  private subscription?: Subscription;

  constructor(
    public ai: AiService,
    private reader: CvReaderService,
    private builder: CvBuilderService,
    private cvService: CvService
  ) {}

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['jobId'] && this.jobId) {
      this.chosenJob = this.jobs.find(({ id }) => id === this.jobId);
    }
    if (changes['cvs'] || changes['cvId']) {
      this.chosenCv = this.cvs.find(({ id }) => id === (this.chosenCv?.id ?? this.cvId)) ??
        this.cvs.find(({ isMain }) => isMain);
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
  }

  get accepted(): number {
    return this.proposals?.filter(({ state }) => state === 'accepted').length ?? 0;
  }

  get isFull(): boolean {
    return this.cvs.length >= MAX_CV_COUNT;
  }

  run(): void {
    const cv = this.chosenCv;
    this.error = '';
    this.message = '';
    if (!cv || !hasReadableText(cv)) {
      this.error = 'assistant.analysis.errors.image';
      return;
    }
    this.running = true;
    this.thinking.emit(true);
    this.subscription = this.reader.read(cv).pipe(
      switchMap(draft => this.ai.rewrite(draft!, this.user, this.chosenJob).pipe(map(list => ({ draft, list })))),
      finalize(() => {
        this.running = false;
        this.thinking.emit(false);
      })
    ).subscribe({
      next: ({ draft, list }) => {
        this.draft = draft;
        this.source = cv;
        this.proposals = list.map(item => ({ ...item, state: 'waiting', text: item.after }));
      },
      error: () => this.error = 'cv.errors.unreadable'
    });
  }

  decide(proposal: Proposal, state: Proposal['state']): void {
    proposal.state = state;
    this.message = '';
  }

  acceptAll(): void {
    this.proposals?.filter(({ state, text }) => state === 'waiting' && text.trim())
      .forEach(proposal => this.decide(proposal, 'accepted'));
  }

  async download(): Promise<void> {
    const built = await this.build();
    if (built) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(built.file);
      link.download = this.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      this.message = 'assistant.rewrite.downloaded';
    }
  }

  async keep(): Promise<void> {
    const built = await this.build();
    if (!built) {
      return;
    }
    try {
      await firstValueFrom(this.cvService.add(new File([built.file], this.fileName, { type: 'application/pdf' })));
      this.message = 'assistant.rewrite.kept';
      this.saved.emit();
    } catch (error) {
      this.error = (error as Error).message;
    }
  }

  trackById(_index: number, proposal: Proposal): string {
    return proposal.id;
  }

  private get fileName(): string {
    const suffix = this.draft?.language === 'en' ? '-rewritten' : '-reformule';
    return `${this.source!.fileName.replace(/\.pdf$/i, '').replace(suffix, '')}${suffix}.pdf`;
  }

  private async build(): Promise<BuiltCv | undefined> {
    this.error = '';
    this.message = '';
    this.building = true;
    try {
      return await this.builder.build(this.rewritten(), this.source!.pages === 1);
    } catch (error) {
      console.error('The CV could not be written', error);
      this.error = 'cv.improve.failed';
      return undefined;
    } finally {
      this.building = false;
    }
  }

  /** The CV with the accepted proposals. */
  private rewritten(): CvDraft {
    const draft = structuredClone(this.draft!);
    const lines = draft.sections.flatMap(section => section.lines);
    // New lines first, then the results that go at the end of them.
    const accepted = this.proposals!
      .filter(({ state, text }) => state === 'accepted' && text.trim())
      .sort((a, b) => Number(a.kind === 'result') - Number(b.kind === 'result'));

    for (const { kind, lineId, text } of accepted) {
      const line = lines.find(({ id }) => id === lineId);
      if (kind === 'line' && line) {
        line.text = text.trim();
      } else if (kind === 'result' && line) {
        line.text = `${line.text.replace(/[.\s]+$/, '')} – ${text.trim()}`;
      } else if (kind === 'summary') {
        this.section(draft, 'profile').lines = [{ id: -1, kind: 'text', text: text.trim() }];
      } else if (kind === 'skills') {
        this.section(draft, 'skills').lines.push({ id: -2, kind: 'text', text: text.trim() });
      }
    }
    return draft;
  }

  /** The section of the CV, added when it does not exist: the profile first, and the skills last. */
  private section(draft: CvDraft, kind: 'profile' | 'skills'): DraftSection {
    let section = draft.sections.find(item => item.kind === kind);
    if (!section) {
      section = { kind, title: TITLES[draft.language][kind], lines: [] };
      draft.sections = kind === 'profile' ? [section, ...draft.sections] : [...draft.sections, section];
    }
    return section;
  }
}
