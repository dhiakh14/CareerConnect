/** Data shapes shared by the whole application. */

export type Language = 'fr' | 'en';

/** Final-year internship, summer internship, work-study, permanent contract, fixed-term contract. */
export type JobType = 'pfe' | 'summer' | 'apprenticeship' | 'cdi' | 'cdd';
export type JobLevel = 'student' | 'junior' | 'experienced';
export type WorkMode = 'onsite' | 'hybrid' | 'remote';

export interface Job {
  id: number;
  company: string;
  logo: string;
  title: string;
  location: string;
  /** The area on the map of Tunisia, see jobs-map.component.ts. */
  region: string;
  type: JobType;
  level: JobLevel;
  mode: WorkMode;
  /** In dinars per month, when the offer gives it. */
  salary?: { min: number; max: number };
  /** ISO date. */
  postedAt: string;
  /** ISO date, when the offer has one. */
  deadline?: string;
  tags: string[];
  color: string;
  featured?: boolean;
}

/** The long texts of an offer, in each language. */
export interface JobDetails {
  description: string;
  responsibilities: string[];
  qualifications: string[];
}

export function isInternship(job: Job): boolean {
  return job.type === 'pfe' || job.type === 'summer';
}

export type JobCategory = 'all' | 'fulltime' | 'internship' | 'remote';

export interface JobFilters {
  term: string;
  location: string;
  category: JobCategory;
  /** An empty list accepts everything. */
  types?: JobType[];
  levels?: JobLevel[];
  modes?: WorkMode[];
  /** Keeps the offers that can pay at least this amount. */
  minSalary?: number;
}

export interface Company {
  id: number;
  name: string;
  logo: string;
  location: string;
}

export interface Skill {
  name: string;
  level?: 'beginner' | 'intermediate' | 'advanced';
}

export interface User {
  id: number;
  firstName: string;
  lastName: string;
  email: string;
  headline?: string;
  location?: string;
  skills: Skill[];
  /** What the candidate is looking for. */
  goal?: JobCategory;
  /** The points of the CV checklist that are done. */
  cvChecks?: string[];
  /** The interview questions the candidate has already worked on. */
  practisedQuestions?: string[];
  /** A small square picture, as a data URL. */
  photo?: string;
  phone?: string;
  summary?: string;
  education?: Education[];
  experience?: Experience[];
  languages?: SpokenLanguageLevel[];
  links?: ProfileLinks;
  /** Accepted ways of working. An empty list accepts everything. */
  workModes?: WorkMode[];
  /** Kinds of reminders the candidate has switched off. */
  mutedReminders?: ReminderKind[];
}

export interface Education {
  degree: string;
  school: string;
  /** Years, for example 2024. No end year means that the studies are not finished. */
  startYear: number | null;
  endYear: number | null;
}

export interface Experience {
  title: string;
  company: string;
  /** Months, for example 2026-07. An empty end means that it is still going on. */
  start: string;
  end: string;
  description: string;
}

/** Mother tongue, then the levels of the European framework. */
export type LanguageLevel = 'native' | 'C2' | 'C1' | 'B2' | 'B1' | 'A2' | 'A1';

export interface SpokenLanguageLevel {
  name: string;
  level: LanguageLevel;
}

export interface ProfileLinks {
  linkedin: string;
  github: string;
  portfolio: string;
}

/** A job compared with the skills of the candidate. */
export interface JobMatch {
  job: Job;
  /** From 0 to 100. */
  score: number;
  owned: string[];
  missing: string[];
}

export interface Training {
  skill: string;
  hours: number;
  /** One list of topics per language. */
  topics: Record<Language, string[]>;
}

export type ApplicationStatus = 'applied' | 'review' | 'interview' | 'accepted' | 'rejected';

export interface JobApplication {
  id: number;
  job: Job;
  status: ApplicationStatus;
  /** ISO date, for example 2026-12-28. */
  appliedAt: string;
  /** The short message written by the candidate when applying. */
  notes?: string;
  /** Every status with its date, the oldest first. */
  history: ApplicationEvent[];
  /** Notes that the candidate keeps for themselves. */
  privateNotes: string;
  /** Date and time of the interview, for example 2026-12-28T10:30. */
  interviewAt?: string;
  /** True for the examples that come with the demo. */
  example: boolean;
}

export interface ApplicationEvent {
  status: ApplicationStatus;
  /** ISO date. */
  date: string;
}

export type ReminderKind = 'interview' | 'deadline' | 'followUp';

/** Something the candidate should do soon. */
export interface Reminder {
  kind: ReminderKind;
  job: Job;
  /** ISO date. */
  date: string;
  /** Set when the reminder comes from an application. */
  applicationId?: number;
}

/** One version of the CV of the candidate. */
export interface Cv {
  id: number;
  /** Name chosen by the candidate, for example "Stage PFE". */
  name: string;
  fileName: string;
  sizeInBytes: number;
  /** ISO date. It changes when the file is replaced. */
  uploadedAt: string;
  /** The CV used by default. There is always one as soon as a CV exists. */
  isMain: boolean;
  pages: number;
  /** The text that can be selected in the file. Empty when the CV is only an image. */
  text: string;
  hasLink: boolean;
  /** Picture of the first page, as a data URL. */
  thumbnail: string;
}

export interface AppNotification {
  id: number;
  message: string;
  /** ISO date. */
  createdAt: string;
  read: boolean;
}
