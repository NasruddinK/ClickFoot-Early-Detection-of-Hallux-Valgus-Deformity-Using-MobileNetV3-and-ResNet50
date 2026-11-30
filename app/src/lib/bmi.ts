import { colors } from '@/theme';

export type BmiStatus = 'Underweight' | 'Normal' | 'Overweight' | 'Obese';

export function calculateBmi(weightKg: number, heightCm: number): number {
  const m = heightCm / 100;
  return Math.round((weightKg / (m * m)) * 10) / 10;
}

/** WHO adult categories. */
export function bmiStatus(bmi: number): BmiStatus {
  if (bmi < 18.5) return 'Underweight';
  if (bmi < 25) return 'Normal';
  if (bmi < 30) return 'Overweight';
  return 'Obese';
}

export const bmiColor: Record<BmiStatus, string> = {
  Underweight: colors.cyan,
  Normal: colors.green,
  Overweight: colors.amber,
  Obese: colors.red,
};
