import { Component } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';
import { ActivatedRoute, Router } from '@angular/router';

import { AuthService } from '../../../services/auth.service';
import { fieldError } from '../auth-validation';

@Component({
  selector: 'app-login',
  templateUrl: './login.component.html',
  styleUrls: ['../auth.css']
})
export class LoginComponent {
  readonly fieldError = fieldError;
  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]],
    password: ['', Validators.required],
    remember: [false]
  });

  loading = false;
  serverError: string | null = null;

  constructor(private fb: NonNullableFormBuilder, private auth: AuthService,
    private router: Router, private route: ActivatedRoute) {}

  submit(): void {
    this.serverError = null;
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    const { email, password, remember } = this.form.getRawValue();
    this.loading = true;
    this.auth.login(email, password, remember).subscribe({
      // An offer sends the visitor here with ?returnUrl=/jobs/3.
      next: () => this.router.navigateByUrl(this.route.snapshot.queryParamMap.get('returnUrl') ?? '/dashboard'),
      error: (error: Error) => {
        this.loading = false;
        this.serverError = error.message;
      }
    });
  }
}
