import { Observable } from 'rxjs';

import { Job, Language, User } from '../models/career.models';
import { CvDraft } from './cv-draft';

export type AssistantTab = 'chat' | 'analysis' | 'rewrite' | 'recommendations' | 'interview';

export interface AssistantLink {
  /** Translation key. */
  label: string;
  /** Opens a tab of the assistant, or another page. */
  tab?: AssistantTab;
  path?: string;
}

export interface ChatMessage {
  role: 'user' | 'assistant';
  text: string;
  /** Ids of the offers shown under the text. */
  jobIds?: number[];
  links?: AssistantLink[];
}

export interface Suggestion {
  id: string;
  kind: 'summary' | 'line' | 'result' | 'skills';
  /** The line of the CV to change, for "line" and "result". */
  lineId?: number;
  before: string;
  /** Empty for "result": only the candidate knows the number. */
  after: string;
}

export interface InterviewQuestion {
  id: string;
  /** Translation key, under dashboard.interview. */
  key: string;
  skill?: string;
}

export interface AnswerReview {
  /** Each point is a translation key, under assistant.interview.points. */
  points: { key: string; ok: boolean }[];
  /** From 0 to 100. */
  score: number;
}

/**
 * Everything that a real AI will do one day. The pages only know this class, so a version that calls a server
 * can take the place of DemoAiService in app.module.ts. The key of the AI must stay on that server,
 * because anybody can read what is inside an Angular application.
 */
export abstract class AiService {
  /** True when the answers are examples. The pages then show a label. */
  abstract readonly isDemo: boolean;

  /** Answers the last message. */
  abstract chat(messages: ChatMessage[], user: User, language: Language): Observable<ChatMessage>;

  abstract rewrite(draft: CvDraft, user: User, job?: Job): Observable<Suggestion[]>;

  abstract reviewAnswer(question: InterviewQuestion, answer: string): Observable<AnswerReview>;
}
