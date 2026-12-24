import { Ionicons } from '@expo/vector-icons';
import { StatusKey } from './status';

type Icon = keyof typeof Ionicons.glyphMap;

export type Exercise = { name: string; icon: Icon; dose: string; steps: string[]; forStatus: StatusKey[] };
export type Tip = { icon: Icon; title: string; text: string };

/** General, non-surgical foot exercises. Stop any exercise that causes sharp pain. */
export const EXERCISES: Exercise[] = [
  {
    name: 'Toe spreads',
    icon: 'hand-left-outline',
    dose: '10 reps · hold 5 s · 1–2× daily',
    forStatus: ['normal', 'early', 'severe'],
    steps: [
      'Sit with both feet flat on the floor.',
      'Spread all your toes as wide apart as you can without curling them.',
      'Hold for 5 seconds, then relax.',
    ],
  },
  {
    name: 'Big-toe lift (toe yoga)',
    icon: 'swap-vertical-outline',
    dose: '10 reps each way · daily',
    forStatus: ['normal', 'early'],
    steps: [
      'Keep the four small toes pressed down and lift only the big toe.',
      'Lower it, then press the big toe down and lift the four small toes.',
      'Move slowly; it gets easier with practice.',
    ],
  },
  {
    name: 'Towel curls',
    icon: 'reorder-three-outline',
    dose: '10–15 curls · 2–3 sets',
    forStatus: ['normal', 'early', 'severe'],
    steps: [
      'Sit with a small towel flat under your bare foot.',
      'Scrunch the towel towards you using only your toes.',
      'Push it back out and repeat.',
    ],
  },
  {
    name: 'Short-foot (arch doming)',
    icon: 'git-commit-outline',
    dose: '10 reps · hold 5 s · daily',
    forStatus: ['normal', 'early'],
    steps: [
      'Stand or sit with the foot flat.',
      'Draw the ball of the foot towards the heel to raise the arch — without curling the toes.',
      'Hold 5 seconds and relax. This strengthens the small foot muscles that support the big toe.',
    ],
  },
  {
    name: 'Marble pick-up',
    icon: 'ellipse-outline',
    dose: '20 marbles · daily',
    forStatus: ['early'],
    steps: ['Scatter about 20 marbles on the floor.', 'Pick each one up with your toes and drop it into a bowl.'],
  },
  {
    name: 'Gentle big-toe stretch',
    icon: 'resize-outline',
    dose: 'Hold 15–30 s · 3 times',
    forStatus: ['early', 'severe'],
    steps: [
      'Sit and cross the foot over the opposite knee.',
      'With your fingers, gently guide the big toe into a straighter position.',
      'Stop if you feel pain — it should only be a mild stretch.',
    ],
  },
  {
    name: 'Calf stretch',
    icon: 'walk-outline',
    dose: 'Hold 30 s · 3 times each leg',
    forStatus: ['normal', 'early', 'severe'],
    steps: [
      'Face a wall with hands on it, one foot behind the other.',
      'Keep the back heel down and knee straight; lean forward until you feel a stretch in the calf.',
      'Tight calves increase pressure on the forefoot when walking.',
    ],
  },
];

export const FOOTWEAR: Tip[] = [
  { icon: 'resize-outline', title: 'Wide, deep toe box', text: 'Your toes should be able to wiggle freely. Avoid pointed or narrow shoes that squeeze the big toe inwards.' },
  { icon: 'trending-down-outline', title: 'Low heels', text: 'Keep heels low (ideally under about 4 cm). High heels push body weight onto the forefoot and big-toe joint.' },
  { icon: 'layers-outline', title: 'Soft upper, no seam over the bump', text: 'Choose soft leather, mesh or knit uppers so nothing rubs the bunion area.' },
  { icon: 'link-outline', title: 'Adjustable fastening', text: 'Laces or straps let you loosen the shoe across the forefoot as your feet swell during the day.' },
  { icon: 'time-outline', title: 'Shop later in the day', text: 'Feet are largest in the afternoon. Measure both feet and fit the larger one.' },
];

export const AIDS: Tip[] = [
  { icon: 'git-network-outline', title: 'Toe separators / spacers', text: 'Soft silicone spacers between the 1st and 2nd toe can ease rubbing and discomfort. They do not straighten the bone.' },
  { icon: 'shield-outline', title: 'Bunion pads or gel sleeves', text: 'Cushion the bump inside the shoe to reduce friction and pressure.' },
  { icon: 'footsteps-outline', title: 'Orthotic insoles', text: 'Arch-support insoles can help if you have flat feet or roll inwards when walking. A podiatrist can recommend the right type.' },
  { icon: 'moon-outline', title: 'Night splints', text: 'May relieve pain for some people. Evidence that they correct the angle long-term is limited.' },
  { icon: 'snow-outline', title: 'Rest & cold packs', text: 'After a long day, a cold pack wrapped in a cloth for 10–15 minutes can calm a sore, swollen joint.' },
];

/** Signs that need a doctor regardless of the AI result. */
export const RED_FLAGS: string[] = [
  'Severe or rapidly worsening pain at the big-toe joint',
  'Joint that is suddenly hot, red and very swollen (needs urgent review — could be gout or infection)',
  'Numbness, tingling or burning in the toes',
  'Big toe crossing over or under the second toe',
  'A sore, blister or wound over the bunion — especially if you have diabetes',
  'Pain that stops you walking normally or wearing ordinary shoes',
];

export const STATUS_PLAN: Record<StatusKey, { headline: string; summary: string; steps: string[] }> = {
  normal: {
    headline: 'Keep your feet healthy',
    summary: 'No signs of Hallux Valgus were detected. Prevention focuses on good footwear and strong foot muscles.',
    steps: [
      'Do the foot exercises a few times a week to keep the toe muscles strong.',
      'Wear shoes with a wide toe box and low heels for daily use.',
      'Re-scan every few months, especially if HV runs in your family.',
    ],
  },
  early: {
    headline: 'Act early with conservative care',
    summary:
      'Early signs of Hallux Valgus were detected. Non-surgical care is most effective at this stage to ease symptoms and may help slow progression.',
    steps: [
      'Start the daily foot-exercise routine in the ClickFoot Care Guide.',
      'Switch to wide, low-heeled shoes and consider toe spacers or bunion pads for comfort.',
      'Book a check-up with a podiatrist or physiotherapist for assessment and insoles if needed.',
      'Re-scan monthly and log symptoms on the Progress page to watch for changes.',
    ],
  },
  severe: {
    headline: 'Please see a specialist',
    summary:
      'Signs of severe Hallux Valgus were detected. Please consult an orthopaedic surgeon or podiatrist. A weight-bearing X-ray is needed to measure the angles and plan treatment.',
    steps: [
      'Arrange an appointment with an orthopaedic or foot & ankle specialist (a GP or klinik kesihatan can refer you).',
      'Bring the ClickFoot PDF report from the Scan Detail page to the appointment.',
      'Until then, wear roomy, low-heeled shoes and use pads or spacers for comfort.',
      'Only do gentle exercises that are pain-free. Surgery is usually considered when pain limits daily life despite conservative care.',
    ],
  },
};

export function bmiAdvice(bmiStatus: string | null | undefined): Tip | null {
  switch (bmiStatus) {
    case 'Overweight':
    case 'Obese':
      return {
        icon: 'scale-outline',
        title: `BMI: ${bmiStatus}`,
        text:
          'Extra body weight increases pressure on the forefoot and big-toe joint with every step, which can make bunion pain worse. ' +
          'Gradual weight management with low-impact activity (cycling, swimming, walking in supportive shoes) can reduce foot load.',
      };
    case 'Underweight':
      return {
        icon: 'nutrition-outline',
        title: 'BMI: Underweight',
        text: 'Consider discussing nutrition with a doctor or dietitian. Strong muscles and healthy bones support the foot.',
      };
    case 'Normal':
      return { icon: 'checkmark-circle-outline', title: 'BMI: Normal', text: 'Your BMI is in the healthy range — keep it up to limit extra load on your feet.' };
    default:
      return null;
  }
}
