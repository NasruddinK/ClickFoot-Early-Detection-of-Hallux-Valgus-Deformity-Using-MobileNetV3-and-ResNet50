import { Ionicons } from '@expo/vector-icons';

export type StatusKey = 'normal' | 'early' | 'severe';

/** Maps the model's class name ("Normal", "Early HV", "Severe HV") to a stable key. */
export function statusKey(status: string | null | undefined): StatusKey {
  const s = (status ?? '').toLowerCase();
  if (s.includes('normal')) return 'normal';
  if (s.includes('severe')) return 'severe';
  return 'early';
}

export const STATUS_META: Record<StatusKey, { label: string; color: string; icon: keyof typeof Ionicons.glyphMap; level: number }> = {
  normal: { label: 'Normal', color: '#10B981', icon: 'checkmark-circle', level: 0 },
  early: { label: 'Early HV', color: '#F59E0B', icon: 'alert-circle', level: 1 },
  severe: { label: 'Severe HV', color: '#EF4444', icon: 'warning', level: 2 },
};

export function formatDate(iso: string, withTime = true) {
  return new Date(iso).toLocaleString(undefined, withTime ? { dateStyle: 'medium', timeStyle: 'short' } : { dateStyle: 'medium' });
}

export const DISCLAIMER =
  'ClickFoot is an AI screening aid for research and education. It does not diagnose Hallux Valgus and is not a ' +
  'substitute for clinical examination or weight-bearing X-rays by a qualified doctor.';
