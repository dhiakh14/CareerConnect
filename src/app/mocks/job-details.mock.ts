import { JobDetails, Language } from '../models/career.models';

/** Demo texts, one entry per offer of jobs.mock.ts. They do not come from the companies. */
export const MOCK_JOB_DETAILS: Record<number, Record<Language, JobDetails>> = {
  1: {
    fr: {
      description: 'Vous rejoignez une équipe produit qui développe des applications web de gestion. Vous travaillez sur l’interface et sur le serveur, avec l’aide d’un développeur expérimenté.',
      responsibilities: [
        'Développer des écrans avec Angular',
        'Créer des API avec Java et Spring Boot',
        'Écrire des tests pour votre code',
        'Participer aux revues de code de l’équipe'
      ],
      qualifications: [
        'Diplôme en informatique ou équivalent',
        'Un projet web complet, même pendant vos études',
        'Bon niveau de français, anglais technique'
      ]
    },
    en: {
      description: 'You join a product team that builds business web applications. You work on both the interface and the server, with the help of an experienced developer.',
      responsibilities: [
        'Build screens with Angular',
        'Create APIs with Java and Spring Boot',
        'Write tests for your code',
        'Take part in the team’s code reviews'
      ],
      qualifications: [
        'Degree in computer science or equivalent',
        'One complete web project, even from your studies',
        'Good French, technical English'
      ]
    }
  },
  2: {
    fr: {
      description: 'Vous concevez des modèles qui aident les équipes à traiter leurs données. Vous suivez un projet depuis la préparation des données jusqu’à la mise en service.',
      responsibilities: [
        'Préparer et analyser les données',
        'Entraîner et comparer des modèles',
        'Mettre un modèle à disposition par une API',
        'Expliquer vos résultats aux équipes métier'
      ],
      qualifications: [
        'Diplôme d’ingénieur ou master en informatique ou en mathématiques',
        'Deux ans d’expérience, stages compris',
        'Bonne maîtrise de Python'
      ]
    },
    en: {
      description: 'You design models that help teams process their data. You follow a project from data preparation to release.',
      responsibilities: [
        'Prepare and analyse the data',
        'Train and compare models',
        'Make a model available through an API',
        'Explain your results to business teams'
      ],
      qualifications: [
        'Engineering or master’s degree in computer science or mathematics',
        'Two years of experience, internships included',
        'Strong command of Python'
      ]
    }
  },
  3: {
    fr: {
      description: 'Pour votre projet de fin d’études, vous créez un outil interne de suivi de projets. Un encadrant vous accompagne pendant toute la durée du stage.',
      responsibilities: [
        'Analyser le besoin avec les utilisateurs',
        'Développer l’interface avec React',
        'Développer les services avec Java',
        'Préparer l’installation avec Docker'
      ],
      qualifications: [
        'Dernière année d’école d’ingénieurs ou de master',
        'Bases solides en programmation orientée objet',
        'Envie d’apprendre et de travailler en équipe'
      ]
    },
    en: {
      description: 'For your final-year project, you create an internal project tracking tool. A supervisor supports you for the whole internship.',
      responsibilities: [
        'Analyse the need with the users',
        'Build the interface with React',
        'Build the services with Java',
        'Prepare the installation with Docker'
      ],
      qualifications: [
        'Final year of engineering school or master’s degree',
        'Solid basics in object-oriented programming',
        'Willingness to learn and to work in a team'
      ]
    }
  },
  4: {
    fr: {
      description: 'Vous transformez les données de l’entreprise en tableaux de bord simples à lire. Le poste convient à un premier emploi.',
      responsibilities: [
        'Collecter et nettoyer les données',
        'Écrire des requêtes SQL',
        'Créer des rapports avec Power BI',
        'Présenter vos conclusions'
      ],
      qualifications: [
        'Licence ou master en statistiques, gestion ou informatique',
        'Esprit d’analyse et sens du détail',
        'Débutants acceptés'
      ]
    },
    en: {
      description: 'You turn company data into dashboards that are easy to read. The position suits a first job.',
      responsibilities: [
        'Collect and clean the data',
        'Write SQL queries',
        'Create reports with Power BI',
        'Present your conclusions'
      ],
      qualifications: [
        'Bachelor’s or master’s degree in statistics, management or computer science',
        'Analytical mind and attention to detail',
        'Beginners welcome'
      ]
    }
  },
  5: {
    fr: {
      description: 'Vous développez les services qui font fonctionner des applications utilisées chaque jour. Vous veillez à leur rapidité et à leur fiabilité.',
      responsibilities: [
        'Concevoir et documenter des API',
        'Développer des services avec Node.js',
        'Organiser les données dans MongoDB',
        'Corriger les incidents avec l’équipe'
      ],
      qualifications: [
        'Diplôme en informatique',
        'Deux ans d’expérience en développement backend',
        'Rigueur et sens du service'
      ]
    },
    en: {
      description: 'You build the services behind applications used every day. You take care of their speed and reliability.',
      responsibilities: [
        'Design and document APIs',
        'Build services with Node.js',
        'Organise the data in MongoDB',
        'Fix incidents with the team'
      ],
      qualifications: [
        'Degree in computer science',
        'Two years of experience in backend development',
        'Rigour and sense of service'
      ]
    }
  },
  6: {
    fr: {
      description: 'Vous participez à la création d’une application web de gestion, de la maquette à la mise en ligne. Vos idées comptent autant que votre code.',
      responsibilities: [
        'Créer des composants React réutilisables',
        'Écrire du code TypeScript clair',
        'Gérer vos versions avec Git',
        'Présenter votre travail chaque semaine'
      ],
      qualifications: [
        'Étudiant en dernière année d’informatique',
        'Connaissance de JavaScript',
        'Un projet personnel ou universitaire à montrer'
      ]
    },
    en: {
      description: 'You help create a business web application, from the mock-up to the release. Your ideas count as much as your code.',
      responsibilities: [
        'Create reusable React components',
        'Write clear TypeScript code',
        'Manage your versions with Git',
        'Present your work every week'
      ],
      qualifications: [
        'Final-year computer science student',
        'Knowledge of JavaScript',
        'A personal or university project to show'
      ]
    }
  },
  7: {
    fr: {
      description: 'Vous cherchez à prévoir la demande de plusieurs magasins à partir de leurs ventes passées. Le sujet peut devenir votre mémoire de fin d’études.',
      responsibilities: [
        'Explorer et nettoyer les ventes passées',
        'Comparer plusieurs modèles de prévision',
        'Mesurer les erreurs et les expliquer',
        'Livrer un petit tableau de bord'
      ],
      qualifications: [
        'Dernière année en data, statistiques ou informatique',
        'Bases de Python et de SQL',
        'Curiosité et esprit critique'
      ]
    },
    en: {
      description: 'You try to forecast the demand of several shops from their past sales. The topic can become your final-year thesis.',
      responsibilities: [
        'Explore and clean past sales',
        'Compare several forecasting models',
        'Measure the errors and explain them',
        'Deliver a small dashboard'
      ],
      qualifications: [
        'Final year in data, statistics or computer science',
        'Basics of Python and SQL',
        'Curiosity and critical thinking'
      ]
    }
  },
  8: {
    fr: {
      description: 'Pendant deux mois, vous découvrez le développement mobile sur une application de visite guidée. C’est un bon premier contact avec le monde du travail.',
      responsibilities: [
        'Créer deux ou trois écrans avec Flutter',
        'Afficher des données venant d’une API',
        'Tester l’application sur plusieurs téléphones',
        'Tenir un journal de votre stage'
      ],
      qualifications: [
        'Étudiant en première, deuxième ou troisième année',
        'Bases de programmation dans un langage',
        'Aucune expérience demandée'
      ]
    },
    en: {
      description: 'For two months, you discover mobile development on a guided tour application. It is a good first contact with working life.',
      responsibilities: [
        'Create two or three screens with Flutter',
        'Display data from an API',
        'Test the application on several phones',
        'Keep a journal of your internship'
      ],
      qualifications: [
        'First, second or third-year student',
        'Programming basics in one language',
        'No experience required'
      ]
    }
  },
  9: {
    fr: {
      description: 'Vous aidez à renforcer la sécurité des serveurs de l’entreprise. Vous travaillez dans un environnement de test, sans risque pour les systèmes réels.',
      responsibilities: [
        'Faire l’inventaire des serveurs',
        'Automatiser des contrôles avec Python',
        'Rédiger des règles de configuration',
        'Présenter un plan d’amélioration'
      ],
      qualifications: [
        'Dernière année en réseaux ou en sécurité',
        'À l’aise avec la ligne de commande Linux',
        'Sens de la confidentialité'
      ]
    },
    en: {
      description: 'You help strengthen the security of the company’s servers. You work in a test environment, with no risk for the real systems.',
      responsibilities: [
        'List the servers',
        'Automate checks with Python',
        'Write configuration rules',
        'Present an improvement plan'
      ],
      qualifications: [
        'Final year in networks or security',
        'Comfortable with the Linux command line',
        'Sense of confidentiality'
      ]
    }
  },
  10: {
    fr: {
      description: 'Vous repensez le parcours d’achat d’une boutique en ligne d’artisanat. Vous rencontrez de vrais utilisateurs et testez vos maquettes avec eux.',
      responsibilities: [
        'Mener des entretiens avec des utilisateurs',
        'Créer des maquettes avec Figma',
        'Construire une petite bibliothèque de composants',
        'Tester et améliorer vos écrans'
      ],
      qualifications: [
        'Dernière année en design, multimédia ou informatique',
        'Un portfolio, même court',
        'Sens de l’écoute'
      ]
    },
    en: {
      description: 'You redesign the buying journey of an online craft shop. You meet real users and test your mock-ups with them.',
      responsibilities: [
        'Interview users',
        'Create mock-ups with Figma',
        'Build a small component library',
        'Test and improve your screens'
      ],
      qualifications: [
        'Final year in design, multimedia or computer science',
        'A portfolio, even a short one',
        'Good listening skills'
      ]
    }
  },
  11: {
    fr: {
      description: 'Vous aidez une petite équipe à faire connaître ses contenus sur internet. Le stage se fait à distance, avec un point chaque matin.',
      responsibilities: [
        'Trouver des mots-clés utiles',
        'Créer des visuels avec Canva',
        'Suivre les résultats dans Excel',
        'Proposer des idées de contenus'
      ],
      qualifications: [
        'Étudiant en marketing, commerce ou communication',
        'Bonne expression écrite en français',
        'Connexion internet stable'
      ]
    },
    en: {
      description: 'You help a small team promote its content online. The internship is remote, with a call every morning.',
      responsibilities: [
        'Find useful keywords',
        'Create visuals with Canva',
        'Track the results in Excel',
        'Suggest content ideas'
      ],
      qualifications: [
        'Marketing, business or communication student',
        'Good written French',
        'Stable internet connection'
      ]
    }
  },
  12: {
    fr: {
      description: 'Vous améliorez le suivi mensuel du budget de l’entreprise. Vous apprenez le métier avec un contrôleur de gestion.',
      responsibilities: [
        'Comparer le budget prévu et les dépenses',
        'Automatiser un rapport dans Excel',
        'Créer un tableau de bord Power BI',
        'Rédiger une synthèse chaque mois'
      ],
      qualifications: [
        'Dernière année en finance, gestion ou comptabilité',
        'Très à l’aise avec les tableurs',
        'Discrétion et rigueur'
      ]
    },
    en: {
      description: 'You improve the monthly follow-up of the company’s budget. You learn the job with a management controller.',
      responsibilities: [
        'Compare the planned budget with the expenses',
        'Automate a report in Excel',
        'Create a Power BI dashboard',
        'Write a summary every month'
      ],
      qualifications: [
        'Final year in finance, management or accounting',
        'Very comfortable with spreadsheets',
        'Discretion and rigour'
      ]
    }
  },
  13: {
    fr: {
      description: 'Vous construisez des interfaces web pour plusieurs clients, à distance. Un développeur confirmé relit votre code et vous aide à progresser.',
      responsibilities: [
        'Transformer des maquettes en pages Angular',
        'Créer des composants accessibles et adaptés au mobile',
        'Corriger des anomalies',
        'Estimer vos tâches avec l’équipe'
      ],
      qualifications: [
        'Diplôme en informatique ou formation équivalente',
        'Un projet Angular à montrer',
        'Autonomie dans le travail à distance'
      ]
    },
    en: {
      description: 'You build web interfaces for several clients, remotely. A senior developer reviews your code and helps you progress.',
      responsibilities: [
        'Turn mock-ups into Angular pages',
        'Create accessible, mobile-friendly components',
        'Fix bugs',
        'Estimate your tasks with the team'
      ],
      qualifications: [
        'Degree in computer science or equivalent training',
        'An Angular project to show',
        'Independence in remote work'
      ]
    }
  },
  14: {
    fr: {
      description: 'Vous aidez les utilisateurs à résoudre leurs problèmes informatiques. Vous apprenez vite, car chaque journée est différente.',
      responsibilities: [
        'Répondre aux demandes des utilisateurs',
        'Installer et configurer des postes',
        'Vérifier l’état des serveurs',
        'Rédiger des guides simples'
      ],
      qualifications: [
        'BTS ou licence en informatique',
        'Patience et sens du contact',
        'Permis de conduire apprécié'
      ]
    },
    en: {
      description: 'You help users solve their computer problems. You learn fast, because every day is different.',
      responsibilities: [
        'Answer users’ requests',
        'Install and configure workstations',
        'Check the state of the servers',
        'Write simple guides'
      ],
      qualifications: [
        'Technical diploma or bachelor’s degree in computer science',
        'Patience and people skills',
        'Driving licence appreciated'
      ]
    }
  },
  15: {
    fr: {
      description: 'Vous partagez votre temps entre vos cours et l’entreprise. Vous aidez l’équipe à installer ses applications plus vite et plus souvent.',
      responsibilities: [
        'Créer des images Docker',
        'Automatiser les installations',
        'Surveiller les applications',
        'Documenter ce que vous mettez en place'
      ],
      qualifications: [
        'Inscription dans une formation en alternance',
        'Bases de Linux et de Git',
        'Envie de comprendre comment tout fonctionne'
      ]
    },
    en: {
      description: 'You share your time between your courses and the company. You help the team release its applications faster and more often.',
      responsibilities: [
        'Create Docker images',
        'Automate the installations',
        'Monitor the applications',
        'Document what you set up'
      ],
      qualifications: [
        'Enrolment in a work-study programme',
        'Basics of Linux and Git',
        'Desire to understand how everything works'
      ]
    }
  },
  16: {
    fr: {
      description: 'Vous animez les réseaux sociaux d’une boutique en ligne et répondez à sa communauté. Le poste convient à un premier emploi.',
      responsibilities: [
        'Préparer un calendrier de publications',
        'Créer des visuels avec Canva',
        'Répondre aux messages',
        'Suivre les résultats et les expliquer'
      ],
      qualifications: [
        'Licence en communication ou en marketing',
        'Très bon français écrit, arabe courant',
        'Créativité et réactivité'
      ]
    },
    en: {
      description: 'You run the social networks of an online shop and answer its community. The position suits a first job.',
      responsibilities: [
        'Prepare a publication calendar',
        'Create visuals with Canva',
        'Answer messages',
        'Track the results and explain them'
      ],
      qualifications: [
        'Bachelor’s degree in communication or marketing',
        'Very good written French, fluent Arabic',
        'Creativity and responsiveness'
      ]
    }
  },
  17: {
    fr: {
      description: 'Vous faites évoluer une plateforme de réservation construite avec Java et Spring Boot. Vous accompagnez aussi un stagiaire.',
      responsibilities: [
        'Concevoir de nouveaux services',
        'Améliorer les performances',
        'Relire le code de l’équipe',
        'Préparer les mises en service avec Docker'
      ],
      qualifications: [
        'Diplôme en informatique',
        'Deux ans d’expérience avec Spring Boot',
        'Goût pour le partage des connaissances'
      ]
    },
    en: {
      description: 'You develop a booking platform built with Java and Spring Boot. You also support an intern.',
      responsibilities: [
        'Design new services',
        'Improve performance',
        'Review the team’s code',
        'Prepare releases with Docker'
      ],
      qualifications: [
        'Degree in computer science',
        'Two years of experience with Spring Boot',
        'Enjoyment of sharing knowledge'
      ]
    }
  },
  18: {
    fr: {
      description: 'Vous créez une application de prise de rendez-vous, de la base de données à l’interface. Le sujet est prêt et peut être adapté à votre école.',
      responsibilities: [
        'Rédiger le cahier des charges avec votre encadrant',
        'Développer l’interface avec Angular',
        'Développer l’API avec Spring Boot',
        'Préparer une démonstration finale'
      ],
      qualifications: [
        'Dernière année de licence, de master ou d’école d’ingénieurs',
        'Bases de Java et de JavaScript',
        'Travail régulier et bonne communication'
      ]
    },
    en: {
      description: 'You create an appointment booking application, from the database to the interface. The topic is ready and can be adapted to your school.',
      responsibilities: [
        'Write the specification with your supervisor',
        'Build the interface with Angular',
        'Build the API with Spring Boot',
        'Prepare a final demonstration'
      ],
      qualifications: [
        'Final year of a bachelor’s, master’s or engineering degree',
        'Basics of Java and JavaScript',
        'Steady work and good communication'
      ]
    }
  }
};
