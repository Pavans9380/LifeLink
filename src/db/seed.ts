import crypto from 'node:crypto';
import { count } from 'drizzle-orm';
import { db } from './index.ts';
import {
  appointments,
  auditLogs,
  bloodBanks,
  bloodInventory,
  certificates,
  donationCamps,
  donationHistory,
  donorResponses,
  donors,
  emergencyRequests,
  hospitals,
  inventoryTransfers,
  notifications,
  qrIdentities,
  rareDonorProfiles,
  users,
} from './schema.ts';

let seedPromise: Promise<void> | null = null;

function daysOffsetIso(daysOffset: number): string {
  const d = new Date();
  d.setDate(d.getDate() + daysOffset);
  return d.toISOString().slice(0, 10);
}

function futureTimestampIso(hoursOffset: number): string {
  const d = new Date();
  d.setHours(d.getHours() + hoursOffset);
  return d.toISOString();
}

export async function ensureDatabaseSeeded(): Promise<void> {
  if (!seedPromise) {
    seedPromise = runSeed().catch((err) => {
      seedPromise = null;
      console.error('Seed check error:', err);
    });
  }
  return seedPromise;
}

async function runSeed(): Promise<void> {
  const existingBanks = await db.select({ value: count() }).from(bloodBanks);
  if ((existingBanks[0]?.value ?? 0) > 0) {
    return;
  }

  console.log('Seeding LifeLink initial demonstration dataset...');

  // Seed non-login demonstration stakeholder profiles (no hardcoded passwords—users register, use Google Sign-In, or claim Admin)
  const [
    bankUser1,
    bankUser2,
    bankUser3,
    hospUser1,
    hospUser2,
    donorUser1,
    donorUser2,
    donorUser3,
    donorUser4,
    donorUser5,
    donorUser6,
    patientUser1,
  ] = await db
    .insert(users)
    .values([
      {
        uid: 'demo-bank-bengaluru-central',
        email: 'ops@rashtrotthana-demo.lifelink.org',
        phone: '+91-80-22224400',
        fullName: 'Rashtrotthana Blood Centre',
        role: 'blood_bank',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-bank-indiranagar',
        email: 'desk@lionseyesblood-demo.lifelink.org',
        phone: '+91-80-25281122',
        fullName: 'Lions Bengaluru East Blood Bank',
        role: 'blood_bank',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-bank-mysuru',
        email: 'bloodbank@jsshospital-demo.lifelink.org',
        phone: '+91-821-2548333',
        fullName: 'Mysuru Regional Blood Bank',
        role: 'blood_bank',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-hosp-stjohns',
        email: 'emergency@stjohns-demo.lifelink.org',
        phone: '+91-80-22065000',
        fullName: 'St. Johns Medical College Hospital',
        role: 'hospital',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-hosp-manipal',
        email: 'blooddesk@manipal-demo.lifelink.org',
        phone: '+91-80-25024444',
        fullName: 'Manipal Trauma & Care Centre',
        role: 'hospital',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-ananya',
        email: 'ananya.rao.demo@lifelink.org',
        phone: '+91-98450-11201',
        fullName: 'Ananya Rao',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-karthik',
        email: 'karthik.gowda.demo@lifelink.org',
        phone: '+91-98450-11202',
        fullName: 'Karthik Gowda',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-meera',
        email: 'meera.iyer.demo@lifelink.org',
        phone: '+91-98450-11203',
        fullName: 'Meera Iyer',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-rohan',
        email: 'rohan.deshmukh.demo@lifelink.org',
        phone: '+91-98450-11204',
        fullName: 'Rohan Deshmukh',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-farah',
        email: 'farah.khan.demo@lifelink.org',
        phone: '+91-98450-11205',
        fullName: 'Farah Khan',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-donor-vikram',
        email: 'vikram.nair.demo@lifelink.org',
        phone: '+91-98450-11206',
        fullName: 'Vikram Nair',
        role: 'donor',
        emailVerified: true,
        phoneVerified: true,
      },
      {
        uid: 'demo-patient-suresh',
        email: 'suresh.patil.demo@lifelink.org',
        phone: '+91-99001-33445',
        fullName: 'Suresh Patil',
        role: 'patient',
        emailVerified: true,
        phoneVerified: true,
      },
    ])
    .returning();

  const [bank1, bank2, bank3] = await db
    .insert(bloodBanks)
    .values([
      {
        userId: bankUser1.id,
        name: 'Rashtrotthana Blood Centre (Demo)',
        licenseNumber: 'KA-BLR-BB-0142',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Gavipuram Guttahalli, Kempegowda Nagar, Bengaluru 560019',
        latitude: 12.9482,
        longitude: 77.5675,
        phone: '+91-80-22224400',
        email: 'ops@rashtrotthana-demo.lifelink.org',
        operatingHours: '24/7 Emergency Component Dispatch',
        isVerified: true,
      },
      {
        userId: bankUser2.id,
        name: 'Lions Bengaluru East Blood Bank (Demo)',
        licenseNumber: 'KA-BLR-BB-0289',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '100 Feet Road, Indiranagar, Bengaluru 560038',
        latitude: 12.9718,
        longitude: 77.6412,
        phone: '+91-80-25281122',
        email: 'desk@lionseyesblood-demo.lifelink.org',
        operatingHours: '24/7 Clinical Supply',
        isVerified: true,
      },
      {
        userId: bankUser3.id,
        name: 'Mysuru Regional Blood Bank (Demo)',
        licenseNumber: 'KA-MYS-BB-0076',
        city: 'Mysuru',
        state: 'Karnataka',
        address: 'MG Road, Agrahara, Mysuru 570004',
        latitude: 12.2958,
        longitude: 76.6394,
        phone: '+91-821-2548333',
        email: 'bloodbank@jsshospital-demo.lifelink.org',
        operatingHours: '07:00 AM - 11:00 PM',
        isVerified: true,
      },
    ])
    .returning();

  const [hosp1, hosp2] = await db
    .insert(hospitals)
    .values([
      {
        userId: hospUser1.id,
        name: 'St. Johns Medical College Hospital (Demo)',
        registrationNumber: 'KA-HOSP-1044',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Sarjapur Road, Koramangala, Bengaluru 560034',
        latitude: 12.9293,
        longitude: 77.6205,
        phone: '+91-80-22065000',
        email: 'emergency@stjohns-demo.lifelink.org',
        emergencyDeskPhone: '+91-80-22065111',
        authorizedStaff: [
          { name: 'Dr. Kavitha Hegde', role: 'Transfusion Officer', email: 'kavitha@stjohns-demo.lifelink.org', active: true },
          { name: 'Nurse Rajesh M.', role: 'Emergency Coordinator', email: 'rajesh@stjohns-demo.lifelink.org', active: true },
        ],
        isVerified: true,
      },
      {
        userId: hospUser2.id,
        name: 'Manipal Trauma & Care Centre (Demo)',
        registrationNumber: 'KA-HOSP-1189',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: '98 HAL Old Airport Road, Bengaluru 560017',
        latitude: 12.9585,
        longitude: 77.6489,
        phone: '+91-80-25024444',
        email: 'blooddesk@manipal-demo.lifelink.org',
        emergencyDeskPhone: '+91-80-25024999',
        authorizedStaff: [
          { name: 'Dr. Arvind Menon', role: 'Hematology Lead', email: 'arvind@manipal-demo.lifelink.org', active: true },
        ],
        isVerified: true,
      },
    ])
    .returning();

  const insertedDonors = await db
    .insert(donors)
    .values([
      {
        userId: donorUser1.id,
        bloodGroup: 'O-',
        dateOfBirth: '1994-05-14',
        gender: 'Female',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Jayanagar 4th Block, Bengaluru',
        latitude: 12.9279,
        longitude: 77.5838,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-135),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'cleared_by_staff',
        medicalClearedBy: 'Dr. Kavitha Hegde (Clinical Review)',
        profilePhotoUrl: '/src/assets/images/donor_avatar_portrait_1796702637937.jpg',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 6,
        points: 600,
        badgeTier: 'Lifesaver Gold',
      },
      {
        userId: donorUser2.id,
        bloodGroup: 'A+',
        dateOfBirth: '1991-11-02',
        gender: 'Male',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Koramangala 6th Block, Bengaluru',
        latitude: 12.9385,
        longitude: 77.6242,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-112),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'cleared_by_staff',
        medicalClearedBy: 'Rashtrotthana Screening Desk',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 4,
        points: 400,
        badgeTier: 'Guardian Silver',
      },
      {
        userId: donorUser3.id,
        bloodGroup: 'AB-',
        dateOfBirth: '1996-03-21',
        gender: 'Female',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Indiranagar Stage 2, Bengaluru',
        latitude: 12.9784,
        longitude: 77.6408,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-160),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'cleared_by_staff',
        medicalClearedBy: 'Lions East Clinical Staff',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 5,
        points: 550,
        badgeTier: 'Rare Network Champion',
      },
      {
        userId: donorUser4.id,
        bloodGroup: 'B+',
        dateOfBirth: '1989-08-19',
        gender: 'Male',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Malleshwaram 8th Cross, Bengaluru',
        latitude: 13.0031,
        longitude: 77.5643,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-98),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'cleared_by_staff',
        medicalClearedBy: 'Rashtrotthana Screening Desk',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 3,
        points: 300,
        badgeTier: 'Regular Donor',
      },
      {
        userId: donorUser5.id,
        bloodGroup: 'B-',
        dateOfBirth: '1993-01-30',
        gender: 'Female',
        city: 'Bengaluru',
        state: 'Karnataka',
        address: 'Whitefield Main Road, Bengaluru',
        latitude: 12.9698,
        longitude: 77.7499,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-142),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'pending_clinical_review',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 2,
        points: 200,
        badgeTier: 'Active Responder',
      },
      {
        userId: donorUser6.id,
        bloodGroup: 'O+',
        dateOfBirth: '1990-07-08',
        gender: 'Male',
        city: 'Mysuru',
        state: 'Karnataka',
        address: 'Vijayanagar 2nd Stage, Mysuru',
        latitude: 12.3301,
        longitude: 76.6152,
        locationConsent: true,
        lastDonationDate: daysOffsetIso(-120),
        isAvailable: true,
        isVerified: true,
        medicalEligibilityStatus: 'cleared_by_staff',
        medicalClearedBy: 'Mysuru Regional Blood Bank',
        privacyShowOnMap: true,
        privacyAllowDirectContact: false,
        totalDonations: 7,
        points: 700,
        badgeTier: 'Lifesaver Gold',
      },
    ])
    .returning();

  // Rare donor profiles
  await db.insert(rareDonorProfiles).values([
    {
      donorId: insertedDonors[0].id,
      rarePhenotype: 'O- Negative (Universal RBC)',
      registryNotes: 'CMV-negative verified; available for neonatal & trauma emergencies.',
      emergencyOptIn: true,
      verifiedByAdmin: true,
    },
    {
      donorId: insertedDonors[2].id,
      rarePhenotype: 'AB- Negative (Rare Universal Plasma)',
      registryNotes: 'Pre-screened plasma & rare unit donor.',
      emergencyOptIn: true,
      verifiedByAdmin: true,
    },
    {
      donorId: insertedDonors[4].id,
      rarePhenotype: 'B- Negative',
      registryNotes: 'Registered in Karnataka rare blood alert ring.',
      emergencyOptIn: true,
      verifiedByAdmin: true,
    },
  ]);

  // QR Identities for verified donors
  for (const donor of insertedDonors) {
    await db.insert(qrIdentities).values({
      donorId: donor.id,
      verificationToken: `LLQR-${donor.id}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
      isActive: true,
    });
  }

  // Component-level blood inventory
  await db.insert(bloodInventory).values([
    {
      bloodBankId: bank1.id,
      batchCode: 'RB-2026-O101',
      bloodGroup: 'O+',
      componentType: 'Red Blood Cells',
      unitsAvailable: 24,
      collectionDate: daysOffsetIso(-8),
      expiryDate: daysOffsetIso(34),
      status: 'available',
      updatedByUserId: bankUser1.id,
      notes: 'Tested & released cold-chain unit',
    },
    {
      bloodBankId: bank1.id,
      batchCode: 'RB-2026-O102',
      bloodGroup: 'O-',
      componentType: 'Red Blood Cells',
      unitsAvailable: 4,
      collectionDate: daysOffsetIso(-12),
      expiryDate: daysOffsetIso(30),
      status: 'low',
      updatedByUserId: bankUser1.id,
      notes: 'Low stock alert — reserve for critical trauma',
    },
    {
      bloodBankId: bank1.id,
      batchCode: 'PL-2026-AB204',
      bloodGroup: 'AB+',
      componentType: 'Plasma',
      unitsAvailable: 18,
      collectionDate: daysOffsetIso(-20),
      expiryDate: daysOffsetIso(180),
      status: 'available',
      updatedByUserId: bankUser1.id,
      notes: 'Fresh Frozen Plasma -30C storage',
    },
    {
      bloodBankId: bank1.id,
      batchCode: 'PLT-2026-A301',
      bloodGroup: 'A+',
      componentType: 'Platelets',
      unitsAvailable: 6,
      collectionDate: daysOffsetIso(-3),
      expiryDate: daysOffsetIso(2),
      status: 'expiring_soon',
      updatedByUserId: bankUser1.id,
      notes: 'Agitator storage — expires in 48h',
    },
    {
      bloodBankId: bank2.id,
      batchCode: 'WB-2026-B401',
      bloodGroup: 'B+',
      componentType: 'Whole Blood',
      unitsAvailable: 15,
      collectionDate: daysOffsetIso(-5),
      expiryDate: daysOffsetIso(30),
      status: 'available',
      updatedByUserId: bankUser2.id,
      notes: 'Standard whole blood inventory',
    },
    {
      bloodBankId: bank2.id,
      batchCode: 'RB-2026-A405',
      bloodGroup: 'A-',
      componentType: 'Red Blood Cells',
      unitsAvailable: 3,
      collectionDate: daysOffsetIso(-10),
      expiryDate: daysOffsetIso(25),
      status: 'low',
      updatedByUserId: bankUser2.id,
      notes: 'Low threshold reached',
    },
    {
      bloodBankId: bank2.id,
      batchCode: 'CR-2026-AB409',
      bloodGroup: 'AB-',
      componentType: 'Cryoprecipitate',
      unitsAvailable: 9,
      collectionDate: daysOffsetIso(-14),
      expiryDate: daysOffsetIso(240),
      status: 'available',
      updatedByUserId: bankUser2.id,
      notes: 'Coagulation support batch',
    },
    {
      bloodBankId: bank3.id,
      batchCode: 'RB-2026-O501',
      bloodGroup: 'O+',
      componentType: 'Red Blood Cells',
      unitsAvailable: 19,
      collectionDate: daysOffsetIso(-6),
      expiryDate: daysOffsetIso(36),
      status: 'available',
      updatedByUserId: bankUser3.id,
      notes: 'Mysuru regional reserve',
    },
    {
      bloodBankId: bank3.id,
      batchCode: 'PL-2026-B504',
      bloodGroup: 'B-',
      componentType: 'Plasma',
      unitsAvailable: 7,
      collectionDate: daysOffsetIso(-18),
      expiryDate: daysOffsetIso(200),
      status: 'available',
      updatedByUserId: bankUser3.id,
      notes: 'Verified plasma stock',
    },
  ]);

  await db.insert(inventoryTransfers).values([
    {
      fromBloodBankId: bank1.id,
      toFacilityName: 'St. Johns Medical College Hospital',
      bloodGroup: 'O+',
      componentType: 'Red Blood Cells',
      units: 4,
      status: 'completed',
      authorizedByUserId: bankUser1.id,
    },
    {
      fromBloodBankId: bank2.id,
      toFacilityName: 'Manipal Trauma & Care Centre',
      bloodGroup: 'A+',
      componentType: 'Platelets',
      units: 2,
      status: 'in_transit',
      authorizedByUserId: bankUser2.id,
    },
  ]);

  // Donation Camps
  const [camp1, camp2] = await db
    .insert(donationCamps)
    .values([
      {
        organizerBloodBankId: bank1.id,
        organizerUserId: bankUser1.id,
        title: 'Koramangala Civic Community Blood Drive (Demo)',
        description:
          'Organized voluntary blood donation camp with clinical medical screening, hydration lounge, and instant digital donor certificates.',
        city: 'Bengaluru',
        state: 'Karnataka',
        venueAddress: 'Koramangala Indoor Stadium Annex, 80 Feet Road, Bengaluru',
        latitude: 12.9345,
        longitude: 77.6264,
        startTime: futureTimestampIso(48),
        endTime: futureTimestampIso(56),
        totalSlots: 80,
        bookedSlots: 34,
        status: 'upcoming',
      },
      {
        organizerBloodBankId: bank2.id,
        organizerUserId: bankUser2.id,
        title: 'Indiranagar Tech Park Lifesavers Camp (Demo)',
        description:
          'Voluntary donor camp for whole blood & apheresis registration led by certified blood bank medical officers.',
        city: 'Bengaluru',
        state: 'Karnataka',
        venueAddress: 'RMZ Infinity Atrium, Old Madras Road, Bengaluru',
        latitude: 12.9927,
        longitude: 77.6611,
        startTime: futureTimestampIso(120),
        endTime: futureTimestampIso(128),
        totalSlots: 100,
        bookedSlots: 52,
        status: 'upcoming',
      },
    ])
    .returning();

  // Emergency SOS requests
  const [sos1, sos2, sos3] = await db
    .insert(emergencyRequests)
    .values([
      {
        requestCode: 'SOS-2026-1042',
        requesterUserId: patientUser1.id,
        patientName: 'Raghavendra K.',
        hospitalName: 'St. Johns Medical College Hospital (Demo)',
        hospitalId: hosp1.id,
        requiredBloodGroup: 'O-',
        componentRequired: 'Red Blood Cells',
        unitsRequired: 2,
        unitsFulfilled: 0,
        hospitalCity: 'Bengaluru',
        hospitalState: 'Karnataka',
        hospitalAddress: 'Sarjapur Road, Koramangala, Bengaluru',
        latitude: 12.9293,
        longitude: 77.6205,
        requiredBy: futureTimestampIso(4),
        emergencyLevel: 'Critical',
        contactName: 'Suresh Patil',
        contactPhone: '+91-99001-33445',
        status: 'Donor Responded',
        escalatedToBloodBankId: bank1.id,
      },
      {
        requestCode: 'SOS-2026-1043',
        requesterUserId: hospUser2.id,
        patientName: 'Lakshmi Devi',
        hospitalName: 'Manipal Trauma & Care Centre (Demo)',
        hospitalId: hosp2.id,
        requiredBloodGroup: 'A+',
        componentRequired: 'Platelets',
        unitsRequired: 4,
        unitsFulfilled: 2,
        hospitalCity: 'Bengaluru',
        hospitalState: 'Karnataka',
        hospitalAddress: '98 HAL Old Airport Road, Bengaluru',
        latitude: 12.9585,
        longitude: 77.6489,
        requiredBy: futureTimestampIso(8),
        emergencyLevel: 'High',
        contactName: 'Dr. Arvind Menon',
        contactPhone: '+91-80-25024999',
        status: 'Blood Bank Contacted',
        escalatedToBloodBankId: bank2.id,
      },
      {
        requestCode: 'SOS-2026-1038',
        requesterUserId: hospUser1.id,
        patientName: 'Mohammed Irfan',
        hospitalName: 'St. Johns Medical College Hospital (Demo)',
        hospitalId: hosp1.id,
        requiredBloodGroup: 'B+',
        componentRequired: 'Whole Blood',
        unitsRequired: 2,
        unitsFulfilled: 2,
        hospitalCity: 'Bengaluru',
        hospitalState: 'Karnataka',
        hospitalAddress: 'Sarjapur Road, Koramangala, Bengaluru',
        latitude: 12.9293,
        longitude: 77.6205,
        requiredBy: daysOffsetIso(-2),
        emergencyLevel: 'Normal',
        contactName: 'Nurse Rajesh M.',
        contactPhone: '+91-80-22065111',
        status: 'Fulfilled',
      },
    ])
    .returning();

  await db.insert(donorResponses).values([
    {
      requestId: sos1.id,
      donorId: insertedDonors[0].id,
      responseStatus: 'accepted',
      etaMinutes: 25,
      notes: 'Verified O- donor en route to hospital blood desk.',
    },
    {
      requestId: sos2.id,
      donorId: insertedDonors[1].id,
      responseStatus: 'accepted',
      etaMinutes: 35,
      notes: 'Confirmed availability for platelet screening.',
    },
  ]);

  const [dh1, dh2] = await db
    .insert(donationHistory)
    .values([
      {
        donorId: insertedDonors[0].id,
        bloodBankId: bank1.id,
        campId: camp1.id,
        componentType: 'Red Blood Cells',
        unitsDonated: 1,
        donationDate: daysOffsetIso(-135),
        verifiedByStaff: 'Dr. Kavitha Hegde',
        remarks: 'Routine voluntary donation; vitals nominal.',
      },
      {
        donorId: insertedDonors[2].id,
        bloodBankId: bank2.id,
        componentType: 'Plasma',
        unitsDonated: 1,
        donationDate: daysOffsetIso(-160),
        verifiedByStaff: 'Lions East Medical Officer',
        remarks: 'Rare AB- plasma unit collected.',
      },
    ])
    .returning();

  await db.insert(certificates).values([
    {
      certificateCode: 'CERT-LL-2026-0891',
      donorId: insertedDonors[0].id,
      donationHistoryId: dh1.id,
      milestoneTitle: 'Lifesaver Gold — 5+ Voluntary Donations',
      unitsTotal: 6,
      issuedBy: 'Rashtrotthana Blood Centre & LifeLink',
    },
    {
      certificateCode: 'CERT-LL-2026-0912',
      donorId: insertedDonors[2].id,
      donationHistoryId: dh2.id,
      milestoneTitle: 'Rare Blood Network Guardian',
      unitsTotal: 5,
      issuedBy: 'Lions Bengaluru East Blood Bank',
    },
  ]);

  await db.insert(appointments).values([
    {
      userId: donorUser1.id,
      donorId: insertedDonors[0].id,
      campId: camp1.id,
      appointmentType: 'donation_slot',
      scheduledAt: futureTimestampIso(49),
      status: 'booked',
      notes: 'Morning slot 10:00 AM',
    },
    {
      userId: donorUser2.id,
      donorId: insertedDonors[1].id,
      campId: camp2.id,
      appointmentType: 'volunteer',
      scheduledAt: futureTimestampIso(121),
      status: 'booked',
      notes: 'Donor registration desk volunteer',
    },
  ]);

  await db.insert(notifications).values([
    {
      userId: donorUser1.id,
      title: 'Critical O- SOS Match Nearby',
      message: 'SOS-2026-1042 requires 2 units of O- Red Blood Cells at St. Johns Medical College Hospital (within 6 km).',
      type: 'sos_alert',
      channel: 'in_app',
      deliveryStatus: 'delivered_in_app',
      relatedEntityId: sos1.requestCode,
      isRead: false,
    },
    {
      userId: bankUser1.id,
      title: 'Platelet Batch Expiring Within 48h',
      message: 'Batch PLT-2026-A301 (A+ Platelets, 6 units) approaches expiry soon. Review priority allocation.',
      type: 'low_stock',
      channel: 'in_app',
      deliveryStatus: 'delivered_in_app',
      relatedEntityId: 'PLT-2026-A301',
      isRead: false,
    },
    {
      userId: patientUser1.id,
      title: 'Verified Donor Responded to SOS-2026-1042',
      message: 'An eligible O- verified donor accepted your request (ETA 25 mins) and blood bank escalation is active.',
      type: 'donor_response',
      channel: 'in_app',
      deliveryStatus: 'delivered_in_app',
      relatedEntityId: sos1.requestCode,
      isRead: false,
    },
  ]);

  await db.insert(auditLogs).values([
    {
      actorUserId: bankUser1.id,
      actorEmail: bankUser1.email,
      action: 'INVENTORY_BATCH_LOGGED',
      entityType: 'blood_inventory',
      entityId: 'RB-2026-O102',
      details: { bloodGroup: 'O-', component: 'Red Blood Cells', units: 4 },
    },
    {
      actorUserId: patientUser1.id,
      actorEmail: patientUser1.email,
      action: 'SOS_REQUEST_CREATED',
      entityType: 'emergency_requests',
      entityId: sos1.requestCode,
      details: { emergencyLevel: 'Critical', requiredBloodGroup: 'O-' },
    },
  ]);

  console.log('LifeLink demonstration dataset seeded.');
}
