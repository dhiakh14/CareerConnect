import { inject } from '@angular/core';
import { CanDeactivateFn } from '@angular/router';
import { TranslateService } from '@ngx-translate/core';

export interface HasUnsavedChanges {
  hasUnsavedChanges(): boolean;
}

/** Asks before leaving a page whose changes are not saved. */
export const unsavedGuard: CanDeactivateFn<HasUnsavedChanges> = page =>
  !page.hasUnsavedChanges() || confirm(inject(TranslateService).instant('profile.leave'));
