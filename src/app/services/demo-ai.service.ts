import { Injectable } from '@angular/core';
import { TranslateService } from '@ngx-translate/core';
import { Observable, map, timer } from 'rxjs';

import { MOCK_JOBS } from '../mocks/jobs.mock';
import { Job, Language, User } from '../models/career.models';
import { AiService, AnswerReview, ChatMessage, InterviewQuestion, Suggestion } from './ai.service';
import { ApplicationService } from './application.service';
import { CvDraft } from './cv-draft';
import { suggestChanges } from './demo-rewriter';
import { missingParts, profileCompletion } from './profile-completion';
import { RecommendationService } from './recommendation.service';
import { asWord, isIn } from './skill-words';

type Topic = 'letter' | 'interview' | 'applications' | 'salary' | 'training' | 'cv' | 'profile' | 'offers' | 'thanks' | 'hello';

/** The words of each subject, without accents. The first subject found wins. */
const TOPICS: [Topic, RegExp][] = [
  ['letter', /lettre|motivation|cover letter/],
  ['interview', /entretien|interview|recruteur|recruiter/],
  ['applications', /candidature|postule|relance|application|applied|follow.?up/],
  ['salary', /salaire|remuneration|paye|gagner|salary|\bpay\b|wage/],
  ['training', /formation|apprendre|progresser|manque|training|course|learn|missing|improve my score/],
  ['cv', /\bcv\b|resume|curriculum/],
  ['profile', /profil|linkedin|github|portfolio|profile/],
  ['offers', /offre|stage|emploi|travail|poste|\bpfe\b|recommand|job|internship|offer|work|recommend/],
  ['training', /competence|skill/],
  ['thanks', /merci|thank/],
  ['hello', /bonjour|salut|salam|hello|\bhi\b|\bhey\b|aide|help/]
];
const DELAY_MS = 1100;

/**
 * DEMO ONLY: there is no AI here. The assistant recognises a few subjects by their words and answers with
 * prepared texts, filled in with the real data of the candidate. Nothing leaves the browser.
 */
@Injectable()
export class DemoAiService extends AiService {
  readonly isDemo = true;

  constructor(
    private translate: TranslateService,
    private applications: ApplicationService,
    private recommendations: RecommendationService
  ) {
    super();
  }

  chat(messages: ChatMessage[], user: User, language: Language): Observable<ChatMessage> {
    const question = plain(messages[messages.length - 1].text);
    const topic = TOPICS.find(([, words]) => words.test(question))?.[0];
    return this.later(() => this.answer(topic, question, user, language));
  }

  rewrite(draft: CvDraft, user: User, job?: Job): Observable<Suggestion[]> {
    return this.later(() => suggestChanges(draft, user, job));
  }

  reviewAnswer({ skill }: InterviewQuestion, answer: string): Observable<AnswerReview> {
    const text = plain(answer);
    const words = text.split(/\s+/).filter(Boolean).length;
    const points = [
      { key: 'length', ok: words >= 40 && words <= 250 },
      { key: 'me', ok: /\bj[’']|\bje\b|\bmon\b|\bma\b|\bi\b|\bmy\b/.test(text) },
      { key: 'example', ok: /projet|stage|exemple|lors de|pendant|club|association|project|internship|example|during|when i/.test(text) },
      { key: 'result', ok: /\d|resultat|permis|reussi|finalement|appris|result|allowed|achieved|finally|learn/.test(text) },
      skill
        ? { key: 'skill', ok: isIn(asWord(skill), answer) }
        : { key: 'reason', ok: /parce que|\bcar\b|\bpour\b|afin de|because|in order to|so that|\bto\b/.test(text) }
    ];
    return this.later(() => ({
      points, score: Math.round((points.filter(({ ok }) => ok).length / points.length) * 100)
    }));
  }

  private answer(topic: Topic | undefined, question: string, user: User, language: Language): ChatMessage {
    const goal = /\bstage|\bpfe\b|internship/.test(question) ? 'internship' : /emploi|\bcdi\b|full.?time/.test(question) ? 'fulltime' : user.goal;
    const best = this.recommendations.recommend(MOCK_JOBS, { ...user, goal })
      .filter(({ match }) => !goal || goal === 'all' || (goal === 'internship') === ['pfe', 'summer'].includes(match.job.type));
    const top = best[0]?.match;
    const name = user.firstName;
    const hasSkills = user.skills.length > 0;

    switch (topic) {
      case 'offers':
        return hasSkills
          ? { ...this.say('offers', { name }), jobIds: best.slice(0, 3).map(({ match }) => match.job.id), links: [{ label: 'why', tab: 'recommendations' }] }
          : { ...this.say('noSkills', { name }), links: [{ label: 'profile', path: '/dashboard/profile' }] };
      case 'training': {
        const advice = this.recommendations.trainings(best.slice(0, 6)).slice(0, 3);
        if (!hasSkills) {
          return { ...this.say('noSkills', { name }), links: [{ label: 'profile', path: '/dashboard/profile' }] };
        }
        return {
          ...this.say(advice.length ? 'training' : 'trainingDone', {
            list: advice.map(({ training, offers }) =>
              this.translate.instant('assistant.demo.trainingLine', { skill: training.skill, hours: training.hours, offers })).join('\n')
          }),
          links: [{ label: 'why', tab: 'recommendations' }]
        };
      }
      case 'cv':
        return { ...this.say('cv'), links: [{ label: 'analyse', tab: 'analysis' }, { label: 'rewrite', tab: 'rewrite' }] };
      case 'interview':
        return { ...this.say('interview', { title: top?.job.title, company: top?.job.company }), links: [{ label: 'practise', tab: 'interview' }] };
      case 'letter':
        return top && user.headline && top.owned.length > 0
          ? this.say('letter', {
            name: `${user.firstName} ${user.lastName}`, headline: user.headline, title: top.job.title, company: top.job.company,
            skills: new Intl.ListFormat(language).format(top.owned)
          })
          : { ...this.say('letterNo'), links: [{ label: 'profile', path: '/dashboard/profile' }] };
      case 'applications':
        return { ...this.countApplications(), links: [{ label: 'applications', path: '/dashboard/applications' }] };
      case 'salary': {
        const paid = best.flatMap(({ match }) => match.job.salary ?? []);
        return this.say(paid.length ? 'salary' : 'salaryNo', {
          min: Math.min(...paid.map(({ min }) => min)), max: Math.max(...paid.map(({ max }) => max)), count: paid.length
        });
      }
      case 'profile':
        return {
          ...this.say(missingParts(user).length ? 'profile' : 'profileDone', {
            percent: profileCompletion(user),
            list: missingParts(user).map(part => `• ${this.translate.instant('profile.parts.' + part)}`).join('\n')
          }),
          links: [{ label: 'profile', path: '/dashboard/profile' }]
        };
      default:
        return this.say(topic ?? 'unknown', { name });
    }
  }

  private countApplications(): ChatMessage {
    let message = this.say('applicationsNone');
    this.applications.getApplications().subscribe(list => {
      const count = (...statuses: string[]) => list.filter(({ status }) => statuses.includes(status)).length;
      if (list.length > 0) {
        message = this.say('applications', {
          total: list.length, waiting: count('applied', 'review'), interviews: count('interview'), accepted: count('accepted')
        });
      }
    });
    return message;
  }

  private say(key: string, values?: Record<string, unknown>): ChatMessage {
    return { role: 'assistant', text: this.translate.instant(`assistant.demo.${key}`, values) };
  }

  /** Imitates the waiting time of a server. */
  private later<T>(answer: () => T): Observable<T> {
    return timer(DELAY_MS).pipe(map(answer));
  }
}

function plain(text: string): string {
  return text.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
}
