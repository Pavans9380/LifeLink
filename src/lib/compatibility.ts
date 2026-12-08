export type BloodGroup = 'A+' | 'A-' | 'B+' | 'B-' | 'AB+' | 'AB-' | 'O+' | 'O-';

export type BloodComponent =
  | 'Whole Blood'
  | 'Red Blood Cells'
  | 'Plasma'
  | 'Platelets'
  | 'Cryoprecipitate';

export const BLOOD_GROUPS: BloodGroup[] = ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'];

export const BLOOD_COMPONENTS: BloodComponent[] = [
  'Whole Blood',
  'Red Blood Cells',
  'Plasma',
  'Platelets',
  'Cryoprecipitate',
];

export const RARE_BLOOD_GROUPS: BloodGroup[] = ['AB-', 'B-', 'A-', 'O-'];

/**
 * Clinically validated donor compatibility map keyed by recipient blood group
 * and blood component. Note: RBC/Whole Blood vs. Plasma (FFP) follow inverse ABO rules.
 * Final compatibility and cross-matching MUST always be confirmed by qualified blood bank staff.
 */
const RBC_DONORS_FOR_RECIPIENT: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O-', 'O+'],
  'A-': ['O-', 'A-'],
  'A+': ['O-', 'O+', 'A-', 'A+'],
  'B-': ['O-', 'B-'],
  'B+': ['O-', 'O+', 'B-', 'B+'],
  'AB-': ['O-', 'A-', 'B-', 'AB-'],
  'AB+': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

const WHOLE_BLOOD_DONORS_FOR_RECIPIENT: Record<BloodGroup, BloodGroup[]> = {
  'O-': ['O-'],
  'O+': ['O+'],
  'A-': ['A-'],
  'A+': ['A+'],
  'B-': ['B-'],
  'B+': ['B+'],
  'AB-': ['AB-'],
  'AB+': ['AB+'],
};

// Fresh Frozen Plasma / Cryoprecipitate: AB is universal donor; O is universal recipient
const PLASMA_DONORS_FOR_RECIPIENT: Record<BloodGroup, BloodGroup[]> = {
  'AB+': ['AB+', 'AB-'],
  'AB-': ['AB-', 'AB+'],
  'A+': ['A+', 'A-', 'AB+', 'AB-'],
  'A-': ['A-', 'A+', 'AB-', 'AB+'],
  'B+': ['B+', 'B-', 'AB+', 'AB-'],
  'B-': ['B-', 'B+', 'AB-', 'AB+'],
  'O+': ['O+', 'O-', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-'],
  'O-': ['O-', 'O+', 'A-', 'A+', 'B-', 'B+', 'AB-', 'AB+'],
};

export function getCompatibleDonorGroups(
  recipientGroup: string,
  component: string = 'Red Blood Cells'
): BloodGroup[] {
  const group = recipientGroup as BloodGroup;
  if (!BLOOD_GROUPS.includes(group)) return [];

  switch (component) {
    case 'Whole Blood':
      return WHOLE_BLOOD_DONORS_FOR_RECIPIENT[group] ?? [group];
    case 'Plasma':
    case 'Cryoprecipitate':
      return PLASMA_DONORS_FOR_RECIPIENT[group] ?? [group];
    case 'Platelets':
      // ABO-identical preferred; plasma-compatible or group-matched accepted under medical supervision
      return RBC_DONORS_FOR_RECIPIENT[group] ?? [group];
    case 'Red Blood Cells':
    default:
      return RBC_DONORS_FOR_RECIPIENT[group] ?? [group];
  }
}

export function isCompatible(
  donorGroup: string,
  recipientGroup: string,
  component: string = 'Red Blood Cells'
): boolean {
  return getCompatibleDonorGroups(recipientGroup, component).includes(donorGroup as BloodGroup);
}

export function haversineKm(
  lat1?: number | null,
  lon1?: number | null,
  lat2?: number | null,
  lon2?: number | null
): number | null {
  if (
    lat1 === null ||
    lat1 === undefined ||
    lon1 === null ||
    lon1 === undefined ||
    lat2 === null ||
    lat2 === undefined ||
    lon2 === null ||
    lon2 === undefined
  ) {
    return null;
  }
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

export function daysSinceLastDonation(lastDonationDate?: string | null): number | null {
  if (!lastDonationDate) return null;
  const parsed = new Date(lastDonationDate);
  if (Number.isNaN(parsed.getTime())) return null;
  const diffMs = Date.now() - parsed.getTime();
  return Math.floor(diffMs / (1000 * 60 * 60 * 24));
}

export function meetsStandardInterval(lastDonationDate?: string | null, minDays = 90): boolean {
  const days = daysSinceLastDonation(lastDonationDate);
  if (days === null) return true;
  return days >= minDays;
}
