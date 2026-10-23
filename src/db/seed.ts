// Bundled catalog: generic exercises every calisthenics / fitness app has, written for this app.
// Catalog ids are stable slugs (ex.*, eq.*, mu.*, ob.*, tr.*, ti.*) so exports merge across phones.
import type { SQLiteDatabase } from 'expo-sqlite';

import { EQUIPMENT_EN, EXERCISES_EN, MUSCLES_EN, OBJECTIVES_EN, TRACKS_EN } from './catalog/en';
import { EXTRA_EQUIPMENT, EXTRA_EXERCISES, EXTRA_OBJECTIVES, EXTRA_TREE, OBJECTIVE_OVERRIDES } from './catalog/extra';
import { TRACKS } from './catalog/tracks';
import type { Ex, Objective } from './catalog/types';


export const MUSCLES: [string, string, 'upper' | 'core' | 'lower'][] = [
  ['chest', 'Pectoraux', 'upper'],
  ['shoulders', 'Épaules', 'upper'],
  ['triceps', 'Triceps', 'upper'],
  ['biceps', 'Biceps', 'upper'],
  ['lats', 'Grand dorsal', 'upper'],
  ['upper-back', 'Haut du dos', 'upper'],
  ['forearms', 'Avant-bras', 'upper'],
  ['abs', 'Abdominaux', 'core'],
  ['obliques', 'Obliques', 'core'],
  ['lower-back', 'Lombaires', 'core'],
  ['glutes', 'Fessiers', 'lower'],
  ['quads', 'Quadriceps', 'lower'],
  ['hamstrings', 'Ischio-jambiers', 'lower'],
  ['calves', 'Mollets', 'lower'],
  ['hip-flexors', 'Fléchisseurs de hanche', 'lower'],
];

export const EQUIPMENT: [string, string][] = [
  ['pullup-bar', 'Barre de traction'],
  ['dip-bars', 'Barres parallèles'],
  ['rings', 'Anneaux'],
  ['parallettes', 'Parallettes'],
  ['bands', 'Élastiques'],
  ['dumbbells', 'Haltères'],
  ['barbell', 'Barre et disques'],
  ['bench', 'Banc ou chaise'],
  ['wall', 'Mur'],
  ['box', 'Box ou marche'],
  ['jump-rope', 'Corde à sauter'],
  ['mat', 'Tapis'],
];

const E: Ex[] = [
  // ---- push
  { slug: 'wall-push-up', name: 'Pompe au mur', cat: 'strength', disc: 'calisthenics', diff: 1, q: [3, 0, 1, 1], mu: ['chest', 'triceps', 'shoulders'], eq: ['wall'], desc: 'Debout face au mur, mains à hauteur d’épaules, on plie les coudes jusqu’à approcher le nez du mur.', cues: ['Corps gainé de la tête aux talons', 'Coudes à 45° du corps'] },
  { slug: 'incline-push-up', name: 'Pompe inclinée', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 0, 1, 1], mu: ['chest', 'triceps', 'shoulders'], eq: ['bench|box'], desc: 'Mains sur un support surélevé. Plus le support est haut, plus c’est facile.', cues: ['Poitrine vers le bord du support', 'Bassin aligné'] },
  { slug: 'knee-push-up', name: 'Pompe sur les genoux', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 0, 1, 1], mu: ['chest', 'triceps', 'shoulders'], desc: 'Pompe avec les genoux au sol, hanches dans l’alignement du dos.', cues: ['Ne pas casser aux hanches', 'Descendre jusqu’à frôler le sol'] },
  { slug: 'push-up', name: 'Pompe', cat: 'strength', disc: 'calisthenics', diff: 3, q: [5, 0, 2, 1], mu: ['chest', 'triceps', 'shoulders', 'abs'], desc: 'Planche sur les mains, on descend la poitrine près du sol puis on pousse jusqu’aux bras tendus.', cues: ['Gainage serré', 'Omoplates qui s’écartent en haut'] },
  { slug: 'wide-push-up', name: 'Pompe mains larges', cat: 'strength', disc: 'calisthenics', diff: 3, q: [5, 1, 1, 1], mu: ['chest', 'shoulders'], desc: 'Mains plus larges que les épaules pour charger davantage les pectoraux.', cues: ['Coudes contrôlés', 'Amplitude complète'] },
  { slug: 'diamond-push-up', name: 'Pompe diamant', cat: 'strength', disc: 'calisthenics', diff: 4, q: [6, 0, 1, 1], mu: ['triceps', 'chest'], desc: 'Mains rapprochées sous la poitrine, pouces et index qui se touchent.', cues: ['Coudes le long du corps', 'Poitrine vers les mains'] },
  { slug: 'decline-push-up', name: 'Pompe déclinée', cat: 'strength', disc: 'calisthenics', diff: 5, q: [6, 0, 1, 1], mu: ['shoulders', 'chest', 'triceps'], eq: ['bench|box'], desc: 'Pieds surélevés : la charge se déplace vers le haut des pectoraux et les épaules.', cues: ['Ne pas creuser le dos', 'Tête neutre'] },
  { slug: 'archer-push-up', name: 'Pompe archer', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 2, 1, 2], mu: ['chest', 'triceps', 'shoulders'], uni: true, desc: 'Mains très écartées, on descend sur un bras pendant que l’autre reste tendu sur le côté.', cues: ['Bras tendu qui aide le moins possible', 'Alterner les côtés'] },
  { slug: 'pseudo-planche-push-up', name: 'Pompe pseudo-planche', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 1, 1, 3], mu: ['shoulders', 'chest', 'triceps', 'abs'], desc: 'Mains tournées vers l’extérieur au niveau des hanches, épaules projetées en avant des mains.', cues: ['Rester penché vers l’avant', 'Bras verrouillés en haut'] },
  { slug: 'one-arm-push-up', name: 'Pompe à un bras', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 1, 1, 4], mu: ['chest', 'triceps', 'obliques'], uni: true, desc: 'Pieds écartés, une main au sol sous l’épaule, l’autre dans le dos.', cues: ['Hanches parallèles au sol', 'Descendre lentement'] },
  { slug: 'pike-push-up', name: 'Pompe en pike', cat: 'strength', disc: 'calisthenics', diff: 4, q: [6, 2, 1, 2], mu: ['shoulders', 'triceps'], desc: 'Hanches hautes en V inversé, la tête descend entre les mains.', cues: ['Regarder ses pieds', 'Tête devant les mains en bas'] },
  { slug: 'bench-dip', name: 'Dips sur banc', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 1, 1, 1], mu: ['triceps', 'shoulders'], eq: ['bench|box'], desc: 'Mains sur le bord d’un banc derrière soi, on descend en pliant les coudes.', cues: ['Épaules basses', 'Coudes vers l’arrière'] },
  { slug: 'dip', name: 'Dips aux barres', cat: 'strength', disc: 'calisthenics', diff: 5, q: [7, 1, 1, 2], mu: ['triceps', 'chest', 'shoulders'], eq: ['dip-bars'], desc: 'Bras tendus sur des barres parallèles, on descend jusqu’à ce que les épaules passent sous les coudes.', cues: ['Buste légèrement penché', 'Remonter jusqu’au verrouillage'] },
  { slug: 'ring-dip', name: 'Dips aux anneaux', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 1, 1, 4], mu: ['triceps', 'chest', 'shoulders'], eq: ['rings'], desc: 'Dips sur anneaux : il faut aussi stabiliser les anneaux près du corps.', cues: ['Anneaux collés au corps', 'Tourner les paumes vers l’avant en haut'] },
  // ---- pull
  { slug: 'dead-hang', name: 'Suspension passive', cat: 'strength', disc: 'calisthenics', diff: 1, unit: 'seconds', q: [3, 2, 0, 1], mu: ['forearms', 'lats'], eq: ['pullup-bar'], desc: 'Suspendu à la barre, bras tendus, on tient le plus longtemps possible.', cues: ['Respirer calmement', 'Prise pleine sur la barre'] },
  { slug: 'scapular-pull', name: 'Tirage scapulaire', cat: 'strength', disc: 'calisthenics', diff: 2, q: [3, 1, 0, 1], mu: ['upper-back', 'lats'], eq: ['pullup-bar'], desc: 'En suspension, bras tendus, on abaisse et rapproche les omoplates pour monter de quelques centimètres.', cues: ['Bras qui restent tendus', 'Épaules loin des oreilles'] },
  { slug: 'australian-row', name: 'Rowing australien', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 0, 1, 1], mu: ['upper-back', 'lats', 'biceps'], eq: ['pullup-bar|rings|bench'], desc: 'Sous une barre basse, corps incliné, on tire la poitrine vers la barre.', cues: ['Corps gainé', 'Coudes vers l’arrière'] },
  { slug: 'negative-pull-up', name: 'Traction négative', cat: 'strength', disc: 'calisthenics', diff: 3, q: [5, 0, 0, 1], mu: ['lats', 'biceps', 'upper-back'], eq: ['pullup-bar'], desc: 'On démarre menton au-dessus de la barre (en sautant) et on descend le plus lentement possible.', cues: ['Viser 5 secondes de descente', 'Contrôle jusqu’en bas'] },
  { slug: 'band-pull-up', name: 'Traction avec élastique', cat: 'strength', disc: 'calisthenics', diff: 4, q: [5, 0, 0, 1], mu: ['lats', 'biceps', 'upper-back'], eq: ['pullup-bar', 'bands'], desc: 'Un élastique sous le pied ou le genou aide à monter.', cues: ['Changer pour un élastique plus fin quand ça devient facile'] },
  { slug: 'pull-up', name: 'Traction', cat: 'strength', disc: 'calisthenics', diff: 5, q: [7, 0, 1, 1], mu: ['lats', 'biceps', 'upper-back', 'forearms'], eq: ['pullup-bar'], desc: 'Prise en pronation, on tire jusqu’à passer le menton au-dessus de la barre.', cues: ['Partir bras tendus', 'Pas d’élan'] },
  { slug: 'chin-up', name: 'Traction supination', cat: 'strength', disc: 'calisthenics', diff: 5, q: [7, 0, 1, 1], mu: ['biceps', 'lats'], eq: ['pullup-bar'], desc: 'Paumes vers soi, un peu plus facile que la traction en pronation.', cues: ['Poitrine vers la barre'] },
  { slug: 'l-sit-pull-up', name: 'Traction en L', cat: 'strength', disc: 'calisthenics', diff: 7, q: [8, 2, 1, 2], mu: ['lats', 'abs', 'hip-flexors'], eq: ['pullup-bar'], desc: 'Traction en gardant les jambes tendues à l’horizontale.', cues: ['Jambes immobiles', 'Pointes de pieds tendues'] },
  { slug: 'archer-pull-up', name: 'Traction archer', cat: 'strength', disc: 'calisthenics', diff: 8, q: [9, 2, 1, 2], mu: ['lats', 'biceps'], eq: ['pullup-bar'], uni: true, desc: 'Prise large, on monte vers une main pendant que l’autre bras se tend.', cues: ['Alterner les côtés'] },
  { slug: 'muscle-up', name: 'Muscle-up', cat: 'skill', disc: 'calisthenics', diff: 9, q: [9, 1, 2, 3], mu: ['lats', 'triceps', 'chest'], eq: ['pullup-bar|rings'], desc: 'Traction explosive suivie d’une transition au-dessus de la barre puis d’un dip.', cues: ['Tirer vers les hanches', 'Basculer les poignets vite'] },
  // ---- legs
  { slug: 'squat', name: 'Squat', cat: 'strength', disc: 'calisthenics', diff: 1, q: [4, 2, 2, 1], mu: ['quads', 'glutes'], desc: 'Pieds largeur d’épaules, on descend les hanches sous les genoux et on remonte.', cues: ['Talons au sol', 'Genoux dans l’axe des pieds'] },
  { slug: 'glute-bridge', name: 'Pont fessier', cat: 'strength', disc: 'calisthenics', diff: 1, q: [3, 1, 1, 1], mu: ['glutes', 'hamstrings'], eq: ['mat'], desc: 'Allongé sur le dos, pieds au sol, on monte les hanches en serrant les fessiers.', cues: ['Pause en haut', 'Ne pas cambrer'] },
  { slug: 'calf-raise', name: 'Montée sur pointes', cat: 'strength', disc: 'calisthenics', diff: 1, q: [3, 1, 1, 2], mu: ['calves'], desc: 'Debout, on monte sur la pointe des pieds puis on redescend lentement.', cues: ['Amplitude complète'] },
  { slug: 'lunge', name: 'Fente', cat: 'strength', disc: 'calisthenics', diff: 2, q: [4, 2, 2, 3], mu: ['quads', 'glutes'], uni: true, desc: 'Grand pas en avant, on descend le genou arrière vers le sol.', cues: ['Buste droit', 'Genou avant au-dessus de la cheville'] },
  { slug: 'split-squat', name: 'Squat fendu', cat: 'strength', disc: 'calisthenics', diff: 3, q: [5, 2, 1, 3], mu: ['quads', 'glutes'], uni: true, desc: 'Position de fente fixe, on monte et on descend sans bouger les pieds.', cues: ['Poids sur la jambe avant'] },
  { slug: 'bulgarian-split-squat', name: 'Squat bulgare', cat: 'strength', disc: 'calisthenics', diff: 4, q: [6, 3, 1, 3], mu: ['quads', 'glutes'], eq: ['bench|box'], uni: true, desc: 'Pied arrière posé sur un banc, on descend sur la jambe avant.', cues: ['Descendre à la verticale'] },
  { slug: 'jump-squat', name: 'Squat sauté', cat: 'cardio', disc: 'calisthenics', diff: 4, q: [5, 1, 6, 2], mu: ['quads', 'glutes', 'calves'], desc: 'Squat suivi d’un saut vertical, réception souple.', cues: ['Atterrir sans bruit'] },
  { slug: 'shrimp-squat', name: 'Squat crevette', cat: 'strength', disc: 'calisthenics', diff: 6, q: [7, 3, 1, 5], mu: ['quads', 'glutes'], uni: true, desc: 'Sur une jambe, l’autre pied tenu derrière soi, on descend le genou arrière vers le sol.', cues: ['Buste penché vers l’avant'] },
  { slug: 'pistol-squat', name: 'Pistol squat', cat: 'skill', disc: 'calisthenics', diff: 8, q: [8, 5, 1, 7], mu: ['quads', 'glutes', 'hip-flexors'], uni: true, desc: 'Squat complet sur une jambe, l’autre tendue devant.', cues: ['Bras devant pour l’équilibre', 'Talon au sol'] },
  { slug: 'nordic-curl', name: 'Nordic curl', cat: 'strength', disc: 'calisthenics', diff: 8, q: [8, 2, 0, 1], mu: ['hamstrings'], eq: ['mat'], desc: 'À genoux, chevilles bloquées, on se laisse tomber vers l’avant le plus lentement possible.', cues: ['Hanches tendues', 'Rattraper avec les mains'] },
  // ---- core
  { slug: 'plank', name: 'Planche', cat: 'strength', disc: 'calisthenics', diff: 1, unit: 'seconds', q: [3, 0, 1, 2], mu: ['abs', 'obliques'], eq: ['mat'], desc: 'Appui sur les avant-bras et les pieds, corps droit.', cues: ['Serrer fessiers et abdos', 'Ne pas laisser tomber les hanches'] },
  { slug: 'dead-bug', name: 'Dead bug', cat: 'strength', disc: 'calisthenics', diff: 1, q: [2, 1, 1, 2], mu: ['abs'], eq: ['mat'], desc: 'Sur le dos, bras et jambes en l’air, on tend un bras et la jambe opposée sans décoller le bas du dos.', cues: ['Lombaires collées au sol'] },
  { slug: 'hollow-hold', name: 'Hollow hold', cat: 'strength', disc: 'gymnastics', diff: 3, unit: 'seconds', q: [4, 1, 0, 2], mu: ['abs', 'hip-flexors'], eq: ['mat'], desc: 'Sur le dos, épaules et jambes décollées, le corps forme une banane.', cues: ['Bas du dos plaqué', 'Bras le long des oreilles'] },
  { slug: 'knee-raise', name: 'Relevé de genoux suspendu', cat: 'strength', disc: 'calisthenics', diff: 3, q: [4, 1, 0, 1], mu: ['abs', 'hip-flexors'], eq: ['pullup-bar'], desc: 'Suspendu, on monte les genoux vers la poitrine.', cues: ['Pas de balancier', 'Enrouler le bassin'] },
  { slug: 'hanging-leg-raise', name: 'Relevé de jambes suspendu', cat: 'strength', disc: 'calisthenics', diff: 5, q: [6, 3, 0, 1], mu: ['abs', 'hip-flexors'], eq: ['pullup-bar'], desc: 'Suspendu, jambes tendues, on les monte jusqu’à l’horizontale ou plus.', cues: ['Jambes serrées'] },
  { slug: 'l-sit', name: 'L-sit', cat: 'skill', disc: 'gymnastics', diff: 6, unit: 'seconds', q: [6, 4, 0, 4], mu: ['abs', 'hip-flexors', 'triceps'], eq: ['parallettes|dip-bars'], desc: 'En appui sur les mains, jambes tendues à l’horizontale.', cues: ['Épaules basses', 'Pointes tendues'] },
  { slug: 'dragon-flag', name: 'Dragon flag', cat: 'skill', disc: 'calisthenics', diff: 8, q: [8, 1, 0, 3], mu: ['abs', 'lower-back'], eq: ['bench'], desc: 'Allongé sur un banc, on monte le corps droit en appui sur les épaules puis on le descend lentement.', cues: ['Corps rigide comme une planche'] },
  // ---- handstand / balance
  { slug: 'crow-pose', name: 'Corbeau', cat: 'balance', disc: 'yoga', diff: 4, unit: 'seconds', q: [4, 2, 0, 6], mu: ['shoulders', 'abs', 'forearms'], eq: ['mat'], desc: 'Genoux posés sur l’arrière des bras, on bascule le poids vers l’avant jusqu’à décoller les pieds.', cues: ['Regarder devant les mains', 'Un coussin devant soi'] },
  { slug: 'wall-plank-hold', name: 'Planche contre le mur', cat: 'balance', disc: 'gymnastics', diff: 3, unit: 'seconds', q: [4, 1, 0, 4], mu: ['shoulders', 'abs'], eq: ['wall'], desc: 'Mains au sol, pieds qui montent le long du mur jusqu’à un angle confortable.', cues: ['Bras tendus', 'Pousser le sol'] },
  { slug: 'wall-handstand', name: 'Équilibre face au mur', cat: 'balance', disc: 'gymnastics', diff: 5, unit: 'seconds', q: [5, 2, 0, 6], mu: ['shoulders', 'abs', 'triceps'], eq: ['wall'], desc: 'Poirier ventre face au mur, mains proches du mur, corps aligné.', cues: ['Rentrer les côtes', 'Épaules aux oreilles'] },
  { slug: 'handstand', name: 'Équilibre libre', cat: 'skill', disc: 'gymnastics', diff: 8, unit: 'seconds', q: [6, 3, 0, 9], mu: ['shoulders', 'abs', 'forearms'], desc: 'Poirier sans appui, on tient l’équilibre avec les doigts.', cues: ['Corriger avec les doigts', 'Savoir sortir en roulade ou de côté'] },
  // ---- mobility
  { slug: 'deep-squat-hold', name: 'Squat profond tenu', cat: 'flexibility', disc: 'mobility', diff: 1, unit: 'seconds', q: [1, 5, 0, 2], mu: ['glutes', 'quads', 'calves'], desc: 'On reste assis en bas du squat, talons au sol.', cues: ['Coudes poussent les genoux'] },
  { slug: 'cat-cow', name: 'Chat-vache', cat: 'flexibility', disc: 'mobility', diff: 1, q: [0, 4, 0, 1], mu: ['lower-back', 'upper-back'], eq: ['mat'], desc: 'À quatre pattes, on alterne dos rond et dos creux en respirant.', cues: ['Mouvement lent'] },
  { slug: 'shoulder-dislocate', name: 'Passage d’épaules', cat: 'flexibility', disc: 'mobility', diff: 2, q: [1, 5, 0, 1], mu: ['shoulders'], eq: ['bands'], desc: 'Bras tendus tenant un élastique, on passe de devant à derrière le corps.', cues: ['Prise large au début'] },
  { slug: 'pike-stretch', name: 'Étirement en pike', cat: 'flexibility', disc: 'mobility', diff: 2, unit: 'seconds', q: [0, 6, 0, 1], mu: ['hamstrings', 'lower-back'], eq: ['mat'], desc: 'Assis jambes tendues, on penche le buste vers les pieds.', cues: ['Dos long', 'Plier depuis les hanches'] },
  { slug: 'bridge', name: 'Pont', cat: 'flexibility', disc: 'gymnastics', diff: 5, unit: 'seconds', q: [3, 8, 0, 3], mu: ['shoulders', 'lower-back', 'glutes'], eq: ['mat'], desc: 'Allongé sur le dos, mains près des oreilles, on pousse pour arquer tout le corps.', cues: ['Bras tendus', 'Épaules au-dessus des mains'] },
  // ---- cardio
  { slug: 'jumping-jack', name: 'Jumping jacks', cat: 'cardio', disc: 'cardio', diff: 1, unit: 'seconds', q: [1, 1, 6, 1], mu: ['calves', 'shoulders'], desc: 'Sauts en écartant bras et jambes puis en les ramenant.', cues: ['Rythme régulier'] },
  { slug: 'mountain-climber', name: 'Mountain climbers', cat: 'cardio', disc: 'cardio', diff: 2, unit: 'seconds', q: [2, 1, 7, 1], mu: ['abs', 'hip-flexors', 'shoulders'], desc: 'En position de pompe, on ramène les genoux vers la poitrine en alternance rapide.', cues: ['Hanches basses'] },
  { slug: 'burpee', name: 'Burpee', cat: 'cardio', disc: 'cardio', diff: 4, q: [4, 1, 8, 2], mu: ['chest', 'quads', 'abs'], desc: 'Squat, mains au sol, pieds en arrière, pompe, retour et saut.', cues: ['Garder le dos plat'] },
  { slug: 'jump-rope', name: 'Corde à sauter', cat: 'cardio', disc: 'cardio', diff: 2, unit: 'seconds', q: [1, 0, 8, 3], mu: ['calves'], eq: ['jump-rope'], desc: 'Sauts légers sur l’avant du pied.', cues: ['Poignets qui tournent, pas les bras'] },
];

// skill tree edges: easier -> harder
const TREE: [string, string][] = [
  ['wall-push-up', 'incline-push-up'], ['incline-push-up', 'knee-push-up'], ['knee-push-up', 'push-up'],
  ['push-up', 'wide-push-up'], ['push-up', 'diamond-push-up'], ['push-up', 'decline-push-up'],
  ['diamond-push-up', 'archer-push-up'], ['decline-push-up', 'pseudo-planche-push-up'], ['archer-push-up', 'one-arm-push-up'],
  ['push-up', 'pike-push-up'], ['bench-dip', 'dip'], ['dip', 'ring-dip'],
  ['dead-hang', 'scapular-pull'], ['scapular-pull', 'australian-row'], ['australian-row', 'negative-pull-up'],
  ['negative-pull-up', 'band-pull-up'], ['band-pull-up', 'pull-up'], ['band-pull-up', 'chin-up'],
  ['pull-up', 'l-sit-pull-up'], ['pull-up', 'archer-pull-up'], ['archer-pull-up', 'muscle-up'],
  ['squat', 'lunge'], ['lunge', 'split-squat'], ['split-squat', 'bulgarian-split-squat'],
  ['bulgarian-split-squat', 'shrimp-squat'], ['shrimp-squat', 'pistol-squat'], ['squat', 'jump-squat'], ['glute-bridge', 'nordic-curl'],
  ['dead-bug', 'plank'], ['plank', 'hollow-hold'], ['hollow-hold', 'knee-raise'], ['knee-raise', 'hanging-leg-raise'],
  ['hanging-leg-raise', 'l-sit'], ['hollow-hold', 'dragon-flag'],
  ['pike-push-up', 'wall-plank-hold'], ['wall-plank-hold', 'wall-handstand'], ['wall-handstand', 'handstand'], ['crow-pose', 'handstand'],
  ['pike-stretch', 'bridge'],
];

export const OBJECTIVES: Objective[] = [
  { slug: 'push-up', name: 'Pompes', kind: 'skill', ladder: ['wall-push-up', 'incline-push-up', 'knee-push-up', 'push-up', 'diamond-push-up', 'archer-push-up', 'one-arm-push-up'] },
  { slug: 'pull-up', name: 'Tractions', kind: 'skill', ladder: ['dead-hang', 'scapular-pull', 'australian-row', 'negative-pull-up', 'band-pull-up', 'pull-up', 'archer-pull-up'] },
  { slug: 'dip', name: 'Dips', kind: 'skill', ladder: ['bench-dip', 'dip', 'ring-dip'] },
  { slug: 'muscle-up', name: 'Muscle-up', kind: 'skill', ladder: ['pull-up', 'dip', 'archer-pull-up', 'muscle-up'] },
  { slug: 'pistol', name: 'Pistol squat', kind: 'skill', ladder: ['squat', 'split-squat', 'bulgarian-split-squat', 'shrimp-squat', 'pistol-squat'] },
  { slug: 'l-sit', name: 'L-sit', kind: 'skill', ladder: ['plank', 'hollow-hold', 'knee-raise', 'hanging-leg-raise', 'l-sit'] },
  { slug: 'handstand', name: 'Équilibre sur les mains', kind: 'skill', ladder: ['pike-push-up', 'wall-plank-hold', 'wall-handstand', 'handstand'] },
  { slug: 'mobility', name: 'Mobilité', kind: 'quality', ladder: ['cat-cow', 'deep-squat-hold', 'pike-stretch', 'shoulder-dislocate', 'bridge'] },
  { slug: 'cardio', name: 'Cardio', kind: 'quality', ladder: ['jumping-jack', 'mountain-climber', 'jump-rope', 'burpee'] },
];

const now = () => new Date().toISOString();

const ALL_EXERCISES: Ex[] = [...E, ...EXTRA_EXERCISES];
const ALL_TREE: [string, string][] = [...TREE, ...EXTRA_TREE];
const ALL_OBJECTIVES: Objective[] = [...OBJECTIVES, ...EXTRA_OBJECTIVES].map((o) => ({ ...o, ladder: OBJECTIVE_OVERRIDES[o.slug] ?? o.ladder }));

// Writes (or refreshes) the bundled catalogue. Safe to run again on an existing database: catalogue rows are
// upserted by their stable ids, user-made rows (custom exercises, progress, logs) are never touched.
export async function seedCatalog(db: SQLiteDatabase) {
  const t = now();
  for (const [slug, name, region] of MUSCLES) {
    await db.runAsync('insert or ignore into muscles (id, slug, name, body_region) values (?, ?, ?, ?)', `mu.${slug}`, slug, name, region);
  }
  for (const [slug, name] of [...EQUIPMENT, ...EXTRA_EQUIPMENT]) {
    await db.runAsync('insert into equipment (id, slug, name) values (?, ?, ?) on conflict(id) do update set name = excluded.name', `eq.${slug}`, slug, name);
  }
  for (const e of ALL_EXERCISES) {
    const id = `ex.${e.slug}`;
    await db.runAsync(
      `insert into exercises (id, slug, name, description, cues, category, discipline, difficulty, default_unit, unilateral,
        score_strength, score_flexibility, score_cardio, score_balance, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       on conflict(id) do update set name = excluded.name, description = excluded.description, cues = excluded.cues,
         category = excluded.category, discipline = excluded.discipline, difficulty = excluded.difficulty,
         default_unit = excluded.default_unit, unilateral = excluded.unilateral, score_strength = excluded.score_strength,
         score_flexibility = excluded.score_flexibility, score_cardio = excluded.score_cardio, score_balance = excluded.score_balance,
         updated_at = excluded.updated_at`,
      id, e.slug, e.name, e.desc, JSON.stringify(e.cues), e.cat, e.disc, e.diff, e.unit ?? 'reps', e.uni ? 1 : 0,
      e.q[0], e.q[1], e.q[2], e.q[3], t, t,
    );
    await db.runAsync('delete from exercise_muscles where exercise_id = ?', id);
    for (const [i, m] of e.mu.entries()) {
      await db.runAsync('insert or ignore into exercise_muscles (exercise_id, muscle_id, is_primary) values (?, ?, ?)', id, `mu.${m}`, i < 2 ? 1 : 0);
    }
    await db.runAsync('delete from exercise_equipment where exercise_id = ?', id);
    for (const [group, entry] of (e.eq ?? []).entries()) {
      for (const alt of entry.split('|')) {
        await db.runAsync('insert or ignore into exercise_equipment (exercise_id, equipment_id, equipment_group) values (?, ?, ?)', id, `eq.${alt}`, group);
      }
    }
  }
  await db.runAsync("delete from exercise_progressions where easier_id like 'ex.%' and harder_id like 'ex.%'");
  for (const [a, b] of ALL_TREE) {
    await db.runAsync('insert or ignore into exercise_progressions (easier_id, harder_id) values (?, ?)', `ex.${a}`, `ex.${b}`);
  }
  for (const o of ALL_OBJECTIVES) {
    const id = `ob.${o.slug}`;
    await db.runAsync('insert into objectives (id, slug, name, kind) values (?, ?, ?, ?) on conflict(id) do update set name = excluded.name, kind = excluded.kind', id, o.slug, o.name, o.kind);
    await db.runAsync('delete from objective_exercises where objective_id = ?', id);
    for (const [i, ex] of o.ladder.entries()) {
      await db.runAsync('insert or ignore into objective_exercises (objective_id, exercise_id, step) values (?, ?, ?)', id, `ex.${ex}`, i + 1);
    }
  }
  for (const [pos, tr] of TRACKS.entries()) {
    const trackId = `tr.${tr.slug}`;
    await db.runAsync(
      'insert into coach_tracks (id, slug, name, position) values (?, ?, ?, ?) on conflict(id) do update set name = excluded.name, position = excluded.position',
      trackId, tr.slug, tr.name, pos,
    );
    for (const ti of tr.tiers) {
      await db.runAsync(
        `insert into coach_tiers (id, track_id, tier, name, key_exercise_ids, criteria, advice) values (?, ?, ?, ?, ?, ?, ?)
         on conflict(id) do update set name = excluded.name, key_exercise_ids = excluded.key_exercise_ids,
           criteria = excluded.criteria, advice = excluded.advice`,
        `ti.${tr.slug}.${ti.tier}`, trackId, ti.tier, ti.name,
        JSON.stringify(ti.key.map((k) => `ex.${k}`)),
        JSON.stringify(ti.crit.map((c) => ({ exercise_id: `ex.${c.ex}`, sets: c.sets, target: c.target, sessions: c.sessions, ...(c.load ? { load: c.load } : {}) }))),
        ti.advice,
      );
    }
    // a track that got shorter must not leave tiers behind
    await db.runAsync('delete from coach_tiers where track_id = ? and tier > ?', trackId, tr.tiers.length);
  }
  // catalogue text is French again: the language provider rewrites it if another language is chosen
  await db.runAsync("insert into settings (key, value) values ('catalog_text', 'fr|fr') on conflict(key) do update set value = excluded.value");
}

export const EXERCISE_COUNT = ALL_EXERCISES.length;

// Rewrites the catalogue's visible text in the chosen languages: exercise names follow `ex`,
// everything else (descriptions, cues, muscles, equipment, objectives, coach tiers) follows `ui`.
// Custom exercises are left alone. Missing translations fall back to French.
export async function applyCatalogText(db: SQLiteDatabase, ui: 'fr' | 'en', ex: 'fr' | 'en') {
  await db.withTransactionAsync(async () => {
    for (const e of ALL_EXERCISES) {
      const en = EXERCISES_EN[e.slug];
      const name = ex === 'en' && en ? en[0] : e.name;
      const desc = ui === 'en' && en ? en[1] : e.desc;
      const cues = ui === 'en' && en ? en[2] : e.cues;
      await db.runAsync('update exercises set name = ?, description = ?, cues = ? where id = ?', name, desc, JSON.stringify(cues), `ex.${e.slug}`);
    }
    for (const [slug, name] of MUSCLES) {
      await db.runAsync('update muscles set name = ? where id = ?', ui === 'en' ? (MUSCLES_EN[slug] ?? name) : name, `mu.${slug}`);
    }
    for (const [slug, name] of [...EQUIPMENT, ...EXTRA_EQUIPMENT]) {
      await db.runAsync('update equipment set name = ? where id = ?', ui === 'en' ? (EQUIPMENT_EN[slug] ?? name) : name, `eq.${slug}`);
    }
    for (const o of ALL_OBJECTIVES) {
      await db.runAsync('update objectives set name = ? where id = ?', ui === 'en' ? (OBJECTIVES_EN[o.slug] ?? o.name) : o.name, `ob.${o.slug}`);
    }
    for (const tr of TRACKS) {
      const en = ui === 'en' ? TRACKS_EN[tr.slug] : undefined;
      await db.runAsync('update coach_tracks set name = ? where id = ?', en?.name ?? tr.name, `tr.${tr.slug}`);
      for (const [i, ti] of tr.tiers.entries()) {
        const [name, advice] = en?.tiers[i] ?? [ti.name, ti.advice];
        await db.runAsync('update coach_tiers set name = ?, advice = ? where id = ?', name, advice, `ti.${tr.slug}.${ti.tier}`);
      }
    }
  });
}

// Track names for screens that read the bundled list directly.
export const trackName = (slug: string, fr: string, ui: 'fr' | 'en') => (ui === 'en' ? (TRACKS_EN[slug]?.name ?? fr) : fr);
