import { relations } from 'drizzle-orm';
import {
  boolean,
  doublePrecision,
  index,
  integer,
  jsonb,
  pgTable,
  serial,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

export const users = pgTable(
  'users',
  {
    id: serial('id').primaryKey(),
    uid: text('uid').notNull().unique(),
    email: text('email').notNull().unique(),
    phone: text('phone'),
    passwordHash: text('password_hash'),
    fullName: text('full_name').notNull(),
    role: text('role').notNull().default('patient'), // donor | patient | hospital | blood_bank | admin
    emailVerified: boolean('email_verified').notNull().default(false),
    phoneVerified: boolean('phone_verified').notNull().default(false),
    otpCode: text('otp_code'),
    otpExpiresAt: timestamp('otp_expires_at'),
    resetToken: text('reset_token'),
    resetExpiresAt: timestamp('reset_expires_at'),
    preferredLanguage: text('preferred_language').notNull().default('en'),
    notificationPrefs: jsonb('notification_prefs')
      .$type<{
        inApp: boolean;
        email: boolean;
        sms: boolean;
        whatsapp: boolean;
        emergencyAlerts: boolean;
      }>()
      .notNull()
      .default({
        inApp: true,
        email: true,
        sms: false,
        whatsapp: false,
        emergencyAlerts: true,
      }),
    isActive: boolean('is_active').notNull().default(true),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('users_role_idx').on(table.role)]
);

export const donors = pgTable(
  'donors',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull()
      .unique(),
    bloodGroup: text('blood_group').notNull(), // A+, A-, B+, B-, AB+, AB-, O+, O-
    dateOfBirth: text('date_of_birth').notNull(),
    gender: text('gender'),
    city: text('city').notNull(),
    state: text('state').notNull(),
    address: text('address').notNull(),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    locationConsent: boolean('location_consent').notNull().default(false),
    lastDonationDate: text('last_donation_date'),
    isAvailable: boolean('is_available').notNull().default(true),
    isVerified: boolean('is_verified').notNull().default(false),
    medicalEligibilityStatus: text('medical_eligibility_status')
      .notNull()
      .default('pending_clinical_review'), // pending_clinical_review | cleared_by_staff | deferred
    medicalClearedBy: text('medical_cleared_by'),
    profilePhotoUrl: text('profile_photo_url'),
    privacyShowOnMap: boolean('privacy_show_on_map').notNull().default(true),
    privacyAllowDirectContact: boolean('privacy_allow_direct_contact').notNull().default(false),
    totalDonations: integer('total_donations').notNull().default(0),
    points: integer('points').notNull().default(0),
    badgeTier: text('badge_tier').notNull().default('First Step'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('donors_blood_group_idx').on(table.bloodGroup),
    index('donors_city_state_idx').on(table.city, table.state),
    index('donors_avail_verified_idx').on(table.isAvailable, table.isVerified),
  ]
);

export const hospitals = pgTable(
  'hospitals',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    registrationNumber: text('registration_number').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    address: text('address').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    emergencyDeskPhone: text('emergency_desk_phone'),
    authorizedStaff: jsonb('authorized_staff')
      .$type<Array<{ name: string; role: string; email: string; active: boolean }>>()
      .notNull()
      .default([]),
    isVerified: boolean('is_verified').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('hospitals_city_idx').on(table.city, table.state)]
);

export const bloodBanks = pgTable(
  'blood_banks',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    name: text('name').notNull(),
    licenseNumber: text('license_number').notNull(),
    city: text('city').notNull(),
    state: text('state').notNull(),
    address: text('address').notNull(),
    latitude: doublePrecision('latitude').notNull(),
    longitude: doublePrecision('longitude').notNull(),
    phone: text('phone').notNull(),
    email: text('email').notNull(),
    operatingHours: text('operating_hours').notNull().default('24/7 Emergency Operations'),
    isVerified: boolean('is_verified').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('blood_banks_city_idx').on(table.city, table.state)]
);

export const bloodInventory = pgTable(
  'blood_inventory',
  {
    id: serial('id').primaryKey(),
    bloodBankId: integer('blood_bank_id')
      .references(() => bloodBanks.id, { onDelete: 'cascade' })
      .notNull(),
    batchCode: text('batch_code').notNull(),
    bloodGroup: text('blood_group').notNull(),
    componentType: text('component_type').notNull(), // Whole Blood | Red Blood Cells | Plasma | Platelets | Cryoprecipitate
    unitsAvailable: integer('units_available').notNull().default(0),
    collectionDate: text('collection_date').notNull(),
    expiryDate: text('expiry_date').notNull(),
    status: text('status').notNull().default('available'), // available | low | expiring_soon | expired | reserved | transferred
    updatedByUserId: integer('updated_by_user_id').references(() => users.id),
    notes: text('notes'),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('inventory_group_comp_idx').on(table.bloodGroup, table.componentType),
    index('inventory_expiry_idx').on(table.expiryDate),
    index('inventory_bank_idx').on(table.bloodBankId),
  ]
);

export const inventoryTransfers = pgTable('inventory_transfers', {
  id: serial('id').primaryKey(),
  fromBloodBankId: integer('from_blood_bank_id')
    .references(() => bloodBanks.id)
    .notNull(),
  toFacilityName: text('to_facility_name').notNull(),
  toBloodBankId: integer('to_blood_bank_id').references(() => bloodBanks.id),
  bloodGroup: text('blood_group').notNull(),
  componentType: text('component_type').notNull(),
  units: integer('units').notNull(),
  status: text('status').notNull().default('in_transit'), // requested | in_transit | completed | cancelled
  authorizedByUserId: integer('authorized_by_user_id').references(() => users.id),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const emergencyRequests = pgTable(
  'emergency_requests',
  {
    id: serial('id').primaryKey(),
    requestCode: text('request_code').notNull().unique(),
    requesterUserId: integer('requester_user_id').references(() => users.id),
    patientName: text('patient_name').notNull(),
    hospitalName: text('hospital_name').notNull(),
    hospitalId: integer('hospital_id').references(() => hospitals.id),
    requiredBloodGroup: text('required_blood_group').notNull(),
    componentRequired: text('component_required').notNull(),
    unitsRequired: integer('units_required').notNull(),
    unitsFulfilled: integer('units_fulfilled').notNull().default(0),
    hospitalCity: text('hospital_city').notNull(),
    hospitalState: text('hospital_state').notNull(),
    hospitalAddress: text('hospital_address').notNull(),
    latitude: doublePrecision('latitude'),
    longitude: doublePrecision('longitude'),
    requiredBy: text('required_by').notNull(),
    emergencyLevel: text('emergency_level').notNull(), // Critical | High | Normal
    contactName: text('contact_name').notNull(),
    contactPhone: text('contact_phone').notNull(),
    medicalDocPath: text('medical_doc_path'),
    medicalDocName: text('medical_doc_name'),
    status: text('status').notNull().default('Submitted'), // Submitted | Under Verification | Searching for Blood | Donor Responded | Blood Bank Contacted | Fulfilled | Cancelled
    isFlaggedSuspicious: boolean('is_flagged_suspicious').notNull().default(false),
    flagReason: text('flag_reason'),
    escalatedToBloodBankId: integer('escalated_to_blood_bank_id').references(() => bloodBanks.id),
    createdAt: timestamp('created_at').defaultNow().notNull(),
    updatedAt: timestamp('updated_at').defaultNow().notNull(),
  },
  (table) => [
    index('sos_status_level_idx').on(table.status, table.emergencyLevel),
    index('sos_blood_city_idx').on(table.requiredBloodGroup, table.hospitalCity),
  ]
);

export const donorResponses = pgTable('donor_responses', {
  id: serial('id').primaryKey(),
  requestId: integer('request_id')
    .references(() => emergencyRequests.id, { onDelete: 'cascade' })
    .notNull(),
  donorId: integer('donor_id')
    .references(() => donors.id, { onDelete: 'cascade' })
    .notNull(),
  responseStatus: text('response_status').notNull(), // pending | accepted | declined | completed
  etaMinutes: integer('eta_minutes'),
  notes: text('notes'),
  respondedAt: timestamp('responded_at').defaultNow().notNull(),
});

export const donationCamps = pgTable('donation_camps', {
  id: serial('id').primaryKey(),
  organizerBloodBankId: integer('organizer_blood_bank_id').references(() => bloodBanks.id),
  organizerUserId: integer('organizer_user_id').references(() => users.id),
  title: text('title').notNull(),
  description: text('description').notNull(),
  city: text('city').notNull(),
  state: text('state').notNull(),
  venueAddress: text('venue_address').notNull(),
  latitude: doublePrecision('latitude').notNull(),
  longitude: doublePrecision('longitude').notNull(),
  startTime: text('start_time').notNull(),
  endTime: text('end_time').notNull(),
  totalSlots: integer('total_slots').notNull().default(50),
  bookedSlots: integer('booked_slots').notNull().default(0),
  status: text('status').notNull().default('upcoming'), // upcoming | active | completed | cancelled
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const donationHistory = pgTable('donation_history', {
  id: serial('id').primaryKey(),
  donorId: integer('donor_id')
    .references(() => donors.id, { onDelete: 'cascade' })
    .notNull(),
  bloodBankId: integer('blood_bank_id').references(() => bloodBanks.id),
  campId: integer('camp_id').references(() => donationCamps.id),
  requestId: integer('request_id').references(() => emergencyRequests.id),
  componentType: text('component_type').notNull(),
  unitsDonated: integer('units_donated').notNull().default(1),
  donationDate: text('donation_date').notNull(),
  verifiedByStaff: text('verified_by_staff'),
  remarks: text('remarks'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const appointments = pgTable('appointments', {
  id: serial('id').primaryKey(),
  userId: integer('user_id')
    .references(() => users.id, { onDelete: 'cascade' })
    .notNull(),
  donorId: integer('donor_id').references(() => donors.id),
  campId: integer('camp_id').references(() => donationCamps.id),
  bloodBankId: integer('blood_bank_id').references(() => bloodBanks.id),
  appointmentType: text('appointment_type').notNull(), // donation_slot | volunteer
  scheduledAt: text('scheduled_at').notNull(),
  status: text('status').notNull().default('booked'), // booked | checked_in | completed | cancelled
  notes: text('notes'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const notifications = pgTable(
  'notifications',
  {
    id: serial('id').primaryKey(),
    userId: integer('user_id')
      .references(() => users.id, { onDelete: 'cascade' })
      .notNull(),
    title: text('title').notNull(),
    message: text('message').notNull(),
    type: text('type').notNull(), // sos_alert | donor_response | status_update | low_stock | reminder | appointment | verification
    channel: text('channel').notNull().default('in_app'), // in_app | email | sms | whatsapp
    deliveryStatus: text('delivery_status').notNull().default('delivered_in_app'),
    relatedEntityId: text('related_entity_id'),
    isRead: boolean('is_read').notNull().default(false),
    createdAt: timestamp('created_at').defaultNow().notNull(),
  },
  (table) => [index('notifications_user_read_idx').on(table.userId, table.isRead)]
);

export const certificates = pgTable('certificates', {
  id: serial('id').primaryKey(),
  certificateCode: text('certificate_code').notNull().unique(),
  donorId: integer('donor_id')
    .references(() => donors.id, { onDelete: 'cascade' })
    .notNull(),
  donationHistoryId: integer('donation_history_id').references(() => donationHistory.id),
  milestoneTitle: text('milestone_title').notNull(),
  unitsTotal: integer('units_total').notNull(),
  issuedBy: text('issued_by').notNull(),
  issuedAt: timestamp('issued_at').defaultNow().notNull(),
});

export const qrIdentities = pgTable('qr_identities', {
  id: serial('id').primaryKey(),
  donorId: integer('donor_id')
    .references(() => donors.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  verificationToken: text('verification_token').notNull().unique(),
  isActive: boolean('is_active').notNull().default(true),
  lastVerifiedAt: timestamp('last_verified_at'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const rareDonorProfiles = pgTable('rare_donor_profiles', {
  id: serial('id').primaryKey(),
  donorId: integer('donor_id')
    .references(() => donors.id, { onDelete: 'cascade' })
    .notNull()
    .unique(),
  rarePhenotype: text('rare_phenotype').notNull(),
  registryNotes: text('registry_notes'),
  emergencyOptIn: boolean('emergency_opt_in').notNull().default(true),
  verifiedByAdmin: boolean('verified_by_admin').notNull().default(false),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const auditLogs = pgTable('audit_logs', {
  id: serial('id').primaryKey(),
  actorUserId: integer('actor_user_id').references(() => users.id),
  actorEmail: text('actor_email'),
  action: text('action').notNull(),
  entityType: text('entity_type').notNull(),
  entityId: text('entity_id'),
  details: jsonb('details').$type<Record<string, unknown>>().default({}),
  ipAddress: text('ip_address'),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

export const chatHistory = pgTable('chat_history', {
  id: serial('id').primaryKey(),
  userId: integer('user_id').references(() => users.id, { onDelete: 'cascade' }),
  sessionId: text('session_id').notNull(),
  role: text('role').notNull(), // user | assistant
  message: text('message').notNull(),
  metadata: jsonb('metadata').$type<Record<string, unknown>>().default({}),
  createdAt: timestamp('created_at').defaultNow().notNull(),
});

// Relations
export const usersRelations = relations(users, ({ one, many }) => ({
  donorProfile: one(donors, { fields: [users.id], references: [donors.userId] }),
  hospitals: many(hospitals),
  bloodBanks: many(bloodBanks),
  notifications: many(notifications),
}));

export const donorsRelations = relations(donors, ({ one, many }) => ({
  user: one(users, { fields: [donors.userId], references: [users.id] }),
  qrIdentity: one(qrIdentities, { fields: [donors.id], references: [qrIdentities.donorId] }),
  rareProfile: one(rareDonorProfiles, { fields: [donors.id], references: [rareDonorProfiles.donorId] }),
  donations: many(donationHistory),
  certificates: many(certificates),
  responses: many(donorResponses),
}));

export const bloodBanksRelations = relations(bloodBanks, ({ one, many }) => ({
  user: one(users, { fields: [bloodBanks.userId], references: [users.id] }),
  inventory: many(bloodInventory),
}));
