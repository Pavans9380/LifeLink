export type UserRole = 'donor' | 'patient' | 'hospital' | 'admin';

export type BloodGroup = 'O-' | 'O+' | 'A-' | 'A+' | 'B-' | 'B+' | 'AB-' | 'AB+';

export type BloodComponent = 'Whole Blood' | 'Packed RBC' | 'Platelets' | 'Plasma';

export type UrgencyLevel = 'Critical' | 'High' | 'Normal';

export type SosStatus = 'Open' | 'Donor Responding' | 'Fulfilled';

export type Language = 'en' | 'kn' | 'hi';

export interface DonorRecord {
  id: number;
  userId: number;
  maskedHandle: string;
  fullName: string | null;
  phone: string | null;
  streetAddress: string | null;
  bloodGroup: BloodGroup;
  city: string;
  area: string;
  latitude: number;
  longitude: number;
  isAvailable: boolean;
  isVerified: boolean;
  allowDirectContact: boolean;
  lastDonationDate: string | null;
  age: number;
  weightKg: number;
  totalDonations: number;
  rarePhenotype: string | null;
  distanceKm?: number;
  contactRevealed?: boolean;
}

export interface HospitalRecord {
  id: number;
  userId: number;
  name: string;
  city: string;
  address: string;
  latitude: number;
  longitude: number;
  phone: string;
  isVerified: boolean;
  totalUnits?: number;
  availableGroups?: BloodGroup[];
  distanceKm?: number;
}

export interface UserProfile {
  id: number;
  email: string;
  fullName: string;
  role: UserRole;
  phone: string;
  city: string;
  isVerified: boolean;
  createdAt: string;
  donor?: DonorRecord | null;
  hospital?: HospitalRecord | null;
}

export interface InventoryItem {
  id: number;
  hospitalId: number;
  hospitalName: string;
  city: string;
  bloodGroup: BloodGroup;
  component: BloodComponent;
  units: number;
  expiryDate: string;
  updatedAt: string;
  isLowStock: boolean;
  isExpiringSoon: boolean;
}

export interface SosResponseRecord {
  id: number;
  sosId: number;
  donorId: number;
  donorHandle: string;
  donorName: string | null;
  donorPhone: string | null;
  donorArea: string;
  donorBloodGroup: BloodGroup;
  status: 'accepted' | 'declined';
  contactShared: boolean;
  respondedAt: string;
}

export interface SosRequestRecord {
  id: number;
  requestCode: string;
  requesterUserId: number;
  patientName: string;
  bloodGroup: BloodGroup;
  unitsRequired: number;
  hospitalName: string;
  city: string;
  urgency: UrgencyLevel;
  status: SosStatus;
  notes: string;
  createdAt: string;
  responses: SosResponseRecord[];
}

export interface DonationCamp {
  id: number;
  title: string;
  organizer: string;
  hospitalId: number | null;
  city: string;
  venue: string;
  campDate: string;
  startTime: string;
  endTime: string;
  totalSlots: number;
  bookedSlots: number;
  imageUrl: string;
  hasRsvped: boolean;
}

export interface NotificationItem {
  id: number;
  userId: number;
  title: string;
  message: string;
  type: 'sos' | 'inventory' | 'camp' | 'verification';
  isRead: boolean;
  createdAt: string;
}

export interface PortalSummary {
  totalUnits: number;
  verifiedHospitals: number;
  activeDonors: number;
  openSosCount: number;
  fulfilledSosCount: number;
  upcomingCampsCount: number;
  rareDonorCount: number;
  unitsByGroup: Array<{ bloodGroup: BloodGroup; units: number }>;
}

export interface AnalyticsSummary {
  totals: {
    totalUnits: number;
    totalDonations: number;
    openSos: number;
    respondingSos: number;
    fulfilledSos: number;
    fulfillmentRate: number;
    verifiedHospitals: number;
    verifiedDonors: number;
  };
  supplyVsDemand: Array<{
    bloodGroup: BloodGroup;
    supplyUnits: number;
    demandUnits: number;
  }>;
  sosBreakdown: Array<{
    name: string;
    value: number;
  }>;
  monthlyDonations: Array<{
    month: string;
    donations: number;
    emergencyFulfilled: number;
  }>;
}
