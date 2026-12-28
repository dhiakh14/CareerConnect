import { Injectable } from '@angular/core';

import { JobApplication, Reminder } from '../models/career.models';
import { AuthService } from './auth.service';
import { daysUntil } from './job-dates';
import { JobService } from './job.service';

/** An application without an answer deserves a message after this number of days. */
const FOLLOW_UP_DAYS = 10;
const DEADLINE_DAYS = 14;

/** The next things to do, found in the applications and in the saved offers. */
@Injectable({ providedIn: 'root' })
export class ReminderService {
  constructor(private auth: AuthService, private jobService: JobService) {}

  /** The most urgent reminders come first, without the kinds switched off in the settings. */
  find(applications: JobApplication[]): Reminder[] {
    const interviews = applications
      .filter(({ status, interviewAt }) => status === 'interview' && interviewAt && daysUntil(interviewAt.slice(0, 10)) >= 0)
      .map(({ id, job, interviewAt }): Reminder => (
        { kind: 'interview', job, date: interviewAt!.slice(0, 10), applicationId: id }));

    const followUps = applications
      .filter(({ status, history }) =>
        (status === 'applied' || status === 'review') && daysUntil(history[history.length - 1].date) <= -FOLLOW_UP_DAYS)
      .map(({ id, job, history }): Reminder => (
        { kind: 'followUp', job, date: history[history.length - 1].date, applicationId: id }));

    const deadlines = this.jobService.savedJobs
      .filter(job => job.deadline && daysUntil(job.deadline) >= 0 && daysUntil(job.deadline) <= DEADLINE_DAYS)
      .filter(job => !applications.some(application => application.job.id === job.id))
      .map((job): Reminder => ({ kind: 'deadline', job, date: job.deadline! }));

    const muted = this.auth.user?.mutedReminders ?? [];
    return [...interviews, ...deadlines, ...followUps]
      .filter(({ kind }) => !muted.includes(kind))
      .sort((a, b) => Math.max(0, daysUntil(a.date)) - Math.max(0, daysUntil(b.date)));
  }
}
