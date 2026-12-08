import path from 'node:path';
import Database from 'better-sqlite3';
import { hashPassword } from '../lib/security.ts';

const DB_PATH = path.resolve(process.cwd(), 'lifelink.db');
export const db = new Database(DB_PATH);

db.pragma('journal_mode = WAL');
db.pragma('foreign_keys = ON');

let schemaReady = false;

function createTables() {
  db.exec(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      email TEXT NOT NULL UNIQUE,
      password_hash TEXT NOT NULL,
      full_name TEXT NOT NULL,
      role TEXT NOT NULL CHECK(role IN ('donor', 'patient', 'hospital', 'admin')),
      phone TEXT NOT NULL,
      city TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS donors (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      blood_group TEXT NOT NULL,
      city TEXT NOT NULL,
      area TEXT NOT NULL,
      street_address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      is_available INTEGER NOT NULL DEFAULT 1,
      is_verified INTEGER NOT NULL DEFAULT 1,
      allow_direct_contact INTEGER NOT NULL DEFAULT 0,
      last_donation_date TEXT,
      age INTEGER NOT NULL DEFAULT 27,
      weight_kg INTEGER NOT NULL DEFAULT 65,
      total_donations INTEGER NOT NULL DEFAULT 0,
      rare_phenotype TEXT
    );

    CREATE TABLE IF NOT EXISTS hospitals (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL UNIQUE REFERENCES users(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      city TEXT NOT NULL,
      address TEXT NOT NULL,
      latitude REAL NOT NULL,
      longitude REAL NOT NULL,
      phone TEXT NOT NULL,
      is_verified INTEGER NOT NULL DEFAULT 1
    );

    CREATE TABLE IF NOT EXISTS blood_inventory (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      hospital_id INTEGER NOT NULL REFERENCES hospitals(id) ON DELETE CASCADE,
      blood_group TEXT NOT NULL,
      component TEXT NOT NULL,
      units INTEGER NOT NULL DEFAULT 0,
      expiry_date TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sos_requests (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      request_code TEXT NOT NULL UNIQUE,
      requester_user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      patient_name TEXT NOT NULL,
      blood_group TEXT NOT NULL,
      units_required INTEGER NOT NULL,
      hospital_name TEXT NOT NULL,
      city TEXT NOT NULL,
      urgency TEXT NOT NULL CHECK(urgency IN ('Critical', 'High', 'Normal')),
      status TEXT NOT NULL CHECK(status IN ('Open', 'Donor Responding', 'Fulfilled')),
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS sos_responses (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      sos_id INTEGER NOT NULL REFERENCES sos_requests(id) ON DELETE CASCADE,
      donor_id INTEGER NOT NULL REFERENCES donors(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK(status IN ('accepted', 'declined')),
      contact_shared INTEGER NOT NULL DEFAULT 0,
      responded_at TEXT NOT NULL,
      UNIQUE(sos_id, donor_id)
    );

    CREATE TABLE IF NOT EXISTS donation_camps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      title TEXT NOT NULL,
      organizer TEXT NOT NULL,
      hospital_id INTEGER REFERENCES hospitals(id) ON DELETE SET NULL,
      city TEXT NOT NULL,
      venue TEXT NOT NULL,
      camp_date TEXT NOT NULL,
      start_time TEXT NOT NULL,
      end_time TEXT NOT NULL,
      total_slots INTEGER NOT NULL,
      booked_slots INTEGER NOT NULL DEFAULT 0,
      image_url TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS camp_rsvps (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      camp_id INTEGER NOT NULL REFERENCES donation_camps(id) ON DELETE CASCADE,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      created_at TEXT NOT NULL,
      UNIQUE(camp_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS notifications (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      title TEXT NOT NULL,
      message TEXT NOT NULL,
      type TEXT NOT NULL CHECK(type IN ('sos', 'inventory', 'camp', 'verification')),
      is_read INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );
  `);
}

function daysFromNowIso(daysOffset: number): string {
  const dt = new Date(Date.now() + daysOffset * 24 * 60 * 60 * 1000);
  return dt.toISOString().slice(0, 10);
}

function isoHoursAgo(hours: number): string {
  return new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();
}

export function seedDemoData() {
  const demoPassHash = hashPassword('LifeLinkDemo#2026');
  const nowIso = new Date().toISOString();

  const insertUser = db.prepare(`
    INSERT INTO users (email, password_hash, full_name, role, phone, city, is_verified, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Primary 4 demo role accounts (IDs 1..4)
  const donorUserId = Number(
    insertUser.run('donor@lifelink.local', demoPassHash, 'Ananya Rao', 'donor', '+91 98450 11223', 'Bengaluru', 1, nowIso).lastInsertRowid,
  );
  const patientUserId = Number(
    insertUser.run('patient@lifelink.local', demoPassHash, 'Rohan Kulkarni', 'patient', '+91 98450 22334', 'Bengaluru', 1, nowIso).lastInsertRowid,
  );
  const hospitalUserId = Number(
    insertUser.run('hospital@lifelink.local', demoPassHash, "Dr. Meenakshi Nair — St. Martha's Blood Bank", 'hospital', '+91 80 2227 5081', 'Bengaluru', 1, nowIso).lastInsertRowid,
  );
  const adminUserId = Number(
    insertUser.run('admin@lifelink.local', demoPassHash, 'Vikramaditya Hegde (State Coordinator)', 'admin', '+91 80 2299 4400', 'Bengaluru', 1, nowIso).lastInsertRowid,
  );

  // Additional hospitals
  const hosp2UserId = Number(
    insertUser.run('victoria.bank@lifelink.local', demoPassHash, 'Victoria Central Hematology Bank', 'hospital', '+91 80 2670 1150', 'Bengaluru', 1, nowIso).lastInsertRowid,
  );
  const hosp3UserId = Number(
    insertUser.run('mysuru.kmc@lifelink.local', demoPassHash, 'JSS Regional Blood Center', 'hospital', '+91 821 254 8300', 'Mysuru', 1, nowIso).lastInsertRowid,
  );
  const hosp4UserId = Number(
    insertUser.run('mangaluru.kmc@lifelink.local', demoPassHash, 'KMC Coastal Blood Bank', 'hospital', '+91 824 244 4590', 'Mangaluru', 0, nowIso).lastInsertRowid,
  );

  // Additional volunteer donors across Karnataka
  const extraDonors = [
    { email: 'karthik.s@lifelink.local', name: 'Karthik Shetty', phone: '+91 97401 33411', city: 'Bengaluru', area: 'Koramangala 4th Block', street: '18th Main, Koramangala', lat: 12.9352, lng: 77.6245, bg: 'O-', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-125), age: 29, wt: 71, total: 9, rare: 'Universal Red Cell (O-)' },
    { email: 'priya.m@lifelink.local', name: 'Priya Menon', phone: '+91 99002 55678', city: 'Bengaluru', area: 'Jayanagar 3rd Block', street: '11th Cross, Jayanagar', lat: 12.9299, lng: 77.5838, bg: 'A+', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-108), age: 26, wt: 58, total: 5, rare: null },
    { email: 'arjun.d@lifelink.local', name: 'Arjun Deshmukh', phone: '+91 96112 77890', city: 'Bengaluru', area: 'Whitefield', street: 'ITPL Main Rd, Whitefield', lat: 12.9698, lng: 77.75, bg: 'B+', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-140), age: 33, wt: 76, total: 11, rare: null },
    { email: 'farhan.k@lifelink.local', name: 'Farhan Khan', phone: '+91 98860 99123', city: 'Bengaluru', area: 'Malleshwaram', street: '8th Cross, Malleshwaram', lat: 13.0031, lng: 77.5643, bg: 'AB-', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-160), age: 31, wt: 68, total: 7, rare: 'Rare AB- Plasma/RBC' },
    { email: 'divya.b@lifelink.local', name: 'Divya Bhat', phone: '+91 94480 44219', city: 'Bengaluru', area: 'Hebbal', street: 'Bellary Rd, Hebbal', lat: 13.0358, lng: 77.597, bg: 'O+', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-45), age: 24, wt: 56, total: 3, rare: 'Bombay (Oh)' },
    { email: 'siddharth.n@lifelink.local', name: 'Siddharth Nayak', phone: '+91 94801 88321', city: 'Mysuru', area: 'Vijayanagar 2nd Stage', street: 'Kalidasa Rd, Vijayanagar', lat: 12.3266, lng: 76.6191, bg: 'O-', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-190), age: 35, wt: 74, total: 14, rare: 'Rh-null' },
    { email: 'lakshmi.p@lifelink.local', name: 'Lakshmi Prabhu', phone: '+91 98445 66712', city: 'Mangaluru', area: 'Hampankatta', street: 'Lighthouse Hill Rd', lat: 12.8698, lng: 74.843, bg: 'B-', avail: 1, ver: 0, direct: 0, last: daysFromNowIso(-115), age: 28, wt: 59, total: 4, rare: null },
    { email: 'naveen.g@lifelink.local', name: 'Naveen Gowda', phone: '+91 99801 23451', city: 'Mysuru', area: 'Saraswathipuram', street: '5th Main, Saraswathipuram', lat: 12.2995, lng: 76.6311, bg: 'A-', avail: 1, ver: 1, direct: 0, last: daysFromNowIso(-150), age: 30, wt: 69, total: 6, rare: null },
  ];

  const insertDonor = db.prepare(`
    INSERT INTO donors (
      user_id, blood_group, city, area, street_address, latitude, longitude,
      is_available, is_verified, allow_direct_contact, last_donation_date,
      age, weight_kg, total_donations, rare_phenotype
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  // Primary demo donor (Ananya Rao)
  const primaryDonorId = Number(
    insertDonor.run(
      donorUserId,
      'O-',
      'Bengaluru',
      'Indiranagar 100ft Road',
      '12th Main, HAL 2nd Stage, Indiranagar',
      12.9716,
      77.6412,
      1,
      1,
      0,
      daysFromNowIso(-112),
      27,
      61,
      8,
      'Universal Red Cell (O-)',
    ).lastInsertRowid,
  );

  const donorIdsByEmail: Record<string, number> = {
    'donor@lifelink.local': primaryDonorId,
  };

  for (const d of extraDonors) {
    const uid = Number(insertUser.run(d.email, demoPassHash, d.name, 'donor', d.phone, d.city, d.ver, nowIso).lastInsertRowid);
    const did = Number(
      insertDonor.run(
        uid,
        d.bg,
        d.city,
        d.area,
        d.street,
        d.lat,
        d.lng,
        d.avail,
        d.ver,
        d.direct,
        d.last,
        d.age,
        d.wt,
        d.total,
        d.rare,
      ).lastInsertRowid,
    );
    donorIdsByEmail[d.email] = did;
  }

  // Hospitals
  const insertHospital = db.prepare(`
    INSERT INTO hospitals (user_id, name, city, address, latitude, longitude, phone, is_verified)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const h1 = Number(
    insertHospital.run(
      hospitalUserId,
      "St. Martha's Regional Blood Bank",
      'Bengaluru',
      'Nrupathunga Rd, Sampangi Rama Nagar, Bengaluru 560001',
      12.9718,
      77.5865,
      '+91 80 2227 5081',
      1,
    ).lastInsertRowid,
  );
  const h2 = Number(
    insertHospital.run(
      hosp2UserId,
      'Victoria Central Hematology Bank',
      'Bengaluru',
      'Fort Rd, Kalasipalya, Bengaluru 560002',
      12.9634,
      77.5742,
      '+91 80 2670 1150',
      1,
    ).lastInsertRowid,
  );
  const h3 = Number(
    insertHospital.run(
      hosp3UserId,
      'JSS Regional Blood Center',
      'Mysuru',
      'Mahatma Gandhi Rd, Agrahara, Mysuru 570004',
      12.2979,
      76.6548,
      '+91 821 254 8300',
      1,
    ).lastInsertRowid,
  );
  const h4 = Number(
    insertHospital.run(
      hosp4UserId,
      'KMC Coastal Blood Bank',
      'Mangaluru',
      'Jyothi Circle, Balmatta Rd, Mangaluru 575001',
      12.8726,
      74.8473,
      '+91 824 244 4590',
      0,
    ).lastInsertRowid,
  );

  // Blood Inventory
  const insertInv = db.prepare(`
    INSERT INTO blood_inventory (hospital_id, blood_group, component, units, expiry_date, updated_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  const inventorySeed: Array<[number, string, string, number, number]> = [
    [h1, 'O-', 'Packed RBC', 3, 5],
    [h1, 'O+', 'Whole Blood', 18, 24],
    [h1, 'A+', 'Packed RBC', 14, 19],
    [h1, 'A-', 'Packed RBC', 4, 14],
    [h1, 'B+', 'Whole Blood', 21, 28],
    [h1, 'B-', 'Platelets', 2, 3],
    [h1, 'AB+', 'Plasma', 11, 45],
    [h1, 'AB-', 'Packed RBC', 3, 12],
    [h2, 'O-', 'Packed RBC', 6, 21],
    [h2, 'O+', 'Packed RBC', 24, 30],
    [h2, 'A+', 'Platelets', 7, 4],
    [h2, 'B+', 'Whole Blood', 16, 22],
    [h2, 'AB-', 'Plasma', 5, 60],
    [h3, 'O+', 'Whole Blood', 15, 25],
    [h3, 'O-', 'Packed RBC', 4, 18],
    [h3, 'A+', 'Packed RBC', 12, 20],
    [h3, 'B+', 'Platelets', 3, 4],
    [h4, 'B-', 'Whole Blood', 6, 26],
    [h4, 'O+', 'Whole Blood', 10, 29],
  ];

  for (const [hid, bg, comp, units, expDays] of inventorySeed) {
    insertInv.run(hid, bg, comp, units, daysFromNowIso(expDays), nowIso);
  }

  // SOS Requests
  const insertSos = db.prepare(`
    INSERT INTO sos_requests (
      request_code, requester_user_id, patient_name, blood_group, units_required,
      hospital_name, city, urgency, status, notes, created_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const sos1 = Number(
    insertSos.run(
      'SOS-2601',
      patientUserId,
      'Master Aarav Kulkarni',
      'O-',
      2,
      "St. Martha's Regional Blood Bank",
      'Bengaluru',
      'Critical',
      'Open',
      'Emergency pediatric trauma surgery in OT-3. Cross-match sample ready at reception.',
      isoHoursAgo(1),
    ).lastInsertRowid,
  );

  const sos2 = Number(
    insertSos.run(
      'SOS-2602',
      patientUserId,
      'Smt. Kavitha Hegde',
      'A+',
      3,
      'Victoria Central Hematology Bank',
      'Bengaluru',
      'High',
      'Donor Responding',
      'Scheduled cardiac valve repair; single-donor platelets or A+ packed RBC needed.',
      isoHoursAgo(4),
    ).lastInsertRowid,
  );

  const sos3 = Number(
    insertSos.run(
      'SOS-2603',
      hospitalUserId,
      'Emergency Ward Bed-14',
      'B+',
      2,
      'JSS Regional Blood Center',
      'Mysuru',
      'Normal',
      'Fulfilled',
      'Post-operative hemoglobin support completed via voluntary donor pool.',
      isoHoursAgo(26),
    ).lastInsertRowid,
  );

  const insertResp = db.prepare(`
    INSERT INTO sos_responses (sos_id, donor_id, status, contact_shared, responded_at)
    VALUES (?, ?, ?, ?, ?)
  `);

  insertResp.run(sos2, donorIdsByEmail['priya.m@lifelink.local'], 'accepted', 1, isoHoursAgo(3));
  insertResp.run(sos3, donorIdsByEmail['arjun.d@lifelink.local'], 'accepted', 1, isoHoursAgo(22));

  // Donation Camps (reusing existing generated local photography)
  const insertCamp = db.prepare(`
    INSERT INTO donation_camps (
      title, organizer, hospital_id, city, venue, camp_date, start_time, end_time,
      total_slots, booked_slots, image_url
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const c1 = Number(
    insertCamp.run(
      'Indiranagar Community Voluntary Blood Drive',
      "St. Martha's Regional Blood Bank",
      h1,
      'Bengaluru',
      'Indiranagar Club Main Hall, 12th Main',
      daysFromNowIso(4),
      '09:00',
      '15:30',
      80,
      54,
      '/src/assets/images/camp_community_drive_1796702637185.jpg',
    ).lastInsertRowid,
  );

  insertCamp.run(
    'Tech Park Emergency Reserve Camp',
    'Victoria Central Hematology Bank',
    h2,
    'Bengaluru',
    'Bagmane Tech Park Atrium, CV Raman Nagar',
    daysFromNowIso(9),
    '10:00',
    '16:30',
    120,
    78,
    '/src/assets/images/hero_lifelink_care_1796702636784.jpg',
  );

  insertCamp.run(
    'Mysuru Heritage University Blood Camp',
    'JSS Regional Blood Center',
    h3,
    'Mysuru',
    'Crawford Hall Quadrangle, Mysuru',
    daysFromNowIso(14),
    '08:30',
    '14:00',
    100,
    42,
    '/src/assets/images/rare_blood_network_1796702637303.jpg',
  );

  db.prepare(`INSERT INTO camp_rsvps (camp_id, user_id, created_at) VALUES (?, ?, ?)`).run(c1, donorUserId, isoHoursAgo(10));

  // Notifications for demo accounts
  const insertNotif = db.prepare(`
    INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
    VALUES (?, ?, ?, ?, ?, ?)
  `);

  insertNotif.run(
    donorUserId,
    'Critical O- SOS Nearby (Bengaluru)',
    "SOS-2601 requires 2 units of O- at St. Martha's Regional Blood Bank. Your profile matches.",
    'sos',
    0,
    isoHoursAgo(1),
  );
  insertNotif.run(
    donorUserId,
    'Upcoming Camp RSVP Confirmed',
    'Your slot is confirmed for Indiranagar Community Voluntary Blood Drive.',
    'camp',
    1,
    isoHoursAgo(10),
  );
  insertNotif.run(
    patientUserId,
    'Donor Responding to SOS-2602',
    'A verified A+ donor accepted SOS-2602 and shared direct contact details.',
    'sos',
    0,
    isoHoursAgo(3),
  );
  insertNotif.run(
    hospitalUserId,
    'Low Stock Warning: O- & B- Units',
    'O- Packed RBC (3 units) and B- Platelets (2 units, expiring in 3 days) are below safety threshold.',
    'inventory',
    0,
    isoHoursAgo(2),
  );
  insertNotif.run(
    adminUserId,
    '1 Blood Bank Awaiting Verification',
    'KMC Coastal Blood Bank (Mangaluru) is pending verification review.',
    'verification',
    0,
    isoHoursAgo(5),
  );

  // Keep sos1 referenced to avoid unused variable warnings
  void sos1;
}

export function initializeDatabase() {
  if (!schemaReady) {
    createTables();
    schemaReady = true;
  }
  const row = db.prepare('SELECT COUNT(*) as count FROM users').get() as { count: number };
  if (row.count === 0) {
    db.transaction(() => {
      seedDemoData();
    })();
  }
}

export function resetDemoDatabase() {
  if (!schemaReady) {
    createTables();
    schemaReady = true;
  }
  db.transaction(() => {
    db.exec(`
      DELETE FROM notifications;
      DELETE FROM camp_rsvps;
      DELETE FROM donation_camps;
      DELETE FROM sos_responses;
      DELETE FROM sos_requests;
      DELETE FROM blood_inventory;
      DELETE FROM hospitals;
      DELETE FROM donors;
      DELETE FROM users;
      DELETE FROM sqlite_sequence;
    `);
    seedDemoData();
  })();
}
