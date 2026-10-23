// Level check: one question per coach track; each answer places the user on a tier (palier).
export type QuizQuestion = {
  track: string;
  question: string;
  answers: { label: string; tier: number }[];
};

export const QUIZ: QuizQuestion[] = [
  {
    track: 'push',
    question: 'Combien de pompes peux-tu faire d’affilée, corps bien droit ?',
    answers: [
      { label: 'Aucune, même sur les genoux c’est dur', tier: 1 },
      { label: 'Seulement sur les genoux', tier: 3 },
      { label: 'Entre 1 et 9', tier: 4 },
      { label: 'Entre 10 et 19', tier: 5 },
      { label: '20 ou plus', tier: 6 },
    ],
  },
  {
    track: 'pull',
    question: 'À la barre de traction, où en es-tu ?',
    answers: [
      { label: 'Je tiens moins de 20 secondes suspendu', tier: 1 },
      { label: 'Je tiens, mais aucune traction', tier: 2 },
      { label: 'Je descends lentement, mais je ne monte pas', tier: 4 },
      { label: '1 à 4 tractions', tier: 5 },
      { label: '5 tractions ou plus', tier: 6 },
    ],
  },
  {
    track: 'legs',
    question: 'Combien de squats complets d’affilée ?',
    answers: [
      { label: 'Moins de 10', tier: 1 },
      { label: '10 à 30', tier: 2 },
      { label: 'Plus de 30, les fentes sont faciles', tier: 3 },
      { label: 'Je fais déjà des squats bulgares', tier: 4 },
    ],
  },
  {
    track: 'core',
    question: 'Combien de temps tiens-tu la planche sur les avant-bras ?',
    answers: [
      { label: 'Moins de 30 secondes', tier: 1 },
      { label: '30 à 60 secondes', tier: 2 },
      { label: 'Plus d’une minute', tier: 3 },
      { label: 'Je lève les jambes tendues à la barre', tier: 5 },
    ],
  },
  {
    track: 'balance',
    question: 'Et l’équilibre sur les mains ?',
    answers: [
      { label: 'Jamais essayé', tier: 1 },
      { label: 'Je monte les pieds au mur', tier: 2 },
      { label: 'Je tiens le poirier au mur', tier: 3 },
      { label: 'Je tiens quelques secondes sans mur', tier: 4 },
    ],
  },
];

export function experienceFromTiers(tiers: Record<string, number>): 'beginner' | 'intermediate' | 'advanced' {
  const avg = Object.values(tiers).reduce((a, b) => a + b, 0) / Math.max(1, Object.values(tiers).length);
  return avg >= 5 ? 'advanced' : avg >= 3 ? 'intermediate' : 'beginner';
}
