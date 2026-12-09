// Second batch of the catalogue: advanced calisthenics skills (levers, planche, flag, HSPU, one-arm work),
// explosive variations, more core/legs/mobility/cardio, and the gym basics. Descriptions written for this app.
import type { Ex, Objective } from './types';

export const EXTRA_EQUIPMENT: [string, string][] = [
  ['weight-belt', 'Ceinture ou gilet de lest'],
  ['ab-wheel', 'Roue abdominale'],
  ['cable', 'Poulie ou machine'],
  ['kettlebell', 'Kettlebell'],
];

export const EXTRA_EXERCISES: Ex[] = [
  // ---------- push: explosive and advanced ----------
  { slug: 'explosive-push-up', name: 'Pompe explosive', cat: 'strength', disc: 'calisthenics', diff: 5, q: [6, 0, 3, 1], mu: ['chest', 'triceps', 'shoulders'], desc: 'Pompe poussée le plus fort possible : les mains quittent presque le sol en haut.', cues: ['Descente contrôlée', 'Poussée maximale vers le haut'] },
  { slug: 'clap-push-up', name: 'Pompe claquée', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 0,3, 2], mu: ['chest', 'triceps', 'shoulders'], desc: 'Pompe explosive avec un clap des mains en l’air avant de se réceptionner.', cues: ['Réception bras légèrement fléchis', 'Corps gainé pendant le vol'] },
  { slug: 'double-clap-push-up', name: 'Pompe double clap', cat: 'strength', disc: 'calisthenics', diff: 8, q: [8, 0, 3, 3], mu: ['chest', 'triceps', 'shoulders'], desc: 'Deux claps en l’air, devant la poitrine puis dans le dos ou deux fois devant.', cues: ['Poussée très haute', 'Mains prêtes tôt pour la réception'] },
  { slug: 'superman-push-up', name: 'Pompe superman', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 0, 3, 4], mu: ['chest', 'triceps', 'abs'], desc: 'Pompe si explosive que mains et pieds décollent, bras tendus devant, corps à l’horizontale.', cues: ['Pousser avec bras et pieds en même temps', 'Gainage total'] },
  { slug: 'hindu-push-up', name: 'Pompe hindoue', cat: 'strength', disc: 'calisthenics', diff: 4, q: [5, 4, 2, 1], mu: ['chest', 'shoulders', 'triceps'], desc: 'Depuis le V inversé, plonger la poitrine vers l’avant entre les mains puis finir buste ouvert.', cues: ['Mouvement fluide', 'Hanches qui descendent en fin de mouvement'] },
  { slug: 'spiderman-push-up', name: 'Pompe spiderman', cat: 'strength', disc: 'calisthenics', diff: 4, q: [5, 3, 1, 2], mu: ['chest', 'obliques', 'hip-flexors'], uni: true, desc: 'À la descente, amener un genou vers le coude du même côté.', cues: ['Alterner les côtés', 'Hanches basses'] },
  { slug: 'ring-push-up', name: 'Pompe aux anneaux', cat: 'strength', disc: 'calisthenics', diff: 4, q: [6, 1, 1, 4], mu: ['chest', 'triceps', 'shoulders'], eq: ['rings'], desc: 'Pompe les mains sur des anneaux bas : il faut aussi les stabiliser.', cues: ['Anneaux près du corps', 'Tourner les paumes vers l’avant en haut'] },
  { slug: 'typewriter-push-up', name: 'Pompe machine à écrire', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 2, 1, 2], mu: ['chest', 'triceps'], desc: 'Mains larges : descendre, glisser d’un côté à l’autre en restant bas, puis remonter.', cues: ['Rester près du sol pendant le passage'] },
  { slug: 'tiger-bend-push-up', name: 'Pompe tiger bend', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 1, 0, 4], mu: ['triceps', 'shoulders'], desc: 'Depuis l’appui sur les avant-bras, pousser jusqu’aux bras tendus sur les mains.', cues: ['Épaules au-dessus des mains', 'Gainage serré'] },
  { slug: 'planche-lean', name: 'Planche lean', cat: 'strength', disc: 'calisthenics', diff: 4, unit: 'seconds', q: [6, 1, 0, 3], mu: ['shoulders', 'chest', 'abs'], desc: 'En position de pompe bras tendus, pencher les épaules loin devant les mains et tenir.', cues: ['Omoplates écartées', 'Bras verrouillés'] },
  { slug: 'frog-stand', name: 'Grenouille', cat: 'balance', disc: 'calisthenics', diff: 2, unit: 'seconds', q: [3, 2, 0, 5], mu: ['shoulders', 'forearms', 'abs'], desc: 'Accroupi, mains au sol, genoux posés sur les coudes, basculer pour décoller les pieds.', cues: ['Regarder devant', 'Bascule progressive'] },
  { slug: 'tuck-planche', name: 'Planche groupée', cat: 'skill', disc: 'calisthenics', diff: 6, unit: 'seconds', q: [8, 1, 0, 6], mu: ['shoulders', 'chest', 'abs'], desc: 'Genoux contre la poitrine, tout le corps décollé du sol en appui sur les mains.', cues: ['Bras tendus', 'Dos arrondi, omoplates écartées'] },
  { slug: 'adv-tuck-planche', name: 'Planche groupée avancée', cat: 'skill', disc: 'calisthenics', diff: 7, unit: 'seconds', q: [9, 1, 0, 7], mu: ['shoulders', 'chest', 'abs'], desc: 'Comme la planche groupée, mais dos plat et hanches à hauteur des épaules.', cues: ['Ouvrir l’angle de hanche petit à petit'] },
  { slug: 'straddle-planche', name: 'Planche jambes écartées', cat: 'skill', disc: 'calisthenics', diff: 9, unit: 'seconds', q: [10, 3, 0, 8], mu: ['shoulders', 'chest', 'abs', 'glutes'], desc: 'Corps à l’horizontale, jambes tendues et écartées, en appui sur les mains.', cues: ['Fessiers serrés', 'Épaules projetées devant'] },
  { slug: 'full-planche', name: 'Planche complète', cat: 'skill', disc: 'calisthenics', diff: 10, unit: 'seconds', q: [10, 2, 0, 9], mu: ['shoulders', 'chest', 'abs', 'glutes'], desc: 'Corps entier à l’horizontale, jambes serrées, seules les mains touchent le sol.', cues: ['Ligne droite des épaules aux pieds'] },
  { slug: 'tuck-planche-push-up', name: 'Pompe en planche groupée', cat: 'skill', disc: 'calisthenics', diff: 8, q: [9, 1, 0, 7], mu: ['shoulders', 'chest', 'triceps'], desc: 'Pompes en gardant la position de planche groupée, sans poser les pieds.', cues: ['Descente lente', 'Garder la bascule vers l’avant'] },
  { slug: 'planche-push-up', name: 'Pompe en planche', cat: 'skill', disc: 'calisthenics', diff: 10, q: [10, 1, 0, 8], mu: ['shoulders', 'chest', 'triceps'], desc: 'Pompes en planche complète ou écartée, pieds toujours en l’air.', cues: ['Amplitude contrôlée'] },
  { slug: 'maltese', name: 'Maltaise', cat: 'skill', disc: 'gymnastics', diff: 10, unit: 'seconds', q: [10, 2, 0, 9], mu: ['shoulders', 'chest', 'biceps'], desc: 'Planche avec les mains très écartées, corps au ras du sol.', cues: ['Bras tendus', 'Coudes verrouillés'] },
  { slug: 'elevated-pike-push-up', name: 'Pompe pike surélevée', cat: 'strength', disc: 'calisthenics', diff: 5, q: [7, 2, 1, 3], mu: ['shoulders', 'triceps'], eq: ['bench|box'], desc: 'Pompe en pike avec les pieds sur un support : plus de poids sur les épaules.', cues: ['Hanches au-dessus des épaules', 'Tête devant les mains en bas'] },
  { slug: 'wall-hspu', name: 'Pompe en équilibre au mur', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 1, 1, 5], mu: ['shoulders', 'triceps'], eq: ['wall'], desc: 'En poirier contre le mur, descendre la tête vers le sol puis pousser.', cues: ['Coussin sous la tête au début', 'Coudes pas trop ouverts'] },
  { slug: 'deficit-hspu', name: 'Pompe en équilibre avec déficit', cat: 'strength', disc: 'calisthenics', diff: 8, q: [9, 2, 1, 5], mu: ['shoulders', 'triceps'], eq: ['wall', 'parallettes|box'], desc: 'Pompe en équilibre au mur, mains surélevées pour descendre plus bas que le niveau des mains.', cues: ['Amplitude complète'] },
  { slug: 'freestanding-hspu', name: 'Pompe en équilibre libre', cat: 'skill', disc: 'gymnastics', diff: 10, q: [10, 2, 1, 9], mu: ['shoulders', 'triceps', 'abs'], desc: 'Pompe en équilibre sans mur : force et équilibre en même temps.', cues: ['Corriger avec les doigts', 'Descente lente'] },
  { slug: 'straight-bar-dip', name: 'Dips à la barre droite', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 1, 1, 3], mu: ['triceps', 'chest', 'shoulders'], eq: ['pullup-bar'], desc: 'En appui sur une barre droite, descendre la poitrine vers la barre puis repousser.', cues: ['Se pencher vers l’avant', 'Coudes vers l’arrière'] },
  { slug: 'korean-dip', name: 'Dips coréens', cat: 'strength', disc: 'calisthenics', diff: 7, q: [7, 4, 1, 4], mu: ['shoulders', 'triceps'], eq: ['pullup-bar|dip-bars'], desc: 'Barre derrière le dos, mains en appui, descendre en ouvrant les épaules puis remonter.', cues: ['Progresser doucement : épaules très sollicitées'] },
  { slug: 'impossible-dip', name: 'Dips impossibles', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 2, 0, 4], mu: ['triceps'], eq: ['dip-bars'], desc: 'Descendre jusqu’à poser les avant-bras sur les barres, puis remonter bras tendus.', cues: ['Coudes serrés', 'Contrôle total'] },
  { slug: 'bulgarian-dip', name: 'Dips bulgares aux anneaux', cat: 'strength', disc: 'gymnastics', diff: 7, q: [8, 4, 1, 5], mu: ['chest', 'shoulders', 'triceps'], eq: ['rings'], desc: 'Dips aux anneaux en écartant les anneaux en bas pour une amplitude maximale.', cues: ['Descente lente', 'Ne pas forcer l’étirement'] },

  // ---------- pull: advanced and levers ----------
  { slug: 'table-row', name: 'Rowing sous une table', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 0, 1, 1], mu: ['upper-back', 'lats', 'biceps'], desc: 'Allongé sous une table solide, mains au bord du plateau, tirer la poitrine vers la table.', cues: ['Vérifier que la table ne bascule pas', 'Corps gainé', 'Coudes vers l’arrière'] },
  { slug: 'door-row', name: 'Tirage à la porte', cat: 'strength', disc: 'calisthenics', diff: 1, q: [3, 0, 1, 1], mu: ['upper-back', 'biceps', 'lats'], desc: 'Une serviette passée autour des deux poignées d’une porte bien fermée, pieds près de la porte, se pencher en arrière puis tirer.', cues: ['Porte fermée à clé', 'Plus les pieds avancent, plus c’est dur'] },
  { slug: 'ring-row', name: 'Rowing aux anneaux', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 0, 1, 2], mu: ['upper-back', 'biceps', 'lats'], eq: ['rings'], desc: 'Corps incliné sous les anneaux, tirer la poitrine vers les mains.', cues: ['Corps gainé', 'Coudes près du corps'] },
  { slug: 'wide-pull-up', name: 'Traction prise large', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 1, 1, 1], mu: ['lats', 'upper-back'], eq: ['pullup-bar'], desc: 'Traction avec les mains nettement plus écartées que les épaules.', cues: ['Poitrine vers la barre', 'Pas d’élan'] },
  { slug: 'chest-to-bar', name: 'Traction poitrine à la barre', cat: 'strength', disc: 'calisthenics', diff: 6, q: [8, 0, 1, 1], mu: ['lats', 'upper-back', 'biceps'], eq: ['pullup-bar'], desc: 'Traction jusqu’à toucher la barre avec le haut de la poitrine.', cues: ['Tirer les coudes vers les hanches'] },
  { slug: 'explosive-pull-up', name: 'Traction explosive', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 0, 2, 1], mu: ['lats', 'biceps'], eq: ['pullup-bar'], desc: 'Tirer le plus vite possible pour monter la poitrine au-dessus de la barre.', cues: ['Départ bras tendus', 'Accélérer jusqu’en haut'] },
  { slug: 'high-pull-up', name: 'Traction haute', cat: 'strength', disc: 'calisthenics', diff: 8, q: [9, 0, 2, 2], mu: ['lats', 'upper-back', 'biceps'], eq: ['pullup-bar'], desc: 'Traction explosive jusqu’à amener la barre au niveau du nombril.', cues: ['Pousser la barre vers le bas en fin de tirage'] },
  { slug: 'commando-pull-up', name: 'Traction commando', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 0, 1, 2], mu: ['lats', 'biceps', 'obliques'], eq: ['pullup-bar'], desc: 'Mains l’une derrière l’autre sur la barre, tirer la tête d’un côté puis de l’autre.', cues: ['Alterner les côtés'] },
  { slug: 'typewriter-pull-up', name: 'Traction machine à écrire', cat: 'strength', disc: 'calisthenics', diff: 8, q: [9, 1, 1, 2], mu: ['lats', 'biceps'], eq: ['pullup-bar'], desc: 'En haut de la traction, glisser d’une main à l’autre en restant au niveau de la barre.', cues: ['Rester haut pendant le passage'] },
  { slug: 'one-arm-negative', name: 'Négative à un bras', cat: 'strength', disc: 'calisthenics', diff: 8, q: [9, 0, 0, 2], mu: ['lats', 'biceps', 'forearms'], eq: ['pullup-bar'], uni: true, desc: 'Monter avec deux bras, puis descendre le plus lentement possible sur un seul.', cues: ['Viser 5 à 10 secondes', 'Épaule engagée'] },
  { slug: 'one-arm-pull-up', name: 'Traction à un bras', cat: 'skill', disc: 'calisthenics', diff: 10, q: [10, 0, 1, 3], mu: ['lats', 'biceps', 'forearms'], eq: ['pullup-bar'], uni: true, desc: 'Traction complète sur un seul bras, l’autre libre.', cues: ['Corps légèrement tourné', 'Gainage serré'] },
  { slug: 'tuck-front-lever', name: 'Front lever groupé', cat: 'skill', disc: 'calisthenics', diff: 5, unit: 'seconds', q: [7, 1, 0, 4], mu: ['lats', 'abs', 'upper-back'], eq: ['pullup-bar|rings'], desc: 'Suspendu bras tendus, genoux contre la poitrine, dos à l’horizontale.', cues: ['Bras tendus', 'Omoplates basses'] },
  { slug: 'adv-tuck-front-lever', name: 'Front lever groupé avancé', cat: 'skill', disc: 'calisthenics', diff: 6, unit: 'seconds', q: [8, 1, 0, 5], mu: ['lats', 'abs', 'upper-back'], eq: ['pullup-bar|rings'], desc: 'Comme le front lever groupé, mais dos plat et cuisses à angle droit avec le buste.', cues: ['Dos plat', 'Hanches à hauteur des épaules'] },
  { slug: 'one-leg-front-lever', name: 'Front lever une jambe', cat: 'skill', disc: 'calisthenics', diff: 7, unit: 'seconds', q: [9, 2, 0, 6], mu: ['lats', 'abs', 'upper-back'], eq: ['pullup-bar|rings'], desc: 'Front lever avec une jambe tendue et l’autre pliée.', cues: ['Alterner la jambe tendue'] },
  { slug: 'straddle-front-lever', name: 'Front lever jambes écartées', cat: 'skill', disc: 'calisthenics', diff: 8, unit: 'seconds', q: [9, 3, 0, 7], mu: ['lats', 'abs', 'upper-back', 'glutes'], eq: ['pullup-bar|rings'], desc: 'Corps à l’horizontale sous la barre, jambes tendues et écartées.', cues: ['Fessiers serrés', 'Pointes tendues'] },
  { slug: 'full-front-lever', name: 'Front lever complet', cat: 'skill', disc: 'calisthenics', diff: 9, unit: 'seconds', q: [10, 2, 0, 8], mu: ['lats', 'abs', 'upper-back', 'glutes'], eq: ['pullup-bar|rings'], desc: 'Corps entier tendu à l’horizontale sous la barre, jambes serrées.', cues: ['Ligne droite', 'Pousser la barre vers les hanches'] },
  { slug: 'front-lever-raise', name: 'Montée en front lever', cat: 'skill', disc: 'calisthenics', diff: 7, q: [9, 1, 0, 5], mu: ['lats', 'abs'], eq: ['pullup-bar|rings'], desc: 'Depuis la suspension, monter le corps tendu (ou groupé) jusqu’au front lever et redescendre.', cues: ['Bras tendus', 'Descente lente'] },
  { slug: 'tuck-front-lever-row', name: 'Rowing en front lever groupé', cat: 'skill', disc: 'calisthenics', diff: 7, q: [9, 1, 0, 5], mu: ['lats', 'upper-back', 'biceps'], eq: ['pullup-bar|rings'], desc: 'En front lever groupé, tirer la barre vers le ventre puis tendre les bras.', cues: ['Garder le dos à l’horizontale'] },
  { slug: 'front-lever-pull-up', name: 'Traction en front lever', cat: 'skill', disc: 'calisthenics', diff: 10, q: [10, 1, 0, 8], mu: ['lats', 'abs', 'biceps'], eq: ['pullup-bar|rings'], desc: 'Depuis le front lever, tirer jusqu’à une traction tout en restant à l’horizontale.', cues: ['Commencer groupé'] },
  { slug: 'german-hang', name: 'German hang', cat: 'flexibility', disc: 'gymnastics', diff: 3, unit: 'seconds', q: [2, 7, 0, 2], mu: ['shoulders', 'chest'], eq: ['pullup-bar|rings'], desc: 'Suspendu, passer les jambes entre les bras et laisser le corps descendre derrière : épaules en extension.', cues: ['Entrer doucement', 'Respirer'] },
  { slug: 'skin-the-cat', name: 'Skin the cat', cat: 'skill', disc: 'gymnastics', diff: 4, q: [5, 6, 0, 3], mu: ['shoulders', 'lats', 'abs'], eq: ['pullup-bar|rings'], desc: 'Passer les jambes entre les bras jusqu’au german hang, puis revenir.', cues: ['Mouvement lent', 'Bras tendus'] },
  { slug: 'tuck-back-lever', name: 'Back lever groupé', cat: 'skill', disc: 'gymnastics', diff: 5, unit: 'seconds', q: [6, 4, 0, 5], mu: ['shoulders', 'biceps', 'chest'], eq: ['pullup-bar|rings'], desc: 'Ventre vers le sol sous la barre, genoux groupés, dos à l’horizontale.', cues: ['Bras tendus', 'Biceps préparés'] },
  { slug: 'adv-tuck-back-lever', name: 'Back lever groupé avancé', cat: 'skill', disc: 'gymnastics', diff: 6, unit: 'seconds', q: [7, 4, 0, 6], mu: ['shoulders', 'biceps', 'chest'], eq: ['pullup-bar|rings'], desc: 'Back lever groupé avec le dos bien plat et les hanches ouvertes à 90°.', cues: ['Dos plat'] },
  { slug: 'straddle-back-lever', name: 'Back lever jambes écartées', cat: 'skill', disc: 'gymnastics', diff: 7, unit: 'seconds', q: [8, 5, 0, 7], mu: ['shoulders', 'biceps', 'chest', 'glutes'], eq: ['pullup-bar|rings'], desc: 'Corps à l’horizontale face au sol, jambes tendues écartées.', cues: ['Fessiers serrés'] },
  { slug: 'full-back-lever', name: 'Back lever complet', cat: 'skill', disc: 'gymnastics', diff: 8, unit: 'seconds', q: [9, 4, 0, 8], mu: ['shoulders', 'biceps', 'chest', 'glutes'], eq: ['pullup-bar|rings'], desc: 'Corps entier tendu à l’horizontale face au sol, jambes serrées.', cues: ['Ligne droite', 'Pas de cambrure'] },
  { slug: 'hefesto', name: 'Hefesto', cat: 'skill', disc: 'calisthenics', diff: 10, q: [10, 4, 0, 6], mu: ['biceps', 'shoulders', 'chest'], eq: ['pullup-bar|rings'], desc: 'Depuis la suspension dos à la barre, remonter jusqu’à l’appui au-dessus de la barre par l’arrière.', cues: ['Biceps très préparés', 'Progresser par négatives'] },
  { slug: 'jumping-muscle-up', name: 'Muscle-up avec élan', cat: 'skill', disc: 'calisthenics', diff: 6, q: [7, 1, 2, 2], mu: ['lats', 'triceps', 'chest'], eq: ['pullup-bar'], desc: 'Muscle-up aidé par un saut ou un balancement pour apprendre la transition.', cues: ['Tirer vers les hanches', 'Basculer les poignets vite'] },
  { slug: 'negative-muscle-up', name: 'Muscle-up négatif', cat: 'skill', disc: 'calisthenics', diff: 7, q: [8, 1, 0, 2], mu: ['lats', 'triceps', 'chest'], eq: ['pullup-bar'], desc: 'Partir en appui au-dessus de la barre et redescendre lentement à travers la transition.', cues: ['Rester près de la barre'] },
  { slug: 'ring-muscle-up', name: 'Muscle-up aux anneaux', cat: 'skill', disc: 'gymnastics', diff: 9, q: [9, 2, 2, 5], mu: ['lats', 'triceps', 'chest'], eq: ['rings'], desc: 'Muscle-up aux anneaux avec fausse prise : traction, transition puis dips.', cues: ['Fausse prise', 'Anneaux près du corps'] },
  { slug: 'vertical-flag', name: 'Drapeau vertical', cat: 'skill', disc: 'calisthenics', diff: 6, unit: 'seconds', q: [7, 2, 0, 6], mu: ['obliques', 'lats', 'shoulders'], eq: ['pullup-bar'], desc: 'Mains sur un poteau ou un montant, corps tenu à la verticale, pieds en l’air.', cues: ['Bras du bas qui pousse, bras du haut qui tire'] },
  { slug: 'tuck-flag', name: 'Drapeau groupé', cat: 'skill', disc: 'calisthenics', diff: 7, unit: 'seconds', q: [8, 2, 0, 7], mu: ['obliques', 'lats', 'shoulders'], eq: ['pullup-bar'], desc: 'Drapeau humain avec les genoux groupés contre la poitrine.', cues: ['Hanches au niveau des épaules'] },
  { slug: 'straddle-flag', name: 'Drapeau jambes écartées', cat: 'skill', disc: 'calisthenics', diff: 8, unit: 'seconds', q: [9, 3, 0, 8], mu: ['obliques', 'lats', 'shoulders'], eq: ['pullup-bar'], desc: 'Drapeau humain jambes tendues et écartées.', cues: ['Pousser fort avec le bras du bas'] },
  { slug: 'human-flag', name: 'Drapeau humain', cat: 'skill', disc: 'calisthenics', diff: 9, unit: 'seconds', q: [10, 3, 0, 9], mu: ['obliques', 'lats', 'shoulders'], eq: ['pullup-bar'], desc: 'Corps tendu à l’horizontale sur le côté, tenu seulement par les mains sur un poteau.', cues: ['Ligne droite', 'Fessiers et abdos serrés'] },
  { slug: 'iron-cross', name: 'Croix de fer', cat: 'skill', disc: 'gymnastics', diff: 10, unit: 'seconds', q: [10, 2, 0, 8], mu: ['chest', 'lats', 'biceps', 'shoulders'], eq: ['rings'], desc: 'Aux anneaux, bras tendus à l’horizontale de chaque côté, corps vertical.', cues: ['Progresser avec des élastiques', 'Tendons à préparer longtemps'] },

  // ---------- core ----------
  { slug: 'side-plank', name: 'Planche latérale', cat: 'strength', disc: 'calisthenics', diff: 2, unit: 'seconds', q: [3, 0, 1, 3], mu: ['obliques', 'abs'], eq: ['mat'], uni: true, desc: 'En appui sur un avant-bras et le côté des pieds, corps droit.', cues: ['Hanches hautes', 'Changer de côté'] },
  { slug: 'hollow-rock', name: 'Hollow rock', cat: 'strength', disc: 'gymnastics', diff: 4, q: [4, 1, 2, 2], mu: ['abs', 'hip-flexors'], eq: ['mat'], desc: 'En position hollow, se balancer d’avant en arrière sans perdre la forme.', cues: ['Bas du dos collé'] },
  { slug: 'arch-hold', name: 'Superman tenu', cat: 'strength', disc: 'gymnastics', diff: 2, unit: 'seconds', q: [3, 2, 0, 1], mu: ['lower-back', 'glutes', 'upper-back'], eq: ['mat'], desc: 'À plat ventre, décoller bras et jambes tendus et tenir.', cues: ['Regard vers le sol', 'Fessiers serrés'] },
  { slug: 'tuck-l-sit', name: 'L-sit groupé', cat: 'strength', disc: 'gymnastics', diff: 4, unit: 'seconds', q: [5, 2, 0, 3], mu: ['abs', 'hip-flexors', 'triceps'], desc: 'En appui sur les mains, genoux groupés devant la poitrine, fesses décollées.', cues: ['Épaules basses'] },
  { slug: 'one-leg-l-sit', name: 'L-sit une jambe', cat: 'strength', disc: 'gymnastics', diff: 5, unit: 'seconds', q: [6, 3, 0, 3], mu: ['abs', 'hip-flexors', 'triceps'], desc: 'L-sit avec une jambe tendue et l’autre groupée.', cues: ['Alterner les jambes'] },
  { slug: 'toes-to-bar', name: 'Pieds à la barre', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 4, 1, 1], mu: ['abs', 'hip-flexors', 'lats'], eq: ['pullup-bar'], desc: 'Suspendu, monter les pieds jusqu’à toucher la barre, jambes tendues.', cues: ['Pas de balancier', 'Enrouler le bassin'] },
  { slug: 'windshield-wiper', name: 'Essuie-glaces', cat: 'strength', disc: 'calisthenics', diff: 8, q: [8, 3, 0, 3], mu: ['obliques', 'abs'], eq: ['pullup-bar'], desc: 'Jambes en haut près de la barre, les faire basculer d’un côté à l’autre.', cues: ['Contrôler la rotation'] },
  { slug: 'tuck-dragon-flag', name: 'Dragon flag groupé', cat: 'strength', disc: 'calisthenics', diff: 6, q: [6, 1, 0, 2], mu: ['abs', 'lower-back'], eq: ['bench'], desc: 'Dragon flag avec les genoux pliés pour raccourcir le levier.', cues: ['Descente lente'] },
  { slug: 'ab-wheel-rollout', name: 'Roulette abdominale à genoux', cat: 'strength', disc: 'calisthenics', diff: 5, q: [6, 2, 0, 2], mu: ['abs', 'lats'], eq: ['ab-wheel'], desc: 'À genoux, rouler la roue vers l’avant en gardant le dos plat, puis revenir.', cues: ['Ne pas creuser le dos'] },
  { slug: 'standing-ab-wheel', name: 'Roulette abdominale debout', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 2, 0, 3], mu: ['abs', 'lats'], eq: ['ab-wheel'], desc: 'Debout, rouler jusqu’à l’horizontale et revenir sans poser les genoux.', cues: ['Progression par négatives'] },
  { slug: 'pike-compression', name: 'Compression en pike', cat: 'flexibility', disc: 'gymnastics', diff: 3, q: [3, 5, 0, 1], mu: ['abs', 'hip-flexors'], eq: ['mat'], desc: 'Assis jambes tendues, mains au sol près des genoux, soulever les pieds.', cues: ['Jambes tendues', 'Buste penché'] },
  { slug: 'v-sit', name: 'V-sit', cat: 'skill', disc: 'gymnastics', diff: 8, unit: 'seconds', q: [8, 7, 0, 5], mu: ['abs', 'hip-flexors', 'triceps'], desc: 'En appui sur les mains, jambes tendues montées au-dessus de l’horizontale.', cues: ['Pousser le sol', 'Compression maximale'] },
  { slug: 'manna', name: 'Manna', cat: 'skill', disc: 'gymnastics', diff: 10, unit: 'seconds', q: [10, 9, 0, 7], mu: ['abs', 'shoulders', 'hip-flexors'], desc: 'Mains derrière les fesses, jambes tendues remontées vers le visage, seules les mains touchent le sol.', cues: ['Épaules en extension', 'Très longue préparation'] },

  // ---------- legs ----------
  { slug: 'wall-sit', name: 'Chaise contre le mur', cat: 'strength', disc: 'calisthenics', diff: 1, unit: 'seconds', q: [3, 0, 1, 1], mu: ['quads'], eq: ['wall'], desc: 'Dos au mur, cuisses parallèles au sol, tenir la position.', cues: ['Genoux au-dessus des chevilles'] },
  { slug: 'step-up', name: 'Montée sur banc', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 1, 2, 3], mu: ['quads', 'glutes'], eq: ['box|bench'], uni: true, desc: 'Monter sur un banc en poussant sur la jambe avant, redescendre en contrôle.', cues: ['Pousser par le talon'] },
  { slug: 'cossack-squat', name: 'Squat cosaque', cat: 'strength', disc: 'mobility', diff: 4, q: [5, 6, 1, 4], mu: ['quads', 'glutes'], uni: true, desc: 'Pieds très écartés, descendre sur une jambe pendant que l’autre reste tendue.', cues: ['Talon au sol', 'Buste droit'] },
  { slug: 'jump-lunge', name: 'Fente sautée', cat: 'cardio', disc: 'calisthenics', diff: 4, q: [5, 2, 6, 3], mu: ['quads', 'glutes'], uni: true, desc: 'Fente, puis saut pour changer de jambe en l’air.', cues: ['Réception souple'] },
  { slug: 'box-jump', name: 'Saut sur box', cat: 'cardio', disc: 'calisthenics', diff: 4, q: [5, 1, 5, 3], mu: ['quads', 'glutes', 'calves'], eq: ['box'], desc: 'Sauter à pieds joints sur un support stable, redescendre en marchant.', cues: ['Réception silencieuse', 'Redescendre, ne pas sauter'] },
  { slug: 'broad-jump', name: 'Saut en longueur', cat: 'cardio', disc: 'calisthenics', diff: 5, q: [6, 1, 5, 2], mu: ['quads', 'glutes', 'hamstrings'], desc: 'Saut horizontal à pieds joints, le plus loin possible.', cues: ['Balancer les bras'] },
  { slug: 'single-leg-glute-bridge', name: 'Pont fessier une jambe', cat: 'strength', disc: 'calisthenics', diff: 3, q: [4, 1, 1, 2], mu: ['glutes', 'hamstrings'], eq: ['mat'], uni: true, desc: 'Pont fessier en poussant sur une seule jambe, l’autre tendue.', cues: ['Bassin droit'] },
  { slug: 'single-leg-calf-raise', name: 'Montée sur pointes une jambe', cat: 'strength', disc: 'calisthenics', diff: 3, q: [4, 1, 1, 4], mu: ['calves'], uni: true, desc: 'Montée sur la pointe d’un seul pied, idéalement sur une marche.', cues: ['Amplitude complète'] },
  { slug: 'sissy-squat', name: 'Sissy squat', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 3, 0, 4], mu: ['quads'], desc: 'Sur la pointe des pieds, genoux vers l’avant, buste incliné en arrière en ligne avec les cuisses.', cues: ['Se tenir au début'] },
  { slug: 'assisted-pistol', name: 'Pistol squat assisté', cat: 'strength', disc: 'calisthenics', diff: 6, q: [6, 4, 1, 5], mu: ['quads', 'glutes'], uni: true, desc: 'Pistol squat en se tenant à un support pour l’équilibre.', cues: ['Aide minimale'] },
  { slug: 'box-pistol', name: 'Pistol squat sur banc', cat: 'strength', disc: 'calisthenics', diff: 7, q: [7, 4, 1, 6], mu: ['quads', 'glutes'], eq: ['box|bench'], uni: true, desc: 'Descendre sur une jambe jusqu’à s’asseoir sur un banc, puis remonter.', cues: ['Baisser la hauteur au fil du temps'] },
  { slug: 'advanced-shrimp', name: 'Squat crevette avancé', cat: 'strength', disc: 'calisthenics', diff: 8, q: [8, 4, 1, 6], mu: ['quads', 'glutes'], uni: true, desc: 'Squat crevette en tenant le pied arrière avec les deux mains, genou qui touche le sol.', cues: ['Buste penché'] },
  { slug: 'dragon-pistol', name: 'Pistol dragon', cat: 'skill', disc: 'calisthenics', diff: 10, q: [9, 7, 0, 9], mu: ['quads', 'glutes', 'hip-flexors'], uni: true, desc: 'Pistol squat avec la jambe libre passée derrière la jambe d’appui.', cues: ['Grande mobilité de hanche nécessaire'] },
  { slug: 'natural-leg-extension', name: 'Extension de jambes au poids du corps', cat: 'strength', disc: 'calisthenics', diff: 8, q: [8, 2, 0, 3], mu: ['quads'], eq: ['mat'], desc: 'À genoux, se pencher en arrière corps droit puis revenir avec les quadriceps.', cues: ['Hanches tendues'] },

  // ---------- handstand ----------
  { slug: 'handstand-walk', name: 'Marche en équilibre', cat: 'skill', disc: 'gymnastics', diff: 9, unit: 'seconds', q: [6, 2, 2, 9], mu: ['shoulders', 'abs', 'forearms'], desc: 'Avancer sur les mains en équilibre.', cues: ['Petits pas', 'Corps aligné'] },
  { slug: 'press-to-handstand', name: 'Press en équilibre', cat: 'skill', disc: 'gymnastics', diff: 10, q: [9, 8, 0, 10], mu: ['shoulders', 'abs', 'hip-flexors'], desc: 'Monter en équilibre sans élan, jambes tendues, par la force et la compression.', cues: ['Épaules devant les mains'] },
  { slug: 'one-arm-handstand', name: 'Équilibre sur un bras', cat: 'skill', disc: 'gymnastics', diff: 10, unit: 'seconds', q: [8, 3, 0, 10], mu: ['shoulders', 'abs', 'forearms'], uni: true, desc: 'Équilibre tenu sur une seule main.', cues: ['Hanches au-dessus de la main'] },

  // ---------- gym basics ----------
  { slug: 'back-squat', name: 'Squat à la barre', cat: 'strength', disc: 'weights', diff: 5, q: [8, 2, 1, 3], mu: ['quads', 'glutes'], eq: ['barbell'], desc: 'Barre sur le haut du dos, descendre hanches sous les genoux puis remonter.', cues: ['Dos neutre', 'Genoux dans l’axe'] },
  { slug: 'deadlift', name: 'Soulevé de terre', cat: 'strength', disc: 'weights', diff: 6, q: [9, 2, 1, 2], mu: ['hamstrings', 'glutes', 'lower-back'], eq: ['barbell'], desc: 'Soulever la barre du sol jusqu’à être debout, dos plat.', cues: ['Barre près des tibias', 'Pousser le sol'] },
  { slug: 'romanian-deadlift', name: 'Soulevé de terre roumain', cat: 'strength', disc: 'weights', diff: 5, q: [7, 4, 0, 2], mu: ['hamstrings', 'glutes'], eq: ['barbell|dumbbells'], desc: 'Jambes presque tendues, descendre la charge le long des cuisses en reculant les hanches.', cues: ['Dos plat', 'Sentir l’étirement derrière les cuisses'] },
  { slug: 'bench-press', name: 'Développé couché', cat: 'strength', disc: 'weights', diff: 5, q: [8, 0, 0, 1], mu: ['chest', 'triceps', 'shoulders'], eq: ['barbell|dumbbells', 'bench'], desc: 'Allongé sur un banc, descendre la charge sur la poitrine puis pousser.', cues: ['Omoplates serrées', 'Pieds ancrés'] },
  { slug: 'overhead-press', name: 'Développé militaire', cat: 'strength', disc: 'weights', diff: 5, q: [8, 1, 0, 3], mu: ['shoulders', 'triceps'], eq: ['barbell|dumbbells'], desc: 'Debout, pousser la charge des épaules jusqu’au-dessus de la tête.', cues: ['Fessiers serrés', 'Pas de cambrure'] },
  { slug: 'barbell-row', name: 'Rowing barre', cat: 'strength', disc: 'weights', diff: 5, q: [7, 1, 0, 2], mu: ['upper-back', 'lats', 'biceps'], eq: ['barbell'], desc: 'Buste penché, tirer la barre vers le ventre.', cues: ['Dos plat', 'Coudes vers l’arrière'] },
  { slug: 'dumbbell-row', name: 'Rowing haltère', cat: 'strength', disc: 'weights', diff: 3, q: [6, 0, 0, 2], mu: ['lats', 'upper-back'], eq: ['dumbbells', 'bench'], uni: true, desc: 'Une main sur un banc, tirer l’haltère vers la hanche avec l’autre bras.', cues: ['Épaule basse'] },
  { slug: 'dumbbell-curl', name: 'Curl haltères', cat: 'strength', disc: 'weights', diff: 2, q: [5, 0, 0, 1], mu: ['biceps', 'forearms'], eq: ['dumbbells'], desc: 'Plier les coudes pour monter les haltères, coudes fixes le long du corps.', cues: ['Pas d’élan'] },
  { slug: 'triceps-extension', name: 'Extension triceps', cat: 'strength', disc: 'weights', diff: 2, q: [5, 1, 0, 1], mu: ['triceps'], eq: ['dumbbells|cable'], desc: 'Tendre les bras au-dessus de la tête ou vers le bas en gardant les coudes fixes.', cues: ['Coudes serrés'] },
  { slug: 'hip-thrust', name: 'Hip thrust', cat: 'strength', disc: 'weights', diff: 3, q: [6, 1, 0, 1], mu: ['glutes', 'hamstrings'], eq: ['bench', 'barbell|dumbbells'], desc: 'Haut du dos sur un banc, charge sur les hanches, monter le bassin.', cues: ['Menton rentré', 'Pause en haut'] },
  { slug: 'lat-pulldown', name: 'Tirage vertical', cat: 'strength', disc: 'weights', diff: 2, q: [6, 1, 0, 1], mu: ['lats', 'biceps'], eq: ['cable'], desc: 'Assis à la poulie haute, tirer la barre vers le haut de la poitrine.', cues: ['Poitrine sortie'] },
  { slug: 'goblet-squat', name: 'Squat goblet', cat: 'strength', disc: 'weights', diff: 3, q: [6, 3, 1, 2], mu: ['quads', 'glutes'], eq: ['dumbbells|kettlebell'], desc: 'Squat en tenant une charge contre la poitrine.', cues: ['Coudes entre les genoux en bas'] },
  { slug: 'kettlebell-swing', name: 'Swing kettlebell', cat: 'cardio', disc: 'weights', diff: 4, q: [6, 2, 6, 2], mu: ['glutes', 'hamstrings'], eq: ['kettlebell'], desc: 'Balancer la kettlebell entre les jambes puis jusqu’aux épaules avec une poussée de hanches.', cues: ['Ce sont les hanches qui lancent'] },
  { slug: 'farmer-walk', name: 'Marche du fermier', cat: 'strength', disc: 'weights', diff: 3, unit: 'seconds', q: [6, 0, 3, 3], mu: ['forearms', 'upper-back'], eq: ['dumbbells|kettlebell'], desc: 'Marcher en portant une charge lourde dans chaque main.', cues: ['Épaules basses', 'Buste droit'] },

  // ---------- mobility ----------
  { slug: 'pancake-stretch', name: 'Étirement pancake', cat: 'flexibility', disc: 'mobility', diff: 4, unit: 'seconds', q: [0, 8, 0, 1], mu: ['hamstrings', 'lower-back'], eq: ['mat'], desc: 'Assis jambes écartées, pencher le buste vers le sol entre les jambes.', cues: ['Bascule du bassin', 'Dos long'] },
  { slug: 'middle-split', name: 'Grand écart facial', cat: 'flexibility', disc: 'mobility', diff: 7, unit: 'seconds', q: [0, 10, 0, 2], mu: ['hamstrings', 'hip-flexors'], eq: ['mat'], desc: 'Jambes écartées de chaque côté jusqu’au sol.', cues: ['Progresser sans douleur'] },
  { slug: 'front-split', name: 'Grand écart', cat: 'flexibility', disc: 'mobility', diff: 7, unit: 'seconds', q: [0, 10, 0, 2], mu: ['hamstrings', 'hip-flexors'], eq: ['mat'], uni: true, desc: 'Une jambe devant, une derrière, hanches face à l’avant.', cues: ['Hanches carrées', 'Changer de côté'] },
  { slug: 'wrist-warmup', name: 'Échauffement des poignets', cat: 'flexibility', disc: 'mobility', diff: 1, q: [0, 4, 0, 0], mu: ['forearms'], eq: ['mat'], desc: 'Mains au sol dans différentes orientations, petits balancements avant et arrière.', cues: ['Indispensable avant les équilibres'] },
  { slug: 'shoulder-stretch-wall', name: 'Ouverture d’épaules au mur', cat: 'flexibility', disc: 'mobility', diff: 2, unit: 'seconds', q: [0, 7, 0, 0], mu: ['shoulders', 'chest'], eq: ['wall'], desc: 'Mains au mur au-dessus de la tête, laisser la poitrine descendre vers le sol.', cues: ['Bras tendus', 'Côtes rentrées'] },
  { slug: 'hip-flexor-stretch', name: 'Étirement des fléchisseurs de hanche', cat: 'flexibility', disc: 'mobility', diff: 1, unit: 'seconds', q: [0, 6, 0, 1], mu: ['hip-flexors'], eq: ['mat'], uni: true, desc: 'En fente un genou au sol, avancer le bassin pour étirer l’avant de la hanche.', cues: ['Fessier serré du côté étiré'] },

  // ---------- cardio ----------
  { slug: 'high-knees', name: 'Montées de genoux', cat: 'cardio', disc: 'cardio', diff: 1, unit: 'seconds', q: [1, 1, 7, 1], mu: ['hip-flexors', 'calves'], desc: 'Courir sur place en montant les genoux à hauteur de hanches.', cues: ['Rester sur l’avant du pied'] },
  { slug: 'sprint', name: 'Sprint', cat: 'cardio', disc: 'cardio', diff: 5, unit: 'seconds', q: [5, 1, 9, 2], mu: ['quads', 'hamstrings', 'glutes'], desc: 'Course à vitesse maximale sur une courte durée.', cues: ['Bien s’échauffer avant'] },
  { slug: 'skater-jump', name: 'Sauts du patineur', cat: 'cardio', disc: 'cardio', diff: 3, q: [3, 2, 7, 4], mu: ['glutes', 'quads'], desc: 'Sauts latéraux d’une jambe sur l’autre.', cues: ['Réception sur une jambe, stable'] },
  { slug: 'burpee-pull-up', name: 'Burpee traction', cat: 'cardio', disc: 'cardio', diff: 6, q: [7, 1, 9, 2], mu: ['lats', 'chest', 'quads'], eq: ['pullup-bar'], desc: 'Un burpee suivi d’un saut jusqu’à la barre et d’une traction.', cues: ['Rythme régulier'] },
  // ---------- v9: block 1 ----------
  { slug: 'ring-transition-assisted', name: 'Transition assistée aux anneaux bas', cat: 'skill', disc: 'calisthenics', diff: 5, q: [6, 1, 1, 3], mu: ['lats', 'triceps', 'chest', 'forearms'], eq: ['rings'], desc: 'Anneaux bas, pieds au sol, faux grip : on tire, on passe les coudes au-dessus des anneaux en s’aidant des jambes, puis on finit en dip.', cues: ['Faux grip tenu tout du long', 'Coudes qui passent vite au-dessus des mains', 'Les jambes aident autant que nécessaire'] },
  { slug: 'ring-support-hold', name: 'Support aux anneaux', cat: 'strength', disc: 'gymnastics', diff: 4, unit: 'seconds', q: [5, 0, 0, 5], mu: ['triceps', 'shoulders', 'chest', 'abs'], eq: ['rings'], desc: 'En appui bras tendus au-dessus des anneaux, anneaux collés au corps, on tient.', cues: ['Bras verrouillés', 'Épaules basses', 'Paumes tournées vers l’avant'] },
  { slug: 'good-morning', name: 'Good morning au poids du corps', cat: 'strength', disc: 'calisthenics', diff: 1, q: [3, 3, 0, 1], mu: ['hamstrings', 'lower-back', 'glutes'], desc: 'Debout, mains derrière la tête, on bascule le buste vers l’avant depuis les hanches, dos plat, puis on remonte.', cues: ['Dos plat', 'Genoux légèrement fléchis', 'Hanches vers l’arrière'] },
  { slug: 'chest-stretch', name: 'Étirement des pectoraux', cat: 'flexibility', disc: 'mobility', diff: 1, unit: 'seconds', q: [0, 6, 0, 0], mu: ['chest', 'shoulders'], eq: ['wall'], desc: 'Avant-bras contre un mur ou un encadrement de porte, coude à hauteur d’épaule, on tourne le buste à l’opposé.', cues: ['Aucune douleur à l’épaule', 'Respirer lentement'] },
];

export const EXTRA_TREE: [string, string][] = [
  ['ring-row', 'ring-transition-assisted'], ['ring-transition-assisted', 'ring-muscle-up'], ['ring-transition-assisted', 'muscle-up'],
  ['ring-support-hold', 'ring-dip'], ['good-morning', 'nordic-curl'],
  // explosive push
  ['push-up', 'explosive-push-up'], ['explosive-push-up', 'clap-push-up'], ['clap-push-up', 'double-clap-push-up'], ['double-clap-push-up', 'superman-push-up'],
  ['push-up', 'hindu-push-up'], ['push-up', 'spiderman-push-up'], ['push-up', 'ring-push-up'],
  ['wide-push-up', 'typewriter-push-up'], ['typewriter-push-up', 'archer-push-up'], ['diamond-push-up', 'tiger-bend-push-up'],
  // planche
  ['frog-stand', 'tuck-planche'], ['planche-lean', 'pseudo-planche-push-up'], ['planche-lean', 'tuck-planche'], ['tuck-planche', 'adv-tuck-planche'],
  ['adv-tuck-planche', 'straddle-planche'], ['straddle-planche', 'full-planche'], ['tuck-planche', 'tuck-planche-push-up'],
  ['tuck-planche-push-up', 'planche-push-up'], ['full-planche', 'planche-push-up'], ['full-planche', 'maltese'],
  // handstand push-ups
  ['pike-push-up', 'elevated-pike-push-up'], ['elevated-pike-push-up', 'wall-hspu'], ['wall-hspu', 'deficit-hspu'],
  ['deficit-hspu', 'freestanding-hspu'], ['handstand', 'freestanding-hspu'], ['handstand', 'handstand-walk'], ['handstand', 'press-to-handstand'], ['handstand', 'one-arm-handstand'],
  ['frog-stand', 'crow-pose'],
  // dips
  ['dip', 'straight-bar-dip'], ['dip', 'korean-dip'], ['dip', 'impossible-dip'], ['ring-dip', 'bulgarian-dip'], ['bulgarian-dip', 'iron-cross'],
  // pull
  ['ring-row', 'negative-pull-up'], ['australian-row', 'ring-row'], ['door-row', 'table-row'], ['table-row', 'australian-row'],
  ['pull-up', 'wide-pull-up'], ['wide-pull-up', 'typewriter-pull-up'], ['typewriter-pull-up', 'archer-pull-up'],
  ['pull-up', 'chest-to-bar'], ['chest-to-bar', 'high-pull-up'], ['pull-up', 'explosive-pull-up'], ['explosive-pull-up', 'high-pull-up'],
  ['pull-up', 'commando-pull-up'], ['archer-pull-up', 'one-arm-negative'], ['one-arm-negative', 'one-arm-pull-up'],
  // muscle-up
  ['explosive-pull-up', 'jumping-muscle-up'], ['jumping-muscle-up', 'negative-muscle-up'], ['negative-muscle-up', 'muscle-up'],
  ['straight-bar-dip', 'muscle-up'], ['high-pull-up', 'muscle-up'], ['muscle-up', 'ring-muscle-up'],
  // front lever
  ['scapular-pull', 'tuck-front-lever'], ['tuck-front-lever', 'adv-tuck-front-lever'], ['adv-tuck-front-lever', 'one-leg-front-lever'],
  ['one-leg-front-lever', 'straddle-front-lever'], ['straddle-front-lever', 'full-front-lever'], ['full-front-lever', 'front-lever-pull-up'],
  ['tuck-front-lever', 'tuck-front-lever-row'], ['adv-tuck-front-lever', 'front-lever-raise'], ['front-lever-raise', 'full-front-lever'],
  // back lever
  ['german-hang', 'skin-the-cat'], ['skin-the-cat', 'tuck-back-lever'], ['tuck-back-lever', 'adv-tuck-back-lever'],
  ['adv-tuck-back-lever', 'straddle-back-lever'], ['straddle-back-lever', 'full-back-lever'], ['full-back-lever', 'hefesto'],
  // flag
  ['side-plank', 'vertical-flag'], ['vertical-flag', 'tuck-flag'], ['tuck-flag', 'straddle-flag'], ['straddle-flag', 'human-flag'],
  // core
  ['plank', 'side-plank'], ['hollow-hold', 'hollow-rock'], ['hanging-leg-raise', 'toes-to-bar'], ['toes-to-bar', 'windshield-wiper'],
  ['hollow-hold', 'tuck-l-sit'], ['tuck-l-sit', 'one-leg-l-sit'], ['one-leg-l-sit', 'l-sit'], ['l-sit', 'v-sit'], ['v-sit', 'manna'],
  ['pike-compression', 'v-sit'], ['hollow-hold', 'tuck-dragon-flag'], ['tuck-dragon-flag', 'dragon-flag'],
  ['plank', 'ab-wheel-rollout'], ['ab-wheel-rollout', 'standing-ab-wheel'],
  // legs
  ['wall-sit', 'squat'], ['step-up', 'lunge'], ['squat', 'cossack-squat'], ['lunge', 'jump-lunge'], ['jump-squat', 'box-jump'],
  ['box-jump', 'broad-jump'], ['glute-bridge', 'single-leg-glute-bridge'], ['calf-raise', 'single-leg-calf-raise'],
  ['bulgarian-split-squat', 'assisted-pistol'], ['cossack-squat', 'assisted-pistol'], ['assisted-pistol', 'box-pistol'], ['box-pistol', 'pistol-squat'],
  ['pistol-squat', 'dragon-pistol'], ['shrimp-squat', 'advanced-shrimp'], ['squat', 'sissy-squat'], ['sissy-squat', 'natural-leg-extension'],
  // weights
  ['goblet-squat', 'back-squat'], ['romanian-deadlift', 'deadlift'], ['dumbbell-row', 'barbell-row'],
  // mobility & cardio
  ['pike-stretch', 'pancake-stretch'], ['pancake-stretch', 'middle-split'], ['hip-flexor-stretch', 'front-split'], ['shoulder-stretch-wall', 'german-hang'],
  ['burpee', 'burpee-pull-up'], ['high-knees', 'sprint'], ['jumping-jack', 'skater-jump'],
];

export const EXTRA_OBJECTIVES: Objective[] = [
  { slug: 'front-lever', name: 'Front lever', kind: 'skill', ladder: ['scapular-pull', 'tuck-front-lever', 'adv-tuck-front-lever', 'one-leg-front-lever', 'straddle-front-lever', 'full-front-lever'] },
  { slug: 'back-lever', name: 'Back lever', kind: 'skill', ladder: ['german-hang', 'skin-the-cat', 'tuck-back-lever', 'adv-tuck-back-lever', 'straddle-back-lever', 'full-back-lever'] },
  { slug: 'planche', name: 'Planche', kind: 'skill', ladder: ['planche-lean', 'frog-stand', 'tuck-planche', 'adv-tuck-planche', 'straddle-planche', 'full-planche'] },
  { slug: 'human-flag', name: 'Drapeau humain', kind: 'skill', ladder: ['side-plank', 'vertical-flag', 'tuck-flag', 'straddle-flag', 'human-flag'] },
  { slug: 'hspu', name: 'Pompes en équilibre', kind: 'skill', ladder: ['pike-push-up', 'elevated-pike-push-up', 'wall-hspu', 'deficit-hspu', 'freestanding-hspu'] },
  { slug: 'one-arm-pull-up', name: 'Traction à un bras', kind: 'skill', ladder: ['pull-up', 'archer-pull-up', 'one-arm-negative', 'one-arm-pull-up'] },
  { slug: 'v-sit', name: 'V-sit et manna', kind: 'skill', ladder: ['tuck-l-sit', 'l-sit', 'v-sit', 'manna'] },
  { slug: 'iron-cross', name: 'Croix de fer', kind: 'skill', ladder: ['ring-dip', 'bulgarian-dip', 'iron-cross'] },
  { slug: 'explosive', name: 'Explosivité', kind: 'quality', ladder: ['explosive-push-up', 'clap-push-up', 'double-clap-push-up', 'superman-push-up'] },
  { slug: 'weights', name: 'Musculation', kind: 'discipline', ladder: ['goblet-squat', 'back-squat', 'bench-press', 'deadlift'] },
];

// Muscle-up ladder replaced with the finer progression now available.
export const OBJECTIVE_OVERRIDES: Record<string, string[]> = {
  'muscle-up': ['pull-up', 'chest-to-bar', 'explosive-pull-up', 'negative-muscle-up', 'muscle-up', 'ring-muscle-up'],
  handstand: ['pike-push-up', 'wall-plank-hold', 'wall-handstand', 'handstand', 'handstand-walk', 'press-to-handstand'],
};
