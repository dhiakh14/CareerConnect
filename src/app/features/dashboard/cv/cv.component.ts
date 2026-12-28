import { Component, OnDestroy, OnInit } from '@angular/core';
import { Observable, Subscription, finalize, switchMap } from 'rxjs';

import { Cv, Skill, User } from '../../../models/career.models';
import { AuthService } from '../../../services/auth.service';
import { findEmail, findPhone, hasReadableText, mentions } from '../../../services/cv-content';
import { CvDraft } from '../../../services/cv-draft';
import { SkillGroup, extractSkills, parseCv } from '../../../services/cv-parser';
import { CvService, MAX_CV_BYTES, MAX_CV_COUNT } from '../../../services/cv.service';
import { longDate } from '../../../services/job-dates';
import { JobService } from '../../../services/job.service';
import { LanguageService } from '../../../services/language.service';
import { MatchService } from '../../../services/match.service';
import { PdfService } from '../../../services/pdf.service';
import { cvScore } from '../cv-checklist/cv-checklist.component';

/** What the text of the chosen CV shows. */
interface Content {
  readable: boolean;
  email?: string;
  phone?: string;
  /** The skills of the profile, written in the CV or not. */
  found: string[];
  absent: string[];
}

@Component({
  selector: 'app-cv',
  templateUrl: './cv.component.html',
  styleUrls: ['../dashboard-pages.css', './cv.component.css']
})
export class CvComponent implements OnInit, OnDestroy {
  readonly maxCount = MAX_CV_COUNT;
  readonly longDate = longDate;
  readonly score = cvScore;

  cvs: Cv[] = [];
  /** The version shown in front, and read by the page. */
  chosen?: Cv;
  content?: Content;
  /** The parts of the chosen CV. Undefined when the file has no text. */
  draft?: CvDraft;
  skillGroups: SkillGroup[] = [];

  loaded = false;
  busy = false;
  dragging = false;
  /** Translation keys. */
  error = '';
  message = '';

  previewed?: Cv;
  /** The version that waits for a confirmation before it is deleted. */
  deleting?: Cv;

  private replacing?: Cv;
  private reading?: Subscription;

  constructor(
    public auth: AuthService,
    public language: LanguageService,
    private cvService: CvService,
    private jobService: JobService,
    private matchService: MatchService,
    private pdfService: PdfService
  ) {}

  ngOnInit(): void {
    this.refresh();
  }

  ngOnDestroy(): void {
    this.reading?.unsubscribe();
  }

  get main(): Cv | undefined {
    return this.cvs.find(cv => cv.isMain);
  }

  get isFull(): boolean {
    return this.cvs.length >= MAX_CV_COUNT;
  }

  get maxSize(): string {
    return this.size(MAX_CV_BYTES);
  }

  /** For example "82 ko" or "1.4 MB". */
  size(bytes: number): string {
    const large = bytes >= 1024 * 1024;
    return new Intl.NumberFormat(this.language.current, {
      style: 'unit',
      unit: large ? 'megabyte' : 'kilobyte',
      maximumFractionDigits: large ? 1 : 0
    }).format(Math.max(1, bytes / (large ? 1024 * 1024 : 1024)));
  }

  // Choosing a file

  onDrag(event: DragEvent, dragging: boolean): void {
    // Without this, the browser would open the file instead of giving it to the page.
    event.preventDefault();
    this.dragging = dragging;
  }

  onDrop(event: DragEvent): void {
    this.onDrag(event, false);
    const files = event.dataTransfer?.files;
    if (this.busy || this.isFull || !files?.length) {
      return;
    }
    if (files.length > 1) {
      this.fail('cv.errors.one');
      return;
    }
    this.add(files[0]);
  }

  onFile(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = ''; // So that the same file can be chosen again.
    if (file) {
      this.add(file);
    }
  }

  askReplacement(cv: Cv, input: HTMLInputElement): void {
    this.replacing = cv;
    input.click();
  }

  onReplacement(input: HTMLInputElement): void {
    const file = input.files?.[0];
    input.value = '';
    if (file && this.replacing) {
      this.save(this.cvService.replace(this.replacing, file), 'cv.messages.replaced', this.replacing.id);
    }
  }

  // Versions

  choose(id: number): void {
    this.show(this.cvs.find(cv => cv.id === id));
  }

  rename(cv: Cv, input: HTMLInputElement): void {
    const name = input.value.trim();
    input.value = name || cv.name;
    if (name && name !== cv.name) {
      this.save(this.cvService.rename(cv, name), '', this.chosen?.id);
    }
  }

  setMain(cv: Cv): void {
    this.save(this.cvService.setMain(cv), 'cv.messages.main', cv.id);
  }

  remove(cv: Cv): void {
    this.save(this.cvService.remove(cv), 'cv.messages.deleted', this.chosen?.id);
  }

  download(cv: Cv): void {
    this.cvService.getFile(cv).subscribe({
      next: file => {
        const link = document.createElement('a');
        link.href = URL.createObjectURL(file);
        link.download = cv.fileName;
        link.click();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
      },
      error: (error: Error) => this.fail(error.message)
    });
  }

  trackById(_index: number, cv: Cv): number {
    return cv.id;
  }

  // Profile

  updateUser(changes: Partial<User>): void {
    this.auth.updateUser(changes);
    this.updateContent();
  }

  /** Without a level in the CV, a skill starts at the middle one. */
  addSkills(skills: Skill[]): void {
    const added = skills.map(({ name, level }) => ({ name, level: level ?? 'intermediate' as const }));
    this.updateUser({ skills: [...(this.auth.user?.skills ?? []), ...added] });
  }

  addImproved(file: File): void {
    this.add(file);
    // The message and the new version are at the top of the page.
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  private add(file: File): void {
    this.save(this.cvService.add(file), 'cv.messages.added');
  }

  /** Runs a change, then shows the new list with this version in front. A new CV is always in front. */
  private save(change: Observable<Cv | void>, message: string, chosenId?: number): void {
    this.busy = true;
    this.error = '';
    this.message = '';
    this.deleting = undefined;
    change.pipe(finalize(() => this.busy = false)).subscribe({
      next: added => {
        this.message = message;
        this.refresh(added?.id ?? chosenId);
      },
      error: (error: Error) => this.fail(error.message)
    });
  }

  private refresh(chosenId?: number): void {
    this.cvService.getCvs().subscribe({
      next: cvs => {
        this.cvs = cvs;
        this.show(cvs.find(({ id }) => id === chosenId) ?? this.main);
        this.loaded = true;
      },
      error: (error: Error) => {
        this.loaded = true;
        this.fail(error.message);
      }
    });
  }

  private fail(error: string): void {
    this.message = '';
    this.error = error;
  }

  private show(cv?: Cv): void {
    // After a new name or another main CV, the file is still the same.
    const sameFile = !!cv && cv.id === this.chosen?.id && cv.thumbnail === this.chosen.thumbnail && cv.text === this.chosen.text;
    this.chosen = cv;
    this.updateContent();
    if (sameFile) {
      return;
    }
    this.reading?.unsubscribe();
    this.draft = undefined;
    this.skillGroups = [];
    if (cv && hasReadableText(cv)) {
      this.reading = this.cvService.getFile(cv).pipe(
        switchMap(file => this.pdfService.readLayout(file))
      ).subscribe({
        next: ({ pages, urls }) => {
          this.draft = parseCv(pages, urls);
          this.skillGroups = this.findSkills(cv, this.draft);
        },
        error: () => this.fail('cv.errors.unreadable')
      });
    }
  }

  /** The skills section of the CV, then the skills of the offers that are written elsewhere in it. */
  private findSkills(cv: Cv, draft: CvDraft): SkillGroup[] {
    const requested = this.requestedSkills();
    const groups = extractSkills(draft).map(({ category, skills }) => ({
      category,
      // Same spelling as the offers, so that the scores count the skill.
      skills: skills.map(skill => ({
        ...skill, name: requested.find(name => name.toLowerCase() === skill.name.toLowerCase()) ?? skill.name
      }))
    }));
    const listed = groups.flatMap(({ skills }) => skills.map(({ name }) => name));
    const others = requested.filter(name => !listed.includes(name) && mentions(cv, name));
    return others.length > 0
      ? [...groups, { category: '', elsewhere: true, skills: others.map(name => ({ name })) }]
      : groups;
  }

  private requestedSkills(): string[] {
    let names: string[] = [];
    this.jobService.search({ term: '', location: '', category: 'all' })
      .subscribe(jobs => names = this.matchService.suggestSkills(jobs, []));
    return names;
  }

  private updateContent(): void {
    const cv = this.chosen;
    this.content = undefined;
    if (!cv) {
      return;
    }
    const skills = this.auth.user?.skills ?? [];
    const names = skills.map(({ name }) => name);
    this.content = {
      readable: hasReadableText(cv),
      email: findEmail(cv),
      phone: findPhone(cv),
      found: names.filter(name => mentions(cv, name)),
      absent: names.filter(name => !mentions(cv, name))
    };
  }
}
