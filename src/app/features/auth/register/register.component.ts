import { Component } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../../services/auth.service';
import { fieldError, passwordsMatch } from '../auth-validation';

@Component({
  selector: 'app-register',
  templateUrl: './register.component.html',
  styleUrls: ['../auth.css']
})
export class RegisterComponent {
  readonly fieldError = fieldError;
  readonly form = this.fb.group({
    firstName: ['', Validators.required],
    lastName: ['', Validators.required],
    email: ['', [Validators.required, Validators.email]],
    password: ['', [Validators.required, Validators.minLength(8)]],
    confirmPassword: ['', Validators.required],
    terms: [false, Validators.requiredTrue]
  }, { validators: passwordsMatch });

  loading = false;
  serverError: string | null = null;

  constructor(private fb: NonNullableFormBuilder, private auth: AuthService,
    private router: Router, private route: ActivatedRoute) {}

  get confirmError(): string | null {
    const { confirmPassword } = this.form.controls;
    return fieldError(confirmPassword) ??
      (confirmPassword.touched && this.form.hasError('mismatch') ? 'auth.errors.mismatch' : null);
  }

  submit(): void {
    this.serverError = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.auth.register(this.form.getRawValue()).subscribe({
      // An offer sends the visitor here with ?returnUrl=/jobs/3.
      next: () => this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard'),
      error: (error: Error) => {
        this.loading = false;
        this.serverError = error.message;
      }
    });
  }
}
