import { Component, ElementRef, OnDestroy, OnInit } from '@angular/core';
import { AbstractControl, FormArray, FormControl, NonNullableFormBuilder, ValidationErrors, Validators } from '@angular/forms';
import { TranslateService } from '@ngx-translate/core';
import { Subscription, debounceTime, finalize, merge, startWith } from 'rxjs';

import {
  Cv, Education, Experience, JobCategory, LanguageLevel, SpokenLanguageLevel, User, WorkMode
} from '../../../models/career.models';
import { HasUnsavedChanges } from '../../../guards/unsaved.guard';
import { AuthService } from '../../../services/auth.service';
import { findPhone } from '../../../services/cv-content';
import { isLink } from '../../../services/cv-draft';
import { CvReaderService } from '../../../services/cv-reader.service';
import { CvService } from '../../../services/cv.service';
import { JobService } from '../../../services/job.service';
import { MatchService } from '../../../services/match.service';
import { ProfilePart, missingParts, profileCompletion } from '../../../services/profile-completion';
import { readProfile } from './profile-import';

const PHOTO_SIZE = 360;
const MAX_PHOTO_BYTES = 8 * 1024 * 1024;
const MONTH = /^(19|20)\d\d-(0[1-9]|1[0-2])$/;
const PHONE = /^\+?[\d\s.()-]{8,20}$/;
const CARD_TEXTS = ['noHeadline', 'noSkills', 'languages', 'links', 'empty'] as const;

type CardTexts = Record<typeof CARD_TEXTS[number], string>;

/** The whole profile. The photo and the skills are saved at once, and the other fields with the button. */
@Component({
  selector: 'app-profile',
  templateUrl: './profile.component.html',
  styleUrls: ['../dashboard-pages.css', '../dashboard-kit.css', './profile.component.css']
})
export class ProfileComponent implements OnInit, OnDestroy, HasUnsavedChanges {
  readonly summaryLength = 600;
  readonly levels: LanguageLevel[] = ['native', 'C2', 'C1', 'B2', 'B1', 'A2', 'A1'];
  readonly goals: JobCategory[] = ['all', 'internship', 'fulltime'];
  readonly modes: WorkMode[] = ['onsite', 'hybrid', 'remote'];
  readonly linkFields = ['linkedin', 'github', 'portfolio'] as const;
  readonly linkExamples = { linkedin: 'linkedin.com/in/…', github: 'github.com/…', portfolio: 'mon-site.tn' };

  readonly form = this.fb.group({
    firstName: ['', [Validators.required, notBlank]],
    lastName: ['', [Validators.required, notBlank]],
    headline: [''],
    email: ['', [Validators.required, Validators.email, (field: AbstractControl) => this.emailFree(field)]],
    phone: ['', Validators.pattern(PHONE)],
    location: [''],
    summary: ['', Validators.maxLength(this.summaryLength)],
    links: this.fb.group({ linkedin: ['', link], github: ['', link], portfolio: ['', link] }),
    education: this.fb.array<ReturnType<ProfileComponent['educationGroup']>>([]),
    experience: this.fb.array<ReturnType<ProfileComponent['experienceGroup']>>([]),
    languages: this.fb.array<ReturnType<ProfileComponent['languageGroup']>>([]),
    goal: this.fb.control<JobCategory>('all'),
    workModes: this.fb.control<WorkMode[]>([])
  });

  /** The profile with the texts being typed, for the 3D card. */
  preview!: User;
  cardTexts!: CardTexts;
  suggestions: string[] = [];
  mainCv?: Cv;
  importing = false;
  /** Translation keys. */
  message = '';
  error = '';

  private subscription = new Subscription();

  constructor(
    public auth: AuthService,
    private fb: NonNullableFormBuilder,
    private jobService: JobService,
    private matchService: MatchService,
    private cvService: CvService,
    private reader: CvReaderService,
    private translate: TranslateService,
    private host: ElementRef<HTMLElement>
  ) {}

  ngOnInit(): void {
    this.fill(this.auth.user!);
    this.updateSkills();
    this.subscription.add(merge(
      this.form.valueChanges.pipe(debounceTime(200)),
      this.translate.onLangChange
    ).pipe(startWith(null)).subscribe(() => this.updateCard()));
    this.cvService.getCvs().subscribe({
      next: cvs => this.mainCv = cvs.find(({ isMain }) => isMain),
      error: () => {} // The profile also works without a CV.
    });
  }

  ngOnDestroy(): void {
    this.subscription.unsubscribe();
  }

  hasUnsavedChanges(): boolean {
    return this.form.dirty && !!this.auth.user;
  }

  // Progress

  get completion(): number {
    return profileCompletion(this.preview);
  }

  get missing(): ProfilePart[] {
    return missingParts(this.preview);
  }

  goTo(part: ProfilePart): void {
    const target = this.host.nativeElement.querySelector<HTMLElement>(`#profile-${part}`);
    target?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    target?.focus({ preventScroll: true });
  }

  // Fields

  /** Translation key of the message to show under a field, or null. */
  problem(field: AbstractControl): string | null {
    if (!field.touched || field.valid) {
      return null;
    }
    return field.hasError('required') || field.hasError('blank') ? 'auth.errors.required'
      : field.hasError('email') ? 'auth.errors.email'
      : field.hasError('taken') ? 'auth.errors.emailTaken'
      : field.hasError('link') ? 'cv.improve.wrongLink'
      : field.hasError('order') ? 'profile.errors.order'
      : 'profile.errors.format';
  }

  addEducation(value?: Education): void {
    this.form.controls.education.push(this.educationGroup(value));
  }

  addExperience(value?: Experience): void {
    this.form.controls.experience.push(this.experienceGroup(value));
  }

  addLanguage(value?: SpokenLanguageLevel): void {
    this.form.controls.languages.push(this.languageGroup(value));
  }

  remove(list: FormArray, index: number): void {
    list.removeAt(index);
    this.form.markAsDirty();
  }

  choose<T>(field: FormControl<T>, value: T): void {
    field.setValue(value);
    this.form.markAsDirty();
  }

  toggleMode(mode: WorkMode): void {
    const field = this.form.controls.workModes;
    this.choose(field, field.value.includes(mode) ? field.value.filter(other => other !== mode) : [...field.value, mode]);
  }

  // Saving

  save(): void {
    this.message = '';
    this.error = '';
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      this.error = 'profile.errors.invalid';
      // After Angular has marked the fields.
      setTimeout(() => this.host.nativeElement.querySelector<HTMLElement>('input.ng-invalid, textarea.ng-invalid')?.focus());
      return;
    }
    this.apply(this.values(), 'profile.saved');
    this.form.markAsPristine();
  }

  cancel(): void {
    this.fill(this.auth.user!);
    this.message = '';
    this.error = '';
  }

  /** The skills panel saves each change at once, like in the overview. */
  updateUser(changes: Partial<User>): void {
    this.auth.updateUser(changes);
    this.updateSkills();
    this.updateCard();
  }

  // Photo

  async onPhoto(input: HTMLInputElement): Promise<void> {
    const file = input.files?.[0];
    input.value = ''; // So that the same file can be chosen again.
    if (!file) {
      return;
    }
    this.message = '';
    this.error = '';
    if (!/^image\/(jpeg|png|webp)$/.test(file.type) || file.size > MAX_PHOTO_BYTES) {
      this.error = 'profile.errors.photo';
      return;
    }
    try {
      this.apply({ photo: await smallSquare(file) }, 'profile.photoSaved');
      this.updateCard();
    } catch {
      this.error = 'profile.errors.photo';
    }
  }

  removePhoto(): void {
    this.updateUser({ photo: undefined });
  }

  // CV

  /** Fills the empty fields only. Nothing is saved before the candidate checks. */
  importCv(cv: Cv): void {
    this.importing = true;
    this.message = '';
    this.error = '';
    this.reader.read(cv).pipe(finalize(() => this.importing = false)).subscribe({
      next: draft => {
        if (!draft) {
          this.error = 'assistant.analysis.errors.image';
          return;
        }
        const found = readProfile(draft);
        const { headline, phone, summary, links, education, experience, languages } = this.form.controls;
        let count = 0;
        const complete = (field: FormControl<string>, value?: string) => {
          if (!field.value && value) {
            field.setValue(value);
            field.markAsTouched();
            count++;
          }
        };
        complete(headline, found.headline);
        complete(phone, findPhone(cv));
        complete(summary, found.summary);
        this.linkFields.forEach(name => complete(links.controls[name], found.links?.[name]));
        if (education.length === 0) {
          found.education?.forEach(item => this.addEducation(item));
          count += education.length;
        }
        if (experience.length === 0) {
          found.experience?.forEach(item => this.addExperience(item));
          count += experience.length;
        }
        if (languages.length === 0) {
          found.languages?.forEach(item => this.addLanguage(item));
          count += languages.length;
        }
        if (count > 0) {
          this.form.markAsDirty();
          this.form.markAllAsTouched();
        }
        this.message = count > 0 ? 'profile.imported' : 'profile.importedNone';
      },
      error: () => this.error = 'cv.errors.unreadable'
    });
  }

  private fill(user: User): void {
    const { education, experience, languages } = this.form.controls;
    [education, experience, languages].forEach(list => list.clear());
    user.education?.forEach(item => this.addEducation(item));
    user.experience?.forEach(item => this.addExperience(item));
    user.languages?.forEach(item => this.addLanguage(item));
    this.form.patchValue({
      firstName: user.firstName, lastName: user.lastName, email: user.email,
      headline: user.headline ?? '', phone: user.phone ?? '', location: user.location ?? '', summary: user.summary ?? '',
      links: user.links ?? { linkedin: '', github: '', portfolio: '' },
      goal: user.goal ?? 'all', workModes: user.workModes ?? []
    });
    this.form.markAsPristine();
    this.form.markAsUntouched();
  }

  /** The browser refuses to save when its storage is full. */
  private apply(changes: Partial<User>, message: string): void {
    try {
      this.auth.updateUser(changes);
      this.message = message;
    } catch {
      this.error = 'profile.errors.storage';
    }
  }

  private values(): Partial<User> {
    const values = this.form.getRawValue();
    return {
      ...values,
      firstName: values.firstName.trim(), lastName: values.lastName.trim(), email: values.email.trim().toLowerCase(),
      headline: values.headline.trim(), phone: values.phone.trim(), location: values.location.trim(), summary: values.summary.trim(),
      links: { linkedin: values.links.linkedin.trim(), github: values.links.github.trim(), portfolio: values.links.portfolio.trim() }
    };
  }

  private updateCard(): void {
    // After a log out, the page is still there for a moment.
    if (this.auth.user) {
      this.preview = { ...this.auth.user, ...this.values() };
      this.cardTexts = Object.fromEntries(CARD_TEXTS.map(key => [key, this.translate.instant(`profile.card.${key}`)])) as CardTexts;
    }
  }

  private updateSkills(): void {
    this.jobService.search({ term: '', location: '', category: 'all' }).subscribe(jobs =>
      this.suggestions = this.matchService.suggestSkills(jobs, this.auth.user?.skills ?? []));
  }

  private emailFree({ value }: AbstractControl<string>): ValidationErrors | null {
    return this.auth.isEmailTaken(value) ? { taken: true } : null;
  }

  private educationGroup(value?: Education) {
    const limits = [Validators.min(1960), Validators.max(new Date().getFullYear() + 8)];
    return this.fb.group({
      degree: [value?.degree ?? '', [Validators.required, notBlank]],
      school: [value?.school ?? '', [Validators.required, notBlank]],
      startYear: this.fb.control<number | null>(value?.startYear ?? null, limits),
      endYear: this.fb.control<number | null>(value?.endYear ?? null, limits)
    }, { validators: inOrder('startYear', 'endYear') });
  }

  private experienceGroup(value?: Experience) {
    return this.fb.group({
      title: [value?.title ?? '', [Validators.required, notBlank]],
      company: [value?.company ?? '', [Validators.required, notBlank]],
      start: [value?.start ?? '', [Validators.required, Validators.pattern(MONTH)]],
      end: [value?.end ?? '', Validators.pattern(MONTH)],
      description: [value?.description ?? '']
    }, { validators: inOrder('start', 'end') });
  }

  private languageGroup(value?: SpokenLanguageLevel) {
    return this.fb.group({
      name: [value?.name ?? '', [Validators.required, notBlank]],
      level: this.fb.control<LanguageLevel>(value?.level ?? 'B1')
    });
  }
}

function notBlank({ value }: AbstractControl<string>): ValidationErrors | null {
  return value && !value.trim() ? { blank: true } : null;
}

function link({ value }: AbstractControl<string>): ValidationErrors | null {
  return !value.trim() || isLink(value) ? null : { link: true };
}

/** Group validator: the end cannot be before the start. */
function inOrder(start: string, end: string) {
  return (group: AbstractControl): ValidationErrors | null => {
    const [from, to] = [group.get(start)?.value, group.get(end)?.value];
    return from && to && to < from ? { order: true } : null;
  };
}

/** Keeps the middle of the picture, small enough for the storage of the browser. */
async function smallSquare(file: File): Promise<string> {
  const image = await createImageBitmap(file);
  const side = Math.min(image.width, image.height);
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = PHOTO_SIZE;
  const context = canvas.getContext('2d')!;
  context.fillStyle = '#fff';
  context.fillRect(0, 0, PHOTO_SIZE, PHOTO_SIZE);
  // Faces are more often in the upper part of a photo.
  context.drawImage(image, (image.width - side) / 2, (image.height - side) / 3, side, side, 0, 0, PHOTO_SIZE, PHOTO_SIZE);
  image.close();
  return canvas.toDataURL('image/jpeg', 0.85);
}
