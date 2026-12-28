import { Component } from '@angular/core';
import { NonNullableFormBuilder, Validators } from '@angular/forms';

import { AuthService } from '../../../services/auth.service';
import { fieldError } from '../auth-validation';

@Component({
  selector: 'app-forgot-password',
  templateUrl: './forgot-password.component.html',
  styleUrls: ['../auth.css']
})
export class ForgotPasswordComponent {
  readonly fieldError = fieldError;
  readonly form = this.fb.group({
    email: ['', [Validators.required, Validators.email]]
  });

  loading = false;
  sent = false;

  constructor(private fb: NonNullableFormBuilder, private auth: AuthService) {}

  submit(): void {
    if (this.form.invalid) {
      this.form.markAllAsTouched();
      return;
    }

    this.loading = true;
    this.auth.requestPasswordReset(this.form.getRawValue().email).subscribe(() => {
      this.loading = false;
      this.sent = true;
    });
  }
}
