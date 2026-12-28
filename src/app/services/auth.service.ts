import { Injectable } from '@angular/core';
import { Observable, map, tap, timer } from 'rxjs';

import { User } from '../models/career.models';

export type RegisterData = Pick<User, 'firstName' | 'lastName' | 'email'> & { password: string };

const ACCOUNTS_KEY = 'careerconnect-demo-accounts';
const SESSION_KEY = 'careerconnect-demo-session';
const MOCK_DELAY_MS = 800;

/**
 * DEMO ONLY: this is not real security. Accounts stay in this browser, and the password
 * is never checked or stored. Replace the three request methods with HTTP calls later.
 * An error carries a translation key, for example 'auth.errors.unknownAccount'.
 */
@Injectable({ providedIn: 'root' })
export class AuthService {
  user: User | null = this.read<User>(localStorage, SESSION_KEY) ?? this.read<User>(sessionStorage, SESSION_KEY);

  login(email: string, _password: string, remember: boolean): Observable<User> {
    return this.request(() => {
      const user = this.accounts().find(account => account.email === this.clean(email));
      if (!user) {
        throw new Error('auth.errors.unknownAccount');
      }
      return user;
    }).pipe(tap(user => this.openSession(user, remember)));
  }

  register({ firstName, lastName, email }: RegisterData): Observable<User> {
    return this.request(() => {
      const accounts = this.accounts();
      if (accounts.some(account => account.email === this.clean(email))) {
        throw new Error('auth.errors.emailTaken');
      }
      const user: User = {
        id: Date.now(),
        firstName: firstName.trim(),
        lastName: lastName.trim(),
        email: this.clean(email),
        skills: []
      };
      localStorage.setItem(ACCOUNTS_KEY, JSON.stringify([...accounts, user]));
      return user;
    }).pipe(tap(user => this.openSession(user, false)));
  }

  /** Saves changes to the profile of the logged-in user, in this browser only. */
  updateUser(changes: Partial<User>): void {
    if (!this.user) {
      return;
    }
    const user: User = { ...this.user, ...changes };
    const storage = localStorage.getItem(SESSION_KEY) ? localStorage : sessionStorage;

    this.user = user;
    storage.setItem(SESSION_KEY, JSON.stringify(user));
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(
      this.accounts().map(account => account.id === user.id ? user : account)
    ));
  }

  /** True when another account of this browser uses this email. */
  isEmailTaken(email: string): boolean {
    return this.accounts().some(account => account.email === this.clean(email) && account.id !== this.user?.id);
  }

  /** Changes nothing in the demo, because no password is stored. A real API must check the current one. */
  changePassword(_current: string, _next: string): Observable<void> {
    return this.request(() => undefined);
  }

  /** Removes the account from this browser, then closes the session. */
  deleteAccount(): void {
    localStorage.setItem(ACCOUNTS_KEY, JSON.stringify(this.accounts().filter(({ id }) => id !== this.user?.id)));
    this.logout();
  }

  /** Sends nothing in the demo. A real API must answer the same way for an unknown email. */
  requestPasswordReset(_email: string): Observable<void> {
    return this.request(() => undefined);
  }

  logout(): void {
    this.user = null;
    localStorage.removeItem(SESSION_KEY);
    sessionStorage.removeItem(SESSION_KEY);
  }

  /** "Remember me" keeps the session after the browser is closed. */
  private openSession(user: User, remember: boolean): void {
    this.logout();
    this.user = user;
    (remember ? localStorage : sessionStorage).setItem(SESSION_KEY, JSON.stringify(user));
  }

  /** Imitates the waiting time of a server. */
  private request<T>(answer: () => T): Observable<T> {
    return timer(MOCK_DELAY_MS).pipe(map(answer));
  }

  private accounts(): User[] {
    return this.read<User[]>(localStorage, ACCOUNTS_KEY) ?? [];
  }

  private clean(email: string): string {
    return email.trim().toLowerCase();
  }

  private read<T>(storage: Storage, key: string): T | null {
    try {
      return JSON.parse(storage.getItem(key) ?? 'null');
    } catch {
      return null;
    }
  }
}
