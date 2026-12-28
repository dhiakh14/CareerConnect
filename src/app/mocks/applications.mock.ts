import { ApplicationEvent, JobApplication } from '../models/career.models';
import { isoDay } from '../services/job-dates';
import { MOCK_JOBS } from './jobs.mock';

/** Each step is a status and the number of days since it happened. */
const application = (id: number, jobId: number, steps: [ApplicationEvent['status'], number][], interviewAt?: string): JobApplication => {
  const history = steps.map(([status, days]) => ({ status, date: isoDay(-days) }));
  return {
    id,
    job: MOCK_JOBS.find(job => job.id === jobId)!,
    status: history[history.length - 1].status,
    appliedAt: history[0].date,
    history,
    privateNotes: '',
    interviewAt,
    example: true
  };
};

/**
 * Examples, newest first, with dates counted from today. The candidate can remove them.
 * Replace the list with the API response once a backend exists.
 */
export const MOCK_APPLICATIONS: JobApplication[] = [
  application(1, 1, [['applied', 7], ['review', 5], ['interview', 1]], `${isoDay(3)}T10:30`),
  application(2, 6, [['applied', 11], ['review', 6]]),
  application(3, 3, [['applied', 14]]),
  application(4, 5, [['applied', 25], ['review', 21], ['interview', 15], ['accepted', 6]]),
  application(5, 4, [['applied', 32], ['review', 27], ['rejected', 18]])
];
