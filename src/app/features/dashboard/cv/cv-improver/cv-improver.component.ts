import {
  Component, ElementRef, EventEmitter, Input, OnChanges, OnDestroy, OnInit, Output, SimpleChanges, ViewChild
} from '@angular/core';
import { Subject, Subscription, debounceTime, switchMap } from 'rxjs';

import { Cv, User } from '../../../../models/career.models';
import { BuiltCv, CvBuilderService } from '../../../../services/cv-builder.service';
import {
  ACTION_VERBS, CvDraft, DraftLine, DraftSection, Improvements, achievements, hasResult, improve, isLink,
  startsWithVerb, withVerb
} from '../../../../services/cv-draft';
import { profileLinks, spokenLanguages } from '../../../../services/cv-parser';
import { PdfService } from '../../../../services/pdf.service';
import { cvScore } from '../../cv-checklist/cv-checklist.component';

interface Status {
  ok: boolean;
  key: string;
  values?: Record<string, string | number>;
}

const LEVELS = {
  fr: ['Langue maternelle', 'Courant', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'],
  en: ['Native', 'Fluent', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1']
};
const USUAL_LANGUAGES = { fr: ['Arabe', 'Français', 'Anglais'], en: ['Arabic', 'French', 'English'] };
const PREVIEW_WIDTH = 1200;

/** Each ticked point changes the CV. The result is a new PDF, and the original file is never touched. */
@Component({
  selector: 'app-cv-improver',
  templateUrl: './cv-improver.component.html',
  styleUrls: ['../../dashboard-pages.css', './cv-improver.component.css']
})
export class CvImproverComponent implements OnInit, OnChanges, OnDestroy {
  @Input({ required: true }) user!: User;
  @Input({ required: true }) cv!: Cv;
  /** The content of the CV, read from the file. */
  @Input({ required: true }) source!: CvDraft;
  /** False when there is no room for one more version. */
  @Input() canSave = true;

  @Output() changed = new EventEmitter<Partial<User>>();
  /** The new CV, to keep as another version. */
  @Output() saved = new EventEmitter<File>();

  @ViewChild('preview', { static: true }) private preview!: ElementRef<HTMLElement>;

  readonly points = ['page', 'jobTitle', 'verbs', 'results', 'links', 'languages'];
  readonly linkFields = ['linkedin', 'github', 'portfolio'] as const;
  readonly linkExamples = { linkedin: 'linkedin.com/in/…', github: 'github.com/…', portfolio: 'mon-site.tn' };

  draft!: CvDraft;
  answers!: Improvements;
  status: Record<string, Status> = {};
  /** The lines that did not start with a verb when the CV was read. */
  verbLines: DraftLine[] = [];
  resultLines: DraftLine[] = [];
  built?: BuiltCv;
  building = true;
  failed = false;

  private readonly original = new Map<number, string>();
  private readonly changes = new Subject<void>();
  private subscription?: Subscription;
  private drawing = 0;

  constructor(private builder: CvBuilderService, private pdf: PdfService) {}

  ngOnInit(): void {
    this.subscription = this.changes.pipe(
      debounceTime(300),
      switchMap(() => this.builder.build(this.improved(), this.isTicked('page'))
        .catch(error => {
          console.error('The CV could not be written', error);
          return undefined;
        }))
    ).subscribe(built => {
      this.built = built;
      this.failed = !built;
      this.building = false;
      this.updateStatus();
      if (built) {
        this.draw(built.file);
      }
    });
    this.refresh();
  }

  ngOnChanges(changes: SimpleChanges): void {
    if (changes['source']) {
      this.start();
    }
    if (this.subscription) {
      this.refresh();
    }
  }

  ngOnDestroy(): void {
    this.subscription?.unsubscribe();
    this.drawing++;
  }

  // Checklist

  get score(): number {
    return cvScore(this.user);
  }

  /** The ticked points that still need something from the candidate. */
  get incomplete(): number {
    return this.points.filter(point => this.isTicked(point) && !this.status[point]?.ok).length;
  }

  isTicked(point: string): boolean {
    return !!this.user.cvChecks?.includes(point);
  }

  toggle(point: string): void {
    const checks = this.user.cvChecks ?? [];
    this.changed.emit({
      cvChecks: this.isTicked(point) ? checks.filter(other => other !== point) : [...checks, point]
    });
  }

  // Answers

  /** Called after each answer: the statuses change at once, and the PDF a moment later. */
  refresh(): void {
    this.building = true;
    this.updateStatus();
    this.changes.next();
  }

  get verbs(): string[] {
    return ACTION_VERBS[this.draft.language];
  }

  get levels(): string[] {
    return LEVELS[this.draft.language];
  }

  hasVerb(line: DraftLine): boolean {
    return startsWithVerb(line, this.draft.language);
  }

  addVerb(line: DraftLine, select: HTMLSelectElement): void {
    line.text = withVerb(line, select.value);
    select.value = '';
    this.refresh();
  }

  isChanged(line: DraftLine): boolean {
    return this.original.get(line.id) !== line.text;
  }

  restore(line: DraftLine): void {
    line.text = this.original.get(line.id) ?? line.text;
    this.refresh();
  }

  isWrongLink(link: string): boolean {
    return !!link.trim() && !isLink(link);
  }

  addLanguage(): void {
    this.answers.languages.push({ name: '', level: '' });
  }

  removeLanguage(index: number): void {
    this.answers.languages.splice(index, 1);
    this.refresh();
  }

  // Content

  removeLine(section: DraftSection, line: DraftLine): void {
    section.lines = section.lines.filter(other => other !== line);
    this.draft.sections = this.draft.sections.filter(({ lines }) => lines.length > 0);
    this.verbLines = this.verbLines.filter(other => other !== line);
    this.resultLines = this.resultLines.filter(other => other !== line);
    if (this.answers.resultLineId === line.id) {
      this.answers.resultLineId = this.resultLines[0]?.id ?? null;
    }
    this.refresh();
  }

  setContacts(text: string): void {
    this.draft.contacts = text.split('|').map(contact => contact.trim()).filter(Boolean);
    this.refresh();
  }

  trackById(_index: number, line: DraftLine): number {
    return line.id;
  }

  trackByIndex(index: number): number {
    return index;
  }

  // Result

  get fileName(): string {
    const suffix = this.draft.language === 'fr' ? '-ameliore' : '-improved';
    return `${this.cv.fileName.replace(/\.pdf$/i, '').replace(suffix, '')}${suffix}.pdf`;
  }

  download(): void {
    if (this.built) {
      const link = document.createElement('a');
      link.href = URL.createObjectURL(this.built.file);
      link.download = this.fileName;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    }
  }

  save(): void {
    if (this.built) {
      this.saved.emit(new File([this.built.file], this.fileName, { type: 'application/pdf' }));
    }
  }

  private start(): void {
    this.draft = structuredClone(this.source);
    this.original.clear();
    this.draft.sections.forEach(({ lines }) => lines.forEach(({ id, text }) => this.original.set(id, text)));

    const written = spokenLanguages(this.draft);
    this.resultLines = achievements(this.draft);
    this.verbLines = this.resultLines.filter(line => !this.hasVerb(line));
    this.answers = {
      jobTitle: this.draft.title || this.user.headline || '',
      links: profileLinks(this.draft),
      languages: written.length > 0 ? written : USUAL_LANGUAGES[this.draft.language].map(name => ({ name, level: '' })),
      resultLineId: this.resultLines[0]?.id ?? null,
      result: ''
    };
  }

  private improved(): CvDraft {
    return improve(this.draft, this.user.cvChecks ?? [], this.answers);
  }

  private updateStatus(): void {
    const cv = this.improved();
    const weak = achievements(cv).filter(line => !this.hasVerb(line)).length;
    const links = cv.contacts.filter(isLink).length;
    const languages = spokenLanguages(cv).filter(({ level }) => level);
    const pages = this.built?.pages ?? this.cv.pages;

    this.status = {
      page: { ok: pages === 1, key: pages === 1 ? 'pageOk' : 'pageNo', values: { count: pages } },
      jobTitle: cv.title ? { ok: true, key: 'titleOk', values: { title: cv.title } } : { ok: false, key: 'titleNo' },
      verbs: { ok: weak === 0, key: weak === 0 ? 'verbsOk' : 'verbsNo', values: { count: weak } },
      results: hasResult(cv) ? { ok: true, key: 'resultsOk' } : { ok: false, key: 'resultsNo' },
      links: links > 0 ? { ok: true, key: 'linksOk', values: { count: links } } : { ok: false, key: 'linksNo' },
      languages: languages.length > 0
        ? { ok: true, key: 'languagesOk', values: { list: languages.map(({ name }) => name).join(', ') } }
        : { ok: false, key: 'languagesNo' }
    };
  }

  /** Shows the pages of the new PDF, so that the preview is exactly the file. */
  private async draw(file: Blob): Promise<void> {
    const drawing = ++this.drawing;
    const pdf = await this.pdf.open(file);
    try {
      const pages: HTMLCanvasElement[] = [];
      for (let number = 1; number <= pdf.numPages; number++) {
        const canvas = document.createElement('canvas');
        await this.pdf.draw(await pdf.getPage(number), canvas, PREVIEW_WIDTH);
        pages.push(canvas);
      }
      if (drawing === this.drawing) {
        this.preview.nativeElement.replaceChildren(...pages);
      }
    } finally {
      await pdf.loadingTask.destroy();
    }
  }
}
