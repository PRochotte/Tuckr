// Bundled catalog: generic exercises every calisthenics / fitness app has, written for this app.
// Catalog ids are stable slugs (ex.*, eq.*, mu.*, ob.*, tr.*, ti.*) so exports merge across phones.
import type { SQLiteDatabase } from 'expo-sqlite';

type Cat = 'strength' | 'flexibility' | 'balance' | 'cardio' | 'skill' | 'other';
type Ex = {
  slug: string;
  name: string;
  cat: Cat;
  disc: string;
  diff: number;
  unit?: 'reps' | 'seconds';
  q: [number, number, number, number]; // strength, flexibility, cardio, balance
  mu: string[];
  eq?: string[]; // all required; '|' inside one entry = alternatives
  desc: string;
  cues: string[];
  uni?: boolean;
};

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

export const OBJECTIVES: { slug: string; name: string; kind: 'skill' | 'discipline' | 'quality'; ladder: string[] }[] = [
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

// ---- mini coach: tracks and tiers (paliers)
type Crit = { ex: string; sets: number; target: number; sessions: number };
export type TierSeed = { tier: number; name: string; key: string[]; crit: Crit[]; advice: string };
export const TRACKS: { slug: string; name: string; tiers: TierSeed[] }[] = [
  {
    slug: 'push',
    name: 'Poussée',
    tiers: [
      { tier: 1, name: 'Premiers appuis', key: ['wall-push-up'], crit: [{ ex: 'wall-push-up', sets: 3, target: 15, sessions: 2 }], advice: 'Contrôle la descente, deux secondes pour descendre.' },
      { tier: 2, name: 'Plan incliné', key: ['incline-push-up', 'bench-dip'], crit: [{ ex: 'incline-push-up', sets: 3, target: 12, sessions: 2 }], advice: 'Baisse la hauteur du support quand 12 répétitions deviennent faciles.' },
      { tier: 3, name: 'Genoux au sol', key: ['knee-push-up', 'bench-dip'], crit: [{ ex: 'knee-push-up', sets: 3, target: 12, sessions: 2 }], advice: 'Garde les hanches alignées, sinon la répétition ne compte pas.' },
      { tier: 4, name: 'La vraie pompe', key: ['push-up'], crit: [{ ex: 'push-up', sets: 3, target: 10, sessions: 2 }], advice: 'Si tu bloques à 5, termine la série sur les genoux.' },
      { tier: 5, name: 'Volume', key: ['push-up', 'diamond-push-up', 'dip'], crit: [{ ex: 'push-up', sets: 3, target: 20, sessions: 2 }, { ex: 'diamond-push-up', sets: 3, target: 8, sessions: 1 }], advice: 'Le volume construit la base des mouvements avancés.' },
      { tier: 6, name: 'Décliné', key: ['decline-push-up', 'dip'], crit: [{ ex: 'decline-push-up', sets: 3, target: 12, sessions: 2 }], advice: 'Monte les pieds progressivement.' },
      { tier: 7, name: 'Unilatéral', key: ['archer-push-up', 'pseudo-planche-push-up'], crit: [{ ex: 'archer-push-up', sets: 3, target: 6, sessions: 2 }], advice: 'Compte les répétitions par côté.' },
      { tier: 8, name: 'Un bras', key: ['one-arm-push-up'], crit: [{ ex: 'one-arm-push-up', sets: 3, target: 3, sessions: 2 }], advice: 'Pieds plus écartés pour commencer.' },
    ],
  },
  {
    slug: 'pull',
    name: 'Tirage',
    tiers: [
      { tier: 1, name: 'Tenir la barre', key: ['dead-hang'], crit: [{ ex: 'dead-hang', sets: 3, target: 30, sessions: 2 }], advice: 'La prise vient vite, sois régulier.' },
      { tier: 2, name: 'Rowing', key: ['australian-row', 'scapular-pull'], crit: [{ ex: 'australian-row', sets: 3, target: 12, sessions: 2 }], advice: 'Plus le corps est horizontal, plus c’est dur.' },
      { tier: 3, name: 'Négatives', key: ['negative-pull-up', 'australian-row'], crit: [{ ex: 'negative-pull-up', sets: 3, target: 5, sessions: 2 }], advice: 'Vise cinq secondes de descente.' },
      { tier: 4, name: 'Avec aide', key: ['band-pull-up', 'negative-pull-up'], crit: [{ ex: 'band-pull-up', sets: 3, target: 8, sessions: 2 }], advice: 'Passe à un élastique plus fin dès que possible.' },
      { tier: 5, name: 'Première traction', key: ['pull-up', 'chin-up'], crit: [{ ex: 'pull-up', sets: 3, target: 5, sessions: 2 }], advice: 'Une seule traction propre vaut mieux que trois avec élan.' },
      { tier: 6, name: 'Volume', key: ['pull-up', 'chin-up'], crit: [{ ex: 'pull-up', sets: 3, target: 10, sessions: 2 }], advice: 'Ajoute une série avant d’ajouter des répétitions.' },
      { tier: 7, name: 'Traction en L', key: ['l-sit-pull-up', 'pull-up'], crit: [{ ex: 'l-sit-pull-up', sets: 3, target: 6, sessions: 2 }], advice: 'Le gainage fait la moitié du travail.' },
      { tier: 8, name: 'Archer', key: ['archer-pull-up'], crit: [{ ex: 'archer-pull-up', sets: 3, target: 4, sessions: 2 }], advice: 'Base solide pour le muscle-up et la traction à un bras.' },
    ],
  },
  {
    slug: 'legs',
    name: 'Jambes',
    tiers: [
      { tier: 1, name: 'Squat', key: ['squat', 'glute-bridge'], crit: [{ ex: 'squat', sets: 3, target: 20, sessions: 2 }], advice: 'Descends aussi bas que tes talons le permettent.' },
      { tier: 2, name: 'Fentes', key: ['lunge', 'glute-bridge'], crit: [{ ex: 'lunge', sets: 3, target: 12, sessions: 2 }], advice: 'Répétitions par jambe.' },
      { tier: 3, name: 'Squat fendu', key: ['split-squat', 'calf-raise'], crit: [{ ex: 'split-squat', sets: 3, target: 12, sessions: 2 }], advice: 'Ralentis la descente.' },
      { tier: 4, name: 'Bulgare', key: ['bulgarian-split-squat', 'jump-squat'], crit: [{ ex: 'bulgarian-split-squat', sets: 3, target: 10, sessions: 2 }], advice: 'Tiens des sacs à dos chargés pour ajouter du poids.' },
      { tier: 5, name: 'Crevette', key: ['shrimp-squat'], crit: [{ ex: 'shrimp-squat', sets: 3, target: 6, sessions: 2 }], advice: 'Pose un coussin sous le genou.' },
      { tier: 6, name: 'Pistol', key: ['pistol-squat'], crit: [{ ex: 'pistol-squat', sets: 3, target: 5, sessions: 2 }], advice: 'Commence sur une marche pour la jambe libre.' },
    ],
  },
  {
    slug: 'core',
    name: 'Gainage',
    tiers: [
      { tier: 1, name: 'Bases', key: ['dead-bug', 'plank'], crit: [{ ex: 'plank', sets: 3, target: 30, sessions: 2 }], advice: 'Respire pendant la planche.' },
      { tier: 2, name: 'Planche solide', key: ['plank'], crit: [{ ex: 'plank', sets: 3, target: 60, sessions: 2 }], advice: 'Serre les fessiers.' },
      { tier: 3, name: 'Hollow', key: ['hollow-hold'], crit: [{ ex: 'hollow-hold', sets: 3, target: 30, sessions: 2 }], advice: 'Plie les genoux si le bas du dos décolle.' },
      { tier: 4, name: 'Suspendu', key: ['knee-raise', 'hollow-hold'], crit: [{ ex: 'knee-raise', sets: 3, target: 12, sessions: 2 }], advice: 'Pas de balancier.' },
      { tier: 5, name: 'Jambes tendues', key: ['hanging-leg-raise'], crit: [{ ex: 'hanging-leg-raise', sets: 3, target: 10, sessions: 2 }], advice: 'Monte lentement, descends encore plus lentement.' },
      { tier: 6, name: 'L-sit', key: ['l-sit'], crit: [{ ex: 'l-sit', sets: 3, target: 15, sessions: 2 }], advice: 'Une jambe pliée pour commencer.' },
    ],
  },
  {
    slug: 'balance',
    name: 'Équilibre',
    tiers: [
      { tier: 1, name: 'Épaules fortes', key: ['pike-push-up'], crit: [{ ex: 'pike-push-up', sets: 3, target: 8, sessions: 2 }], advice: 'Hanches bien hautes.' },
      { tier: 2, name: 'Contre le mur', key: ['wall-plank-hold', 'crow-pose'], crit: [{ ex: 'wall-plank-hold', sets: 3, target: 30, sessions: 2 }], advice: 'Monte un peu plus haut le long du mur à chaque séance.' },
      { tier: 3, name: 'Poirier au mur', key: ['wall-handstand', 'crow-pose'], crit: [{ ex: 'wall-handstand', sets: 3, target: 45, sessions: 2 }], advice: 'Ventre face au mur pour un alignement propre.' },
      { tier: 4, name: 'Équilibre libre', key: ['handstand'], crit: [{ ex: 'handstand', sets: 5, target: 10, sessions: 2 }], advice: 'Beaucoup d’essais courts valent mieux que peu de longs.' },
    ],
  },
];

const now = () => new Date().toISOString();

export async function seedCatalog(db: SQLiteDatabase) {
  const t = now();
  for (const [slug, name, region] of MUSCLES) {
    await db.runAsync('insert or ignore into muscles (id, slug, name, body_region) values (?, ?, ?, ?)', `mu.${slug}`, slug, name, region);
  }
  for (const [slug, name] of EQUIPMENT) {
    await db.runAsync('insert or ignore into equipment (id, slug, name) values (?, ?, ?)', `eq.${slug}`, slug, name);
  }
  for (const e of E) {
    const id = `ex.${e.slug}`;
    await db.runAsync(
      `insert or ignore into exercises (id, slug, name, description, cues, category, discipline, difficulty, default_unit, unilateral,
        score_strength, score_flexibility, score_cardio, score_balance, created_at, updated_at)
       values (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      id, e.slug, e.name, e.desc, JSON.stringify(e.cues), e.cat, e.disc, e.diff, e.unit ?? 'reps', e.uni ? 1 : 0,
      e.q[0], e.q[1], e.q[2], e.q[3], t, t,
    );
    for (const [i, m] of e.mu.entries()) {
      await db.runAsync('insert or ignore into exercise_muscles (exercise_id, muscle_id, is_primary) values (?, ?, ?)', id, `mu.${m}`, i < 2 ? 1 : 0);
    }
    for (const [group, entry] of (e.eq ?? []).entries()) {
      for (const alt of entry.split('|')) {
        await db.runAsync('insert or ignore into exercise_equipment (exercise_id, equipment_id, equipment_group) values (?, ?, ?)', id, `eq.${alt}`, group);
      }
    }
  }
  for (const [a, b] of TREE) {
    await db.runAsync('insert or ignore into exercise_progressions (easier_id, harder_id) values (?, ?)', `ex.${a}`, `ex.${b}`);
  }
  for (const o of OBJECTIVES) {
    const id = `ob.${o.slug}`;
    await db.runAsync('insert or ignore into objectives (id, slug, name, kind) values (?, ?, ?, ?)', id, o.slug, o.name, o.kind);
    for (const [i, ex] of o.ladder.entries()) {
      await db.runAsync('insert or ignore into objective_exercises (objective_id, exercise_id, step) values (?, ?, ?)', id, `ex.${ex}`, i + 1);
    }
  }
  for (const [pos, tr] of TRACKS.entries()) {
    const trackId = `tr.${tr.slug}`;
    await db.runAsync('insert or ignore into coach_tracks (id, slug, name, position) values (?, ?, ?, ?)', trackId, tr.slug, tr.name, pos);
    for (const ti of tr.tiers) {
      await db.runAsync(
        'insert or ignore into coach_tiers (id, track_id, tier, name, key_exercise_ids, criteria, advice) values (?, ?, ?, ?, ?, ?, ?)',
        `ti.${tr.slug}.${ti.tier}`, trackId, ti.tier, ti.name,
        JSON.stringify(ti.key.map((k) => `ex.${k}`)),
        JSON.stringify(ti.crit.map((c) => ({ exercise_id: `ex.${c.ex}`, sets: c.sets, target: c.target, sessions: c.sessions }))),
        ti.advice,
      );
    }
  }
}

export const EXERCISE_COUNT = E.length;
