import { Language } from '../models/career.models';
import { mentions } from './cv-content';

export interface KnownWord {
  name: Record<Language, string>;
  /** "tool" and "language" count in the score. "method" and "quality" are only useful words. */
  kind: 'tool' | 'language' | 'method' | 'quality';
  /** Every usual spelling, in French and in English. */
  words: string[];
}

const tool = (name: string, ...others: string[]): KnownWord =>
  ({ name: { fr: name, en: name }, kind: 'tool', words: [name, ...others] });
const word = (kind: KnownWord['kind'], fr: string, en: string, ...others: string[]): KnownWord =>
  ({ name: { fr, en }, kind, words: [fr, en, ...others] });

/** The words that the analysis looks for in an offer. Add a line to teach it a new one. */
const KNOWN_WORDS: KnownWord[] = [
  tool('Angular', 'AngularJS'), tool('React', 'ReactJS', 'React.js'), tool('Vue.js', 'VueJS', 'Vue'), tool('Next.js'),
  tool('TypeScript'), tool('JavaScript'), tool('HTML/CSS', 'HTML5', 'HTML', 'CSS3', 'CSS'), tool('Tailwind', 'TailwindCSS'),
  tool('Bootstrap'), tool('Java'), tool('Spring Boot', 'Spring', 'SpringBoot'), tool('Hibernate'), tool('Node.js', 'NodeJS', 'Node'),
  tool('Express', 'Express.js'), tool('NestJS'), tool('PHP'), tool('Laravel'), tool('Symfony'), tool('Python'), tool('Django'),
  tool('Flask'), tool('FastAPI'), tool('C++'), tool('C#'), tool('.NET', 'ASP.NET'), tool('Kotlin'), tool('Swift'),
  tool('Flutter'), tool('React Native'), tool('API', 'APIs', 'REST', 'RESTful'), tool('GraphQL'), tool('SQL'), tool('MySQL'),
  tool('PostgreSQL', 'Postgres'), tool('Oracle'), tool('MongoDB'), tool('Redis'), tool('Firebase'), tool('Docker'),
  tool('Kubernetes'), tool('Jenkins'), tool('GitLab'), tool('Git', 'GitHub'), tool('CI/CD'), tool('AWS'), tool('Azure'),
  tool('Linux'), tool('Machine Learning', 'apprentissage automatique'), tool('Deep Learning'), tool('TensorFlow'), tool('PyTorch'),
  tool('OpenCV'), tool('Computer Vision', 'vision par ordinateur'), tool('AI', 'IA', 'intelligence artificielle', 'artificial intelligence'),
  tool('Pandas'), tool('Power BI', 'PowerBI'), tool('Tableau Software'), tool('Excel'), tool('SAP'), tool('Odoo'), tool('Jira'),
  tool('Figma'), tool('Photoshop'), tool('Canva'), tool('UI Design', 'UX/UI', 'UI/UX', 'UX', 'UI'), tool('SEO'),
  tool('Google Ads'), tool('Google Analytics'), tool('WordPress'),

  word('language', 'Français', 'French'), word('language', 'Anglais', 'English'), word('language', 'Arabe', 'Arabic'),
  word('language', 'Allemand', 'German'), word('language', 'Italien', 'Italian'),

  word('method', 'Tests', 'Testing', 'test', 'tester', 'tests unitaires', 'unit tests'),
  word('method', 'Agile / Scrum', 'Agile / Scrum', 'agile', 'scrum', 'kanban'),
  word('method', 'Revue de code', 'Code review', 'revues de code', 'code reviews'),
  word('method', 'Documentation', 'Documentation', 'documenter', 'document'),
  word('method', 'UML', 'UML'),
  word('method', 'Tableaux de bord', 'Dashboards', 'tableau de bord', 'dashboard', 'reporting'),
  word('method', 'Cybersécurité', 'Cybersecurity', 'sécurité', 'security'),
  word('method', 'Gestion de projet', 'Project management', 'chef de projet'),

  word('quality', 'Travail en équipe', 'Teamwork', 'équipe', 'équipes', 'team', 'teams'),
  word('quality', 'Autonomie', 'Independence', 'autonome', 'independent', 'autonomous'),
  word('quality', 'Rigueur', 'Rigour', 'rigoureux', 'rigoureuse', 'rigorous', 'attention to detail'),
  word('quality', 'Communication', 'Communication', 'relationnel'),
  word('quality', 'Curiosité', 'Curiosity', 'curieux', 'curieuse', 'curious'),
  word('quality', 'Organisation', 'Organisation', 'organisé', 'organisée', 'organized', 'organised')
];

/** The known words of an offer. The other names are extra tools to look for. */
export function findWords(text: string, otherTools: string[] = []): KnownWord[] {
  const others = otherTools
    .filter(name => !KNOWN_WORDS.some(({ words }) => words.some(known => same(known, name))))
    .map(name => tool(name));
  const found = [...KNOWN_WORDS, ...others].filter(item => isIn(item, text));
  // "React Native" also contains "React", and "Tableaux de bord" is not two words.
  return found.filter(item => !(item.name.en === 'React' && found.some(({ name }) => name.en === 'React Native') &&
    !isIn(item, text.replace(/react native/gi, ''))));
}

/** The known word with this name, or a new one. */
export function asWord(name: string): KnownWord {
  return KNOWN_WORDS.find(({ words }) => words.some(known => same(known, name))) ?? tool(name);
}

export function isIn({ words }: KnownWord, text: string): boolean {
  return words.some(item => mentions({ text }, item));
}

export function same(a: string, b: string): boolean {
  return a.toLowerCase() === b.toLowerCase();
}
