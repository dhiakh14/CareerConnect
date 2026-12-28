import { AbstractControl, ValidationErrors } from '@angular/forms';

/** Group validator: the two passwords must be the same. */
export function passwordsMatch(group: AbstractControl): ValidationErrors | null {
  const same = group.get('password')?.value === group.get('confirmPassword')?.value;
  return same ? null : { mismatch: true };
}

/** The translation key of the message to show under a field, or null when there is none. */
export function fieldError(field: AbstractControl): string | null {
  if (!field.touched) {
    return null;
  }
  if (field.hasError('required')) {
    return 'auth.errors.required';
  }
  if (field.hasError('email')) {
    return 'auth.errors.email';
  }
  if (field.hasError('minlength')) {
    return 'auth.errors.passwordLength';
  }
  return null;
}
