# CareerConnect

A bilingual career platform that helps young graduates in Tunisia find internships, jobs and training that fit their skills.

**English** | [Français](#français)

![CareerConnect homepage](docs/home.jpg)

## Features

- **Skill-based matching:** every offer gets a score calculated from the candidate's skills.
- **Job and internship search:** a 3D map of Tunisia, filters, sorting and a page for each offer.
- **Dashboard:** recommended offers, missing skills and the training that covers them.
- **CV tools:** upload PDF CVs, read the skills they contain, then download an improved version.
- **Career assistant:** chat, CV and offer analysis, sentence rewriting and interview practice.
- **Application tracking:** a drag-and-drop board with history, interview dates and notes.
- **French and English, light and dark themes**, on desktop and mobile.

## Screenshots

| Dashboard | Job search |
|---|---|
| ![Dashboard](docs/dashboard.jpg) | ![Job search](docs/jobs.jpg) |

| CV improvement | Application tracking |
|---|---|
| ![CV improvement](docs/cv.jpg) | ![Application tracking](docs/applications.jpg) |

## Built with

Angular 16, TypeScript, CSS, Three.js, ngx-translate, PDF.js and pdf-lib.

## Getting started

You need Node.js 18 and npm.

```bash
git clone https://github.com/dhiakh14/CareerConnect.git
cd CareerConnect
npm install
npm start
```

Then open http://localhost:4200.

To create a production build, run `npx ng build`.

## Project structure

```
src/
├── app/
│   ├── components/   Shared parts: navbar, footer, job card, search bar
│   ├── features/     Pages: home, auth, jobs, dashboard
│   ├── guards/       Navigation checks
│   ├── mocks/        Demo data
│   ├── models/       TypeScript interfaces
│   └── services/     Jobs, matching, CVs, applications, theme, language
└── assets/i18n/      French and English texts
```

## Current status

This is a frontend project, with no backend yet.

- Offers, training courses and sample applications are demo data.
- Accounts are a demo and provide no real security. Data stays in the browser.
- Match scores, CV reading and recommendations use simple rules, not AI.
- The assistant's chat, rewriting and interview feedback are labelled demo answers.

**Next steps:** a backend with real accounts, real offers, and an AI service connected through the server.

---

## Français

CareerConnect est une plateforme carrière bilingue qui aide les jeunes diplômés en Tunisie à trouver des stages, des emplois et des formations adaptés à leurs compétences.

### Fonctionnalités

- **Compatibilité :** chaque offre reçoit un score calculé à partir des compétences du candidat.
- **Recherche de stages et d'emplois :** carte 3D de la Tunisie, filtres, tri et page de détail pour chaque offre.
- **Tableau de bord :** offres recommandées, compétences manquantes et formations pour les acquérir.
- **Outils CV :** import de CV en PDF, lecture des compétences et téléchargement d'une version améliorée.
- **Assistant carrière :** chat, analyse du CV face à une offre, reformulation et préparation aux entretiens.
- **Suivi des candidatures :** tableau en glisser-déposer avec historique, dates d'entretien et notes.
- **Français et anglais, thèmes clair et sombre**, sur ordinateur et mobile.

### Installation

Node.js 18 et npm sont nécessaires.

```bash
git clone https://github.com/dhiakh14/CareerConnect.git
cd CareerConnect
npm install
npm start
```

Ouvrez ensuite http://localhost:4200.

### État actuel

Le projet est un frontend, sans backend pour le moment. Les offres, les formations et les candidatures d'exemple sont des données de démonstration. Les comptes ne sont pas sécurisés et les données restent dans le navigateur. Les scores, la lecture du CV et les recommandations utilisent des règles simples, pas une IA. Le chat, la reformulation et les retours d'entretien de l'assistant sont des réponses de démonstration.

---

Created by [dhiakh14](https://github.com/dhiakh14)
