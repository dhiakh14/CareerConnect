import { Job } from '../models/career.models';

/** An ISO date counted from today, so that the demo offers never expire. */
function day(offset: number): string {
  const date = new Date();
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), date.getMonth() + 1, date.getDate()].map(n => String(n).padStart(2, '0')).join('-');
}

/**
 * Demo data. None of these offers is real, and the companies from number 7 on are invented.
 * Replace the list with the API response once a backend exists.
 */
export const MOCK_JOBS: Job[] = [
  {
    id: 1, company: 'Vermeg', logo: 'V', color: '#e0e7ff', featured: true,
    title: 'Développeur Full Stack',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'cdi', level: 'junior', mode: 'hybrid',
    postedAt: day(-6),
    tags: ['Angular', 'Java', 'Spring Boot']
  },
  {
    id: 2, company: 'Sofrecom', logo: 'S', color: '#dcfce7', featured: true,
    title: 'Ingénieur Intelligence Artificielle',
    location: 'Ariana, Tunisie', region: 'Grand Tunis',
    type: 'cdi', level: 'experienced', mode: 'hybrid',
    postedAt: day(-11),
    tags: ['Python', 'Machine Learning', 'AI']
  },
  {
    id: 3, company: 'Telnet', logo: 'T', color: '#fce7f3', featured: true,
    title: 'Stage PFE – Software Engineer',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'pfe', level: 'student', mode: 'onsite',
    postedAt: day(-4),
    tags: ['Java', 'React', 'Docker']
  },
  {
    id: 4, company: 'Focus Corporation', logo: 'F', color: '#fef3c7',
    title: 'Data Analyst Junior',
    location: 'Sousse, Tunisie', region: 'Sousse',
    type: 'cdi', level: 'junior', mode: 'onsite',
    postedAt: day(-15),
    tags: ['Python', 'SQL', 'Power BI']
  },
  {
    id: 5, company: 'Ooredoo', logo: 'O', color: '#fee2e2',
    title: 'Développeur Backend',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'cdi', level: 'experienced', mode: 'onsite',
    postedAt: day(-20),
    tags: ['Node.js', 'API', 'MongoDB']
  },
  {
    id: 6, company: 'Expensya', logo: 'E', color: '#ede9fe',
    title: 'Stage Développement Web',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'pfe', level: 'student', mode: 'hybrid',
    postedAt: day(-2),
    tags: ['React', 'TypeScript', 'Git']
  },
  {
    id: 7, company: 'Numéria', logo: 'N', color: '#cffafe',
    title: 'Stage PFE – Data Science',
    location: 'Sfax, Tunisie', region: 'Sfax',
    type: 'pfe', level: 'student', mode: 'hybrid',
    salary: { min: 400, max: 500 },
    postedAt: day(-1), deadline: day(24),
    tags: ['Python', 'Machine Learning', 'SQL']
  },
  {
    id: 8, company: 'Palmeraie Tech', logo: 'P', color: '#dcfce7',
    title: 'Stage d’été – Développement mobile',
    location: 'Gabès, Tunisie', region: 'Gabès',
    type: 'summer', level: 'student', mode: 'onsite',
    salary: { min: 200, max: 300 },
    postedAt: day(-8), deadline: day(45),
    tags: ['Flutter', 'API', 'Git']
  },
  {
    id: 9, company: 'Ribat Énergie', logo: 'R', color: '#fee2e2',
    title: 'Stage PFE – Sécurité des systèmes',
    location: 'Sousse, Tunisie', region: 'Sousse',
    type: 'pfe', level: 'student', mode: 'onsite',
    salary: { min: 350, max: 450 },
    postedAt: day(-5), deadline: day(12),
    tags: ['Linux', 'Python', 'Git']
  },
  {
    id: 10, company: 'Olivéo Studio', logo: 'O', color: '#fef3c7',
    title: 'Stage PFE – Design UX/UI',
    location: 'Nabeul, Tunisie', region: 'Nabeul',
    type: 'pfe', level: 'student', mode: 'hybrid',
    salary: { min: 300, max: 400 },
    postedAt: day(-3), deadline: day(19),
    tags: ['Figma', 'UI Design', 'HTML/CSS']
  },
  {
    id: 11, company: 'Kalam Média', logo: 'K', color: '#fce7f3',
    title: 'Stage d’été – Marketing digital',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'summer', level: 'student', mode: 'remote',
    salary: { min: 200, max: 250 },
    postedAt: day(-9), deadline: day(38),
    tags: ['SEO', 'Canva', 'Excel']
  },
  {
    id: 12, company: 'Corail Finance', logo: 'C', color: '#ffedd5',
    title: 'Stage PFE – Contrôle de gestion',
    location: 'Tunis, Tunisie', region: 'Grand Tunis',
    type: 'pfe', level: 'student', mode: 'onsite',
    salary: { min: 350, max: 450 },
    postedAt: day(-7), deadline: day(5),
    tags: ['Excel', 'Power BI', 'SQL']
  },
  {
    id: 13, company: 'Sahel Pixel', logo: 'S', color: '#e0e7ff',
    title: 'Développeur Frontend Junior',
    location: 'Sousse, Tunisie', region: 'Sousse',
    type: 'cdi', level: 'junior', mode: 'remote',
    salary: { min: 1400, max: 1800 },
    postedAt: day(0), deadline: day(30),
    tags: ['Angular', 'TypeScript', 'HTML/CSS']
  },
  {
    id: 14, company: 'Atlas Fibre', logo: 'A', color: '#cffafe',
    title: 'Technicien Support Informatique',
    location: 'Bizerte, Tunisie', region: 'Bizerte',
    type: 'cdd', level: 'junior', mode: 'onsite',
    salary: { min: 1000, max: 1300 },
    postedAt: day(-10), deadline: day(9),
    tags: ['Linux', 'SQL', 'Excel']
  },
  {
    id: 15, company: 'Cap Bon Data', logo: 'C', color: '#ede9fe',
    title: 'Alternance DevOps',
    location: 'Nabeul, Tunisie', region: 'Nabeul',
    type: 'apprenticeship', level: 'student', mode: 'hybrid',
    salary: { min: 700, max: 900 },
    postedAt: day(-12), deadline: day(27),
    tags: ['Docker', 'Linux', 'Git']
  },
  {
    id: 16, company: 'Médina Market', logo: 'M', color: '#ffedd5',
    title: 'Community Manager Junior',
    location: 'Sfax, Tunisie', region: 'Sfax',
    type: 'cdd', level: 'junior', mode: 'hybrid',
    salary: { min: 1000, max: 1200 },
    postedAt: day(-13), deadline: day(16),
    tags: ['Canva', 'SEO', 'Excel']
  },
  {
    id: 17, company: 'Jasmin & Code', logo: 'J', color: '#dcfce7',
    title: 'Développeur Java Spring',
    location: 'Ariana, Tunisie', region: 'Grand Tunis',
    type: 'cdi', level: 'experienced', mode: 'hybrid',
    salary: { min: 2200, max: 2900 },
    postedAt: day(-18), deadline: day(33),
    tags: ['Java', 'Spring Boot', 'Docker']
  },
  {
    id: 18, company: 'Jasmin & Code', logo: 'J', color: '#dcfce7',
    title: 'Stage PFE – Application web Full Stack',
    location: 'Ariana, Tunisie', region: 'Grand Tunis',
    type: 'pfe', level: 'student', mode: 'hybrid',
    salary: { min: 450, max: 600 },
    postedAt: day(-1), deadline: day(21),
    tags: ['Angular', 'Spring Boot', 'Git']
  }
];
