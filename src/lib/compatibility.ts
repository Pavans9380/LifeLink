import type { BloodGroup } from '../types';

export const BLOOD_GROUPS: BloodGroup[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

export const RECIPIENT_CAN_RECEIVE_FROM: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export const DONOR_CAN_GIVE_TO: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'A+', 'B+', 'AB+'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'A+': ['A+', 'AB+'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'B+': ['B+', 'AB+'],
  'AB-': ['AB-', 'AB+'],
  'AB+': ['AB+'],
};

export function getCompatibleDonorGroups(recipientGroup: BloodGroup): BloodGroup[] {
  return RECIPIENT_CAN_RECEIVE_FROM[recipientGroup] ?? [];
}

export function getCompatibleRecipientGroups(donorGroup: BloodGroup): BloodGroup[] {
  return DONOR_CAN_GIVE_TO[donorGroup] ?? [];
}

export function isBloodCompatible(donorGroup: BloodGroup, recipientGroup: BloodGroup): boolean {
  return RECIPIENT_CAN_RECEIVE_FROM[recipientGroup]?.includes(donorGroup) ?? false;
}

export function haversineKm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) * Math.sin(dLon / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
  return Math.round(R * c * 10) / 10;
}

export interface EligibilityInput {
  age: number;
  weightKg: number;
  lastDonationDate: string | null;
  recentIllnessOrAntibiotics?: boolean;
}

export interface EligibilityResult {
  eligible: boolean;
  daysSinceLastDonation: number | null;
  daysRemaining: number;
  nextEligibleDate: string;
  checklist: Array<{
    label: string;
    passed: boolean;
    detail: string;
  }>;
}

export function evaluateDonorEligibility(input: EligibilityInput): EligibilityResult {
  const now = new Date();
  const todayIso = now.toISOString().slice(0, 10);

  const ageValid = input.age >= 18 && input.age <= 65;
  const weightValid = input.weightKg >= 50;
  const healthValid = !input.recentIllnessOrAntibiotics;

  let daysSince: number | null = null;
  let intervalValid = true;
  let daysRemaining = 0;
  let nextEligibleDate = todayIso;

  if (input.lastDonationDate) {
    const last = new Date(input.lastDonationDate);
    if (!Number.isNaN(last.getTime())) {
      daysSince = Math.floor((now.getTime() - last.getTime()) / (1000 * 60 * 60 * 24));
      if (daysSince < 90) {
        intervalValid = false;
        daysRemaining = 90 - daysSince;
        const nextDate = new Date(last.getTime() + 90 * 24 * 60 * 60 * 1000);
        nextEligibleDate = nextDate.toISOString().slice(0, 10);
      }
    }
  }

  return {
    eligible: ageValid && weightValid && intervalValid && healthValid,
    daysSinceLastDonation: daysSince,
    daysRemaining,
    nextEligibleDate,
    checklist: [
      {
        label: 'Age requirement (18–65 years)',
        passed: ageValid,
        detail: ageValid ? `${input.age} yrs meets standard range` : `${input.age} yrs is outside 18–65 range`,
      },
      {
        label: 'Minimum body weight (50 kg)',
        passed: weightValid,
        detail: weightValid ? `${input.weightKg} kg meets threshold` : `${input.weightKg} kg is below 50 kg`,
      },
      {
        label: '90-day whole blood interval',
        passed: intervalValid,
        detail:
          daysSince === null
            ? 'No prior donation recorded'
            : intervalValid
              ? `${daysSince} days since last donation`
              : `${daysSince} days elapsed (${daysRemaining} days left until ${nextEligibleDate})`,
      },
      {
        label: 'Health & medication screen',
        passed: healthValid,
        detail: healthValid ? 'No recent fever or antibiotic course' : 'Wait 14 days after completing antibiotics/recovery',
      },
    ],
  };
}

export function answerOfflineHelperQuery(rawQuery: string): string {
  const q = rawQuery.trim().toLowerCase();
  if (!q) {
    return 'Ask about any blood type compatibility (e.g., "Who can donate to B+?" or "Can O- donate to AB+?"), rare phenotypes like Bombay (Oh) or Rh-null, or donation interval rules.';
  }

  if (q.includes('bombay') || q.includes('oh')) {
    return 'Bombay phenotype (Oh / hh) lacks the H antigen. Even Group O blood cannot be safely transfused to a Bombay Oh patient because O cells carry the H antigen. Only another Bombay (Oh) donor or autologous unit is compatible. Use the Rare Blood Network tab to coordinate directly with verified Oh registries.';
  }

  if (q.includes('rh-null') || q.includes('rh null') || q.includes('golden blood')) {
    return 'Rh-null ("Golden Blood") lacks all 61 Rh antigens. Rh-null donors can donate red cells to patients with rare Rh antibodies, but Rh-null recipients can generally only receive Rh-null units. LifeLink tracks verified Rh-null volunteers in the Rare Blood Network.';
  }

  const matchedGroup = BLOOD_GROUPS.find((bg) => {
    const escaped = bg.replace('+', '\\+').replace('-', '\\-');
    return new RegExp(`(^|\\s)${escaped}(\\s|\\?|$|,|\\.)`, 'i').test(q);
  });

  if (matchedGroup) {
    const donors = getCompatibleDonorGroups(matchedGroup).join(', ');
    const recipients = getCompatibleRecipientGroups(matchedGroup).join(', ');
    return `For ${matchedGroup} red blood cells:\n• Can safely RECEIVE from: ${donors}\n• Can safely DONATE to: ${recipients}\nNote: For plasma transfusions, compatibility reverses (AB is universal plasma donor). Always verify cross-match at the receiving hospital blood bank.`;
  }

  if (q.includes('interval') || q.includes('often') || q.includes('days') || q.includes('wait') || q.includes('when can i donate')) {
    return 'Standard whole blood donation requires a 90-day (3-month) recovery gap between donations. Platelet apheresis donors may donate every 14 days (up to 24 times/year) if platelet count exceeds 150,000/µL. Use the Eligibility Calculator tab above to check your exact next eligible date.';
  }

  if (q.includes('platelet') || q.includes('plasma')) {
    return 'Component guidance:\n• Whole Blood / Packed RBC: 90-day interval, shelf life 35–42 days.\n• Platelets: 5-day shelf life (critical for dengue/oncology SOS); 14-day donor interval.\n• Fresh Frozen Plasma (FFP): AB+ and AB- are universal plasma donors.';
  }

  if (q.includes('sos') || q.includes('emergency') || q.includes('privacy') || q.includes('phone')) {
    return 'LifeLink keeps donor phone numbers and street addresses masked in public search and map pins. When an Emergency SOS is broadcast, matching donors receive an in-app alert; only after a donor explicitly clicks "Accept SOS & Share Contact" are their phone details shared with the requesting hospital or patient.';
  }

  return 'Offline Rule Assistant ready:\n• Try asking "Who can donate to A-?" or "O- compatibility"\n• Ask about "Bombay Oh", "Rh-null", "90 day interval", or "platelet shelf life"\n• Switch to the Eligibility Calculator tab to evaluate age, weight, and last donation date.';
}
