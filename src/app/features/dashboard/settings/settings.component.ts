import { Component } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { firstValueFrom } from 'rxjs';

import { Language, ReminderKind } from '../../../models/career.models';
import { ApplicationService } from '../../../services/application.service';
import { AuthService } from '../../../services/auth.service';
import { CvService } from '../../../services/cv.service';
import { isoDay, longDate } from '../../../services/job-dates';
import { JobService } from '../../../services/job.service';
import { LanguageService } from '../../../services/language.service';
import { ThemeService } from '../../../services/theme.service';
import { fieldError, passwordsMatch } from '../../auth/auth-validation';

const CHAT_KEY = 'careerconnect-demo-chat';

@Component({
  selector: 'app-settings',
  templateUrl: './settings.component.html',
  styleUrls: ['../dashboard-pages.css', '../dashboard-kit.css', './settings.component.css']
})
export class SettingsComponent {
  readonly fieldError = fieldError;
  readonly languages: { code: Language; name: string }[] = [{ code: 'fr', name: 'Français' }, { code: 'en', name: 'English' }];
  readonly reminders: ReminderKind[] = ['interview', 'deadline', 'followUp'];

  readonly form = this.fb.group({
    current: ['', Validators.required],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required]
  }, { validators: passwordsMatch });

  saving = false;
  passwordDone = false;
  confirming = false;
  deleting = false;
  /** Translation key. */
  dataError = '';

  constructor(
    public auth: AuthService,
    public theme: ThemeService,
    public language: LanguageService,
    private fb: NonNullableFormBuilder,
    private applications: ApplicationService,
    private cvService: CvService,
    private jobService: JobService,
    private router: Router
  ) {}

  /** The id of a demo account is the moment it was created. */
  get memberSince(): string {
    const days = Math.round((this.auth.user!.id - Date.now()) / 86_400_000);
    return longDate(isoDay(days), this.language.current);
  }

  setTheme(dark: boolean): void {
    if (this.theme.isDark !== dark) {
      this.theme.toggle();
    }
  }

  setLanguage(language: Language): void {
    if (this.language.current !== language) {
      this.language.toggle();
    }
  }

  isOn(kind: ReminderKind): boolean {
    return !this.auth.user?.mutedReminders?.includes(kind);
  }

  toggle(kind: ReminderKind): void {
    const muted = this.auth.user?.mutedReminders ?? [];
    this.auth.updateUser({
      mutedReminders: muted.includes(kind) ? muted.filter(other => other !== kind) : [...muted, kind]
    });
  }

  // Password

  get confirmError(): string | null {
    const { confirmPassword } = this.form.controls;
    return fieldError(confirmPassword) ??
      (confirmPassword.touched && this.form.hasError('mismatch') ? 'auth.errors.mismatch' : null);
  }

  changePassword(): void {
    this.passwordDone = false;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }
    const { current, password } = this.form.getRawValue();
    this.saving = true;
    this.auth.changePassword(current, password).subscribe(() => {
      this.saving = false;
      this.passwordDone = true;
      this.form.reset();
    });
  }

  // Data

  /** The profile, the applications and the list of CVs, in a file that a program can read. */
  async exportData(): Promise<void> {
    this.dataError = '';
    try {
      const [applications, cvs] = await Promise.all([
        firstValueFrom(this.applications.getApplications()), firstValueFrom(this.cvService.getCvs())
      ]);
      const data = {
        profile: this.auth.user,
        applications: applications.filter(({ example }) => !example),
        savedJobs: this.jobService.savedJobs,
        cvs: cvs.map(({ thumbnail, text, ...cv }) => cv)
      };
      const link = document.createElement('a');
      link.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
      link.download = `careerconnect-${isoDay()}.json`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
      this.dataError = 'cv.errors.storage';
    }
  }

  async deleteAccount(): Promise<void> {
    this.deleting = true;
    this.dataError = '';
    try {
      for (const cv of await firstValueFrom(this.cvService.getCvs())) {
        await firstValueFrom(this.cvService.remove(cv));
      }
      this.jobService.savedJobs.forEach(job => this.jobService.toggleSaved(job));
      this.applications.clear();
      localStorage.removeItem(CHAT_KEY);
      this.auth.deleteAccount();
      this.router.navigateByUrl('/');
    } catch {
      // The account stays, so that the candidate can try again.
      this.dataError = 'cv.errors.storage';
      this.deleting = false;
    }
  }
}
