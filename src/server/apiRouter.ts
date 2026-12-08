import express from 'express';
import {
  BLOOD_GROUPS,
  getCompatibleDonorGroups,
  haversineKm,
} from '../lib/compatibility.ts';
import {
  checkRateLimit,
  hashPassword,
  sanitizeText,
  signSessionToken,
  verifyPassword,
  verifySessionToken,
  type SessionJwtPayload,
} from '../lib/security.ts';
import type {
  AnalyticsSummary,
  BloodComponent,
  BloodGroup,
  DonationCamp,
  DonorRecord,
  HospitalRecord,
  InventoryItem,
  NotificationItem,
  PortalSummary,
  SosRequestRecord,
  SosResponseRecord,
  SosStatus,
  UrgencyLevel,
  UserProfile,
  UserRole,
} from '../types/index.ts';
import { db, initializeDatabase, resetDemoDatabase } from './sqliteDb.ts';

declare global {
  namespace Express {
    interface Request {
      authUser?: SessionJwtPayload;
    }
  }
}

const CITY_COORDS: Record<string, { lat: number; lng: number }> = {
  Bengaluru: { lat: 12.9716, lng: 77.5946 },
  Mysuru: { lat: 12.2958, lng: 76.6394 },
  Mangaluru: { lat: 12.9141, lng: 74.856 },
  Hubballi: { lat: 15.3647, lng: 75.124 },
  Belagavi: { lat: 15.8497, lng: 74.4977 },
};

const VALID_BLOOD_GROUPS = new Set<string>(BLOOD_GROUPS);
const VALID_COMPONENTS = new Set<string>(['Whole Blood', 'Packed RBC', 'Platelets', 'Plasma']);
const VALID_URGENCY = new Set<string>(['Critical', 'High', 'Normal']);
const VALID_SOS_STATUS = new Set<string>(['Open', 'Donor Responding', 'Fulfilled']);

function optionalAuth(req: express.Request, _res: express.Response, next: express.NextFunction) {
  const header = req.headers.authorization;
  if (header && header.startsWith('Bearer ')) {
    const token = header.slice(7).trim();
    if (token) {
      try {
        req.authUser = verifySessionToken(token);
      } catch {
        req.authUser = undefined;
      }
    }
  }
  next();
}

function requireAuth(req: express.Request, res: express.Response, next: express.NextFunction) {
  if (!req.authUser) {
    res.status(401).json({ error: 'Authentication required. Please sign in.' });
    return;
  }
  next();
}

function buildUserProfile(userId: number): UserProfile | null {
  const userRow = db
    .prepare('SELECT id, email, full_name, role, phone, city, is_verified, created_at FROM users WHERE id = ?')
    .get(userId) as any;

  if (!userRow) return null;

  let donor: DonorRecord | null = null;
  if (userRow.role === 'donor') {
    const d = db.prepare('SELECT * FROM donors WHERE user_id = ?').get(userId) as any;
    if (d) {
      donor = {
        id: d.id,
        userId: d.user_id,
        maskedHandle: `Donor #LL-${String(d.id).padStart(2, '0')}`,
        fullName: userRow.full_name,
        phone: userRow.phone,
        streetAddress: d.street_address,
        bloodGroup: d.blood_group as BloodGroup,
        city: d.city,
        area: d.area,
        latitude: d.latitude,
        longitude: d.longitude,
        isAvailable: Boolean(d.is_available),
        isVerified: Boolean(d.is_verified),
        allowDirectContact: Boolean(d.allow_direct_contact),
        lastDonationDate: d.last_donation_date,
        age: d.age,
        weightKg: d.weight_kg,
        totalDonations: d.total_donations,
        rarePhenotype: d.rare_phenotype,
        contactRevealed: true,
      };
    }
  }

  let hospital: HospitalRecord | null = null;
  if (userRow.role === 'hospital') {
    const h = db.prepare('SELECT * FROM hospitals WHERE user_id = ?').get(userId) as any;
    if (h) {
      hospital = {
        id: h.id,
        userId: h.user_id,
        name: h.name,
        city: h.city,
        address: h.address,
        latitude: h.latitude,
        longitude: h.longitude,
        phone: h.phone,
        isVerified: Boolean(h.is_verified),
      };
    }
  }

  return {
    id: userRow.id,
    email: userRow.email,
    fullName: userRow.full_name,
    role: userRow.role as UserRole,
    phone: userRow.phone,
    city: userRow.city,
    isVerified: Boolean(userRow.is_verified),
    createdAt: userRow.created_at,
    donor,
    hospital,
  };
}

function getAcceptedSosDonorIdsForViewer(viewer?: SessionJwtPayload): Set<number> {
  if (!viewer) return new Set<number>();
  if (viewer.role === 'admin' || viewer.role === 'hospital') {
    const rows = db
      .prepare("SELECT DISTINCT donor_id FROM sos_responses WHERE status = 'accepted' AND contact_shared = 1")
      .all() as Array<{ donor_id: number }>;
    return new Set(rows.map((r) => r.donor_id));
  }
  const rows = db
    .prepare(
      `SELECT DISTINCT sr.donor_id
       FROM sos_responses sr
       JOIN sos_requests req ON req.id = sr.sos_id
       WHERE sr.status = 'accepted' AND sr.contact_shared = 1 AND req.requester_user_id = ?`,
    )
    .all(viewer.userId) as Array<{ donor_id: number }>;
  return new Set(rows.map((r) => r.donor_id));
}

function formatDonorForViewer(
  row: any,
  viewer: SessionJwtPayload | undefined,
  acceptedSosDonorIds: Set<number>,
  refLat?: number,
  refLng?: number,
): DonorRecord {
  const isSelf = viewer?.userId === row.user_id;
  const isAdmin = viewer?.role === 'admin';
  const canReveal = Boolean(isSelf || isAdmin || row.allow_direct_contact === 1 || acceptedSosDonorIds.has(row.id));

  // Privacy: blur coordinates slightly for public map view until SOS accepted
  const latBlur = canReveal ? 0 : ((row.id % 5) - 2) * 0.0018;
  const lngBlur = canReveal ? 0 : (((row.id * 3) % 5) - 2) * 0.0018;

  const lat = Number((row.latitude + latBlur).toFixed(5));
  const lng = Number((row.longitude + lngBlur).toFixed(5));

  return {
    id: row.id,
    userId: row.user_id,
    maskedHandle: `Donor #LL-${String(row.id).padStart(2, '0')}`,
    fullName: canReveal ? row.full_name : null,
    phone: canReveal ? row.phone : null,
    streetAddress: canReveal ? row.street_address : null,
    bloodGroup: row.blood_group as BloodGroup,
    city: row.city,
    area: row.area,
    latitude: lat,
    longitude: lng,
    isAvailable: Boolean(row.is_available),
    isVerified: Boolean(row.is_verified),
    allowDirectContact: Boolean(row.allow_direct_contact),
    lastDonationDate: row.last_donation_date,
    age: row.age,
    weightKg: row.weight_kg,
    totalDonations: row.total_donations,
    rarePhenotype: row.rare_phenotype,
    contactRevealed: canReveal,
    distanceKm:
      typeof refLat === 'number' && typeof refLng === 'number'
        ? haversineKm(refLat, refLng, lat, lng)
        : undefined,
  };
}

function getSummaryData(): PortalSummary {
  const totalUnitsRow = db.prepare('SELECT COALESCE(SUM(units), 0) as total FROM blood_inventory').get() as {
    total: number;
  };
  const verifiedHospitalsRow = db
    .prepare('SELECT COUNT(*) as total FROM hospitals WHERE is_verified = 1')
    .get() as { total: number };
  const activeDonorsRow = db
    .prepare('SELECT COUNT(*) as total FROM donors WHERE is_available = 1')
    .get() as { total: number };
  const openSosRow = db
    .prepare("SELECT COUNT(*) as total FROM sos_requests WHERE status IN ('Open', 'Donor Responding')")
    .get() as { total: number };
  const fulfilledSosRow = db
    .prepare("SELECT COUNT(*) as total FROM sos_requests WHERE status = 'Fulfilled'")
    .get() as { total: number };
  const campsRow = db.prepare('SELECT COUNT(*) as total FROM donation_camps').get() as { total: number };
  const rareRow = db
    .prepare(
      "SELECT COUNT(*) as total FROM donors WHERE rare_phenotype IS NOT NULL OR blood_group IN ('O-', 'AB-')",
    )
    .get() as { total: number };

  const groupRows = db
    .prepare('SELECT blood_group, COALESCE(SUM(units), 0) as units FROM blood_inventory GROUP BY blood_group')
    .all() as Array<{ blood_group: BloodGroup; units: number }>;

  const groupMap = new Map(groupRows.map((g) => [g.blood_group, g.units]));
  const unitsByGroup = BLOOD_GROUPS.map((bg) => ({
    bloodGroup: bg,
    units: groupMap.get(bg) ?? 0,
  }));

  return {
    totalUnits: totalUnitsRow.total,
    verifiedHospitals: verifiedHospitalsRow.total,
    activeDonors: activeDonorsRow.total,
    openSosCount: openSosRow.total,
    fulfilledSosCount: fulfilledSosRow.total,
    upcomingCampsCount: campsRow.total,
    rareDonorCount: rareRow.total,
    unitsByGroup,
  };
}

export function createApiRouter(): express.Router {
  const router = express.Router();

  router.use((_req, _res, next) => {
    initializeDatabase();
    next();
  });
  router.use(optionalAuth);

  router.get('/health', (_req, res) => {
    res.json({ status: 'ok', service: 'lifelink', storage: 'sqlite' });
  });

  // Reset SQLite demo seed data anytime
  router.post('/reset-demo', (req, res) => {
    const callerEmail = req.authUser?.email;
    resetDemoDatabase();

    let refreshedUser: UserProfile | null = null;
    let refreshedToken: string | null = null;
    if (callerEmail) {
      const u = db.prepare('SELECT id, email, role FROM users WHERE email = ?').get(callerEmail) as any;
      if (u) {
        refreshedUser = buildUserProfile(u.id);
        refreshedToken = signSessionToken({ userId: u.id, email: u.email, role: u.role as UserRole });
      }
    }

    res.json({
      ok: true,
      message: 'Demo database restored to initial seed state.',
      summary: getSummaryData(),
      user: refreshedUser,
      token: refreshedToken,
    });
  });

  // Auth: 1-Click Demo Role Login
  router.post('/auth/demo-login', (req, res) => {
    const role = sanitizeText(req.body?.role, 20) as UserRole;
    const roleEmails: Record<UserRole, string> = {
      donor: 'donor@lifelink.local',
      patient: 'patient@lifelink.local',
      hospital: 'hospital@lifelink.local',
      admin: 'admin@lifelink.local',
    };

    const email = roleEmails[role];
    if (!email) {
      res.status(400).json({ error: 'Invalid demo role requested.' });
      return;
    }

    const userRow = db.prepare('SELECT id, email, role FROM users WHERE email = ?').get(email) as any;
    if (!userRow) {
      res.status(404).json({ error: 'Demo account not found. Try resetting demo data.' });
      return;
    }

    const token = signSessionToken({
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role as UserRole,
    });
    res.json({ token, user: buildUserProfile(userRow.id) });
  });

  // Auth: Email/Password Login
  router.post('/auth/login', (req, res) => {
    const ipKey = `login:${req.ip || 'local'}`;
    if (!checkRateLimit(ipKey, 30, 60_000)) {
      res.status(429).json({ error: 'Too many login attempts. Please wait a minute.' });
      return;
    }

    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    if (!email || !password) {
      res.status(400).json({ error: 'Email and password are required.' });
      return;
    }

    const userRow = db.prepare('SELECT id, email, role, password_hash FROM users WHERE email = ?').get(email) as any;
    if (!userRow || !verifyPassword(password, userRow.password_hash)) {
      res.status(401).json({ error: 'Invalid email or password.' });
      return;
    }

    const token = signSessionToken({
      userId: userRow.id,
      email: userRow.email,
      role: userRow.role as UserRole,
    });
    res.json({ token, user: buildUserProfile(userRow.id) });
  });

  // Auth: Registration
  router.post('/auth/register', (req, res) => {
    const email = sanitizeText(req.body?.email, 160).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const fullName = sanitizeText(req.body?.fullName, 120);
    const role = sanitizeText(req.body?.role, 20) as UserRole;
    const phone = sanitizeText(req.body?.phone, 40) || '+91 98000 00000';
    const city = sanitizeText(req.body?.city, 80) || 'Bengaluru';

    if (!email || !email.includes('@')) {
      res.status(400).json({ error: 'Please provide a valid email address.' });
      return;
    }
    if (password.length < 6) {
      res.status(400).json({ error: 'Password must be at least 6 characters.' });
      return;
    }
    if (!fullName) {
      res.status(400).json({ error: 'Full name is required.' });
      return;
    }
    if (!['donor', 'patient', 'hospital'].includes(role)) {
      res.status(400).json({ error: 'Self-registration supports donor, patient, or hospital roles.' });
      return;
    }

    const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
    if (existing) {
      res.status(409).json({ error: 'An account with this email already exists.' });
      return;
    }

    const coords = CITY_COORDS[city] ?? CITY_COORDS.Bengaluru;
    const nowIso = new Date().toISOString();
    const passwordHash = hashPassword(password);

    const newUserId = db.transaction(() => {
      const uRes = db
        .prepare(
          `INSERT INTO users (email, password_hash, full_name, role, phone, city, is_verified, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        )
        .run(email, passwordHash, fullName, role, phone, city, role === 'patient' ? 1 : 0, nowIso);
      const uid = Number(uRes.lastInsertRowid);

      if (role === 'donor') {
        const bg = sanitizeText(req.body?.bloodGroup, 5);
        const bloodGroup = VALID_BLOOD_GROUPS.has(bg) ? bg : 'O+';
        const area = sanitizeText(req.body?.area, 120) || `${city} Central`;
        const streetAddress = sanitizeText(req.body?.streetAddress, 200) || `Main Road, ${city}`;
        const age = Math.min(65, Math.max(18, Number(req.body?.age) || 26));
        const weightKg = Math.min(180, Math.max(45, Number(req.body?.weightKg) || 64));
        const rarePhenotype = sanitizeText(req.body?.rarePhenotype, 80) || null;

        db.prepare(
          `INSERT INTO donors (
            user_id, blood_group, city, area, street_address, latitude, longitude,
            is_available, is_verified, allow_direct_contact, last_donation_date,
            age, weight_kg, total_donations, rare_phenotype
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, 1, 0, NULL, ?, ?, 0, ?)`,
        ).run(uid, bloodGroup, city, area, streetAddress, coords.lat, coords.lng, age, weightKg, rarePhenotype);
      }

      if (role === 'hospital') {
        const hospitalName = sanitizeText(req.body?.hospitalName, 160) || fullName;
        const address = sanitizeText(req.body?.address, 220) || `Medical District, ${city}`;
        db.prepare(
          `INSERT INTO hospitals (user_id, name, city, address, latitude, longitude, phone, is_verified)
           VALUES (?, ?, ?, ?, ?, ?, ?, 0)`,
        ).run(uid, hospitalName, city, address, coords.lat, coords.lng, phone);

        // Notify admin of new hospital verification request
        const admin = db.prepare("SELECT id FROM users WHERE role = 'admin' LIMIT 1").get() as { id: number } | undefined;
        if (admin) {
          db.prepare(
            `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
             VALUES (?, ?, ?, 'verification', 0, ?)`,
          ).run(admin.id, 'New Hospital Registered', `${hospitalName} (${city}) is awaiting verification.`, nowIso);
        }
      }

      return uid;
    })();

    const token = signSessionToken({ userId: newUserId, email, role });
    res.status(201).json({ token, user: buildUserProfile(newUserId) });
  });

  // Auth: Current session user
  router.get('/auth/me', requireAuth, (req, res) => {
    const profile = buildUserProfile(req.authUser!.userId);
    if (!profile) {
      res.status(404).json({ error: 'User profile not found.' });
      return;
    }
    res.json({ user: profile });
  });

  // Donor profile update (availability, contact sharing, donation date, vitals)
  router.patch('/donor/profile', requireAuth, (req, res) => {
    if (req.authUser!.role !== 'donor') {
      res.status(403).json({ error: 'Only donor accounts can update donor settings.' });
      return;
    }

    const existing = db.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.authUser!.userId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Donor profile not found.' });
      return;
    }

    const isAvailable = typeof req.body?.isAvailable === 'boolean' ? (req.body.isAvailable ? 1 : 0) : existing.is_available;
    const allowDirectContact =
      typeof req.body?.allowDirectContact === 'boolean'
        ? req.body.allowDirectContact
          ? 1
          : 0
        : existing.allow_direct_contact;
    const city = req.body?.city ? sanitizeText(req.body.city, 80) : existing.city;
    const area = req.body?.area ? sanitizeText(req.body.area, 120) : existing.area;
    const lastDonationDate =
      req.body?.lastDonationDate !== undefined
        ? sanitizeText(req.body.lastDonationDate, 20) || null
        : existing.last_donation_date;
    const age = req.body?.age ? Math.min(65, Math.max(18, Number(req.body.age))) : existing.age;
    const weightKg = req.body?.weightKg ? Math.min(180, Math.max(40, Number(req.body.weightKg))) : existing.weight_kg;

    db.prepare(
      `UPDATE donors
       SET is_available = ?, allow_direct_contact = ?, city = ?, area = ?, last_donation_date = ?, age = ?, weight_kg = ?
       WHERE id = ?`,
    ).run(isAvailable, allowDirectContact, city, area, lastDonationDate, age, weightKg, existing.id);

    res.json({ user: buildUserProfile(req.authUser!.userId) });
  });

  // Summary counters for Landing & Header
  router.get('/summary', (_req, res) => {
    res.json(getSummaryData());
  });

  // Search compatible donors & blood banks (with privacy masking)
  router.get('/search', (req, res) => {
    const rawGroup = sanitizeText(req.query.bloodGroup, 5);
    const cityFilter = sanitizeText(req.query.city, 80);
    const availableOnly = req.query.availableOnly !== 'false';
    const radiusKm = Number(req.query.radiusKm) || 0;
    const refLat = req.query.lat ? Number(req.query.lat) : undefined;
    const refLng = req.query.lng ? Number(req.query.lng) : undefined;

    const compatibleGroups = VALID_BLOOD_GROUPS.has(rawGroup)
      ? getCompatibleDonorGroups(rawGroup as BloodGroup)
      : BLOOD_GROUPS;

    const acceptedIds = getAcceptedSosDonorIdsForViewer(req.authUser);

    const donorRows = db
      .prepare(
        `SELECT d.*, u.full_name, u.phone
         FROM donors d
         JOIN users u ON u.id = d.user_id
         ORDER BY d.is_available DESC, d.total_donations DESC`,
      )
      .all() as any[];

    const donors = donorRows
      .filter((d) => compatibleGroups.includes(d.blood_group as BloodGroup))
      .filter((d) => (!availableOnly ? true : d.is_available === 1))
      .filter((d) => (!cityFilter || cityFilter === 'All' ? true : d.city.toLowerCase() === cityFilter.toLowerCase()))
      .map((d) => formatDonorForViewer(d, req.authUser, acceptedIds, refLat, refLng))
      .filter((d) => (radiusKm > 0 && typeof d.distanceKm === 'number' ? d.distanceKm <= radiusKm : true));

    const hospitalRows = db.prepare('SELECT * FROM hospitals ORDER BY is_verified DESC, name ASC').all() as any[];
    const invRows = db.prepare('SELECT hospital_id, blood_group, units FROM blood_inventory WHERE units > 0').all() as Array<{
      hospital_id: number;
      blood_group: BloodGroup;
      units: number;
    }>;

    const hospitals: HospitalRecord[] = hospitalRows
      .filter((h) => (!cityFilter || cityFilter === 'All' ? true : h.city.toLowerCase() === cityFilter.toLowerCase()))
      .map((h) => {
        const stock = invRows.filter((i) => i.hospital_id === h.id);
        const matchingUnits = stock
          .filter((i) => compatibleGroups.includes(i.blood_group))
          .reduce((acc, i) => acc + i.units, 0);
        const availableGroups = Array.from(new Set(stock.map((i) => i.blood_group)));
        const distanceKm =
          typeof refLat === 'number' && typeof refLng === 'number'
            ? haversineKm(refLat, refLng, h.latitude, h.longitude)
            : undefined;
        return {
          id: h.id,
          userId: h.user_id,
          name: h.name,
          city: h.city,
          address: h.address,
          latitude: h.latitude,
          longitude: h.longitude,
          phone: h.phone,
          isVerified: Boolean(h.is_verified),
          totalUnits: matchingUnits,
          availableGroups,
          distanceKm,
        };
      })
      .filter((h) => (radiusKm > 0 && typeof h.distanceKm === 'number' ? h.distanceKm <= radiusKm : true));

    res.json({
      compatibleDonorGroups: compatibleGroups,
      donors,
      hospitals,
    });
  });

  // Blood Inventory Management
  router.get('/inventory', (req, res) => {
    const hospitalId = req.query.hospitalId ? Number(req.query.hospitalId) : null;
    const bloodGroup = sanitizeText(req.query.bloodGroup, 5);
    const nowMs = Date.now();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    let sql = `
      SELECT bi.*, h.name as hospital_name, h.city
      FROM blood_inventory bi
      JOIN hospitals h ON h.id = bi.hospital_id
      WHERE 1=1
    `;
    const params: any[] = [];
    if (hospitalId) {
      sql += ' AND bi.hospital_id = ?';
      params.push(hospitalId);
    }
    if (bloodGroup && VALID_BLOOD_GROUPS.has(bloodGroup)) {
      sql += ' AND bi.blood_group = ?';
      params.push(bloodGroup);
    }
    sql += ' ORDER BY bi.units ASC, bi.expiry_date ASC';

    const rows = db.prepare(sql).all(...params) as any[];
    const items: InventoryItem[] = rows.map((r) => {
      const expTime = new Date(r.expiry_date).getTime();
      const isExpiringSoon = !Number.isNaN(expTime) && expTime - nowMs <= sevenDaysMs;
      return {
        id: r.id,
        hospitalId: r.hospital_id,
        hospitalName: r.hospital_name,
        city: r.city,
        bloodGroup: r.blood_group as BloodGroup,
        component: r.component as BloodComponent,
        units: r.units,
        expiryDate: r.expiry_date,
        updatedAt: r.updated_at,
        isLowStock: r.units <= 4,
        isExpiringSoon,
      };
    });

    res.json({ items });
  });

  router.post('/inventory', requireAuth, (req, res) => {
    if (!['hospital', 'admin'].includes(req.authUser!.role)) {
      res.status(403).json({ error: 'Only verified hospital or admin accounts can add inventory.' });
      return;
    }

    const bloodGroup = sanitizeText(req.body?.bloodGroup, 5);
    const component = sanitizeText(req.body?.component, 40) || 'Packed RBC';
    const units = Math.max(0, Math.min(500, Number(req.body?.units) || 0));
    const expiryDate = sanitizeText(req.body?.expiryDate, 20);

    if (!VALID_BLOOD_GROUPS.has(bloodGroup)) {
      res.status(400).json({ error: 'Invalid blood group.' });
      return;
    }
    if (!VALID_COMPONENTS.has(component)) {
      res.status(400).json({ error: 'Invalid blood component.' });
      return;
    }
    if (!expiryDate || Number.isNaN(new Date(expiryDate).getTime())) {
      res.status(400).json({ error: 'Valid expiry date is required.' });
      return;
    }

    let hospitalId = Number(req.body?.hospitalId) || 0;
    if (req.authUser!.role === 'hospital') {
      const ownHospital = db.prepare('SELECT id FROM hospitals WHERE user_id = ?').get(req.authUser!.userId) as
        | { id: number }
        | undefined;
      if (!ownHospital) {
        res.status(404).json({ error: 'Hospital record not found.' });
        return;
      }
      hospitalId = ownHospital.id;
    } else if (!hospitalId) {
      const firstH = db.prepare('SELECT id FROM hospitals LIMIT 1').get() as { id: number } | undefined;
      hospitalId = firstH?.id ?? 0;
    }

    if (!hospitalId) {
      res.status(400).json({ error: 'Target hospital is required.' });
      return;
    }

    const nowIso = new Date().toISOString();
    const info = db
      .prepare(
        `INSERT INTO blood_inventory (hospital_id, blood_group, component, units, expiry_date, updated_at)
         VALUES (?, ?, ?, ?, ?, ?)`,
      )
      .run(hospitalId, bloodGroup, component, units, expiryDate, nowIso);

    res.status(201).json({ id: Number(info.lastInsertRowid), ok: true });
  });

  router.patch('/inventory/:id', requireAuth, (req, res) => {
    if (!['hospital', 'admin'].includes(req.authUser!.role)) {
      res.status(403).json({ error: 'Only hospital or admin accounts can update inventory.' });
      return;
    }

    const itemId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM blood_inventory WHERE id = ?').get(itemId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Inventory batch not found.' });
      return;
    }

    if (req.authUser!.role === 'hospital') {
      const ownHospital = db.prepare('SELECT id FROM hospitals WHERE user_id = ?').get(req.authUser!.userId) as
        | { id: number }
        | undefined;
      if (!ownHospital || ownHospital.id !== existing.hospital_id) {
        res.status(403).json({ error: 'You can only manage your own blood bank inventory.' });
        return;
      }
    }

    let nextUnits = existing.units;
    if (typeof req.body?.delta === 'number') {
      nextUnits = Math.max(0, Math.min(1000, existing.units + req.body.delta));
    } else if (typeof req.body?.units === 'number') {
      nextUnits = Math.max(0, Math.min(1000, req.body.units));
    }

    const nowIso = new Date().toISOString();
    db.prepare('UPDATE blood_inventory SET units = ?, updated_at = ? WHERE id = ?').run(nextUnits, nowIso, itemId);

    res.json({ ok: true, id: itemId, units: nextUnits });
  });

  router.delete('/inventory/:id', requireAuth, (req, res) => {
    if (!['hospital', 'admin'].includes(req.authUser!.role)) {
      res.status(403).json({ error: 'Unauthorized.' });
      return;
    }
    const itemId = Number(req.params.id);
    const existing = db.prepare('SELECT * FROM blood_inventory WHERE id = ?').get(itemId) as any;
    if (!existing) {
      res.status(404).json({ error: 'Batch not found.' });
      return;
    }
    if (req.authUser!.role === 'hospital') {
      const ownHospital = db.prepare('SELECT id FROM hospitals WHERE user_id = ?').get(req.authUser!.userId) as
        | { id: number }
        | undefined;
      if (!ownHospital || ownHospital.id !== existing.hospital_id) {
        res.status(403).json({ error: 'Forbidden.' });
        return;
      }
    }
    db.prepare('DELETE FROM blood_inventory WHERE id = ?').run(itemId);
    res.json({ ok: true });
  });

  // Emergency SOS Board & Workflow
  router.get('/sos', (req, res) => {
    const requests = db.prepare('SELECT * FROM sos_requests ORDER BY id DESC').all() as any[];
    const respRows = db
      .prepare(
        `SELECT sr.*, d.blood_group, d.area, d.user_id as donor_user_id, u.full_name, u.phone
         FROM sos_responses sr
         JOIN donors d ON d.id = sr.donor_id
         JOIN users u ON u.id = d.user_id
         ORDER BY sr.id DESC`,
      )
      .all() as any[];

    const viewer = req.authUser;

    const result: SosRequestRecord[] = requests.map((r) => {
      const responses: SosResponseRecord[] = respRows
        .filter((resp) => resp.sos_id === r.id)
        .map((resp) => {
          const canSeeContact =
            resp.status === 'accepted' &&
            resp.contact_shared === 1 &&
            Boolean(
              viewer &&
                (viewer.userId === r.requester_user_id ||
                  viewer.userId === resp.donor_user_id ||
                  viewer.role === 'hospital' ||
                  viewer.role === 'admin'),
            );

          return {
            id: resp.id,
            sosId: resp.sos_id,
            donorId: resp.donor_id,
            donorHandle: `Donor #LL-${String(resp.donor_id).padStart(2, '0')}`,
            donorName: canSeeContact ? resp.full_name : null,
            donorPhone: canSeeContact ? resp.phone : null,
            donorArea: resp.area,
            donorBloodGroup: resp.blood_group as BloodGroup,
            status: resp.status,
            contactShared: Boolean(resp.contact_shared),
            respondedAt: resp.responded_at,
          };
        });

      return {
        id: r.id,
        requestCode: r.request_code,
        requesterUserId: r.requester_user_id,
        patientName: r.patient_name,
        bloodGroup: r.blood_group as BloodGroup,
        unitsRequired: r.units_required,
        hospitalName: r.hospital_name,
        city: r.city,
        urgency: r.urgency as UrgencyLevel,
        status: r.status as SosStatus,
        notes: r.notes,
        createdAt: r.created_at,
        responses,
      };
    });

    res.json({ requests: result });
  });

  router.post('/sos', (req, res) => {
    const patientName = sanitizeText(req.body?.patientName, 120);
    const bloodGroup = sanitizeText(req.body?.bloodGroup, 5);
    const unitsRequired = Math.max(1, Math.min(20, Number(req.body?.unitsRequired) || 1));
    const hospitalName = sanitizeText(req.body?.hospitalName, 160);
    const city = sanitizeText(req.body?.city, 80) || 'Bengaluru';
    const urgency = sanitizeText(req.body?.urgency, 20) || 'Critical';
    const notes = sanitizeText(req.body?.notes, 400);

    if (!patientName || !hospitalName) {
      res.status(400).json({ error: 'Patient name and hospital location are required.' });
      return;
    }
    if (!VALID_BLOOD_GROUPS.has(bloodGroup)) {
      res.status(400).json({ error: 'Valid blood group is required.' });
      return;
    }
    if (!VALID_URGENCY.has(urgency)) {
      res.status(400).json({ error: 'Invalid urgency level.' });
      return;
    }

    const fallbackPatient = db
      .prepare("SELECT id FROM users WHERE role = 'patient' ORDER BY id ASC LIMIT 1")
      .get() as { id: number } | undefined;
    const requesterUserId = req.authUser?.userId ?? fallbackPatient?.id ?? 1;
    const nowIso = new Date().toISOString();

    const created = db.transaction(() => {
      const countRow = db.prepare('SELECT COUNT(*) as cnt FROM sos_requests').get() as { cnt: number };
      const requestCode = `SOS-${2601 + countRow.cnt}`;
      const info = db
        .prepare(
          `INSERT INTO sos_requests (
            request_code, requester_user_id, patient_name, blood_group, units_required,
            hospital_name, city, urgency, status, notes, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'Open', ?, ?)`,
        )
        .run(requestCode, requesterUserId, patientName, bloodGroup, unitsRequired, hospitalName, city, urgency, notes, nowIso);

      const compatibleGroups = getCompatibleDonorGroups(bloodGroup as BloodGroup);
      const matchingDonors = db
        .prepare('SELECT user_id, blood_group FROM donors WHERE is_available = 1')
        .all() as Array<{ user_id: number; blood_group: BloodGroup }>;

      const insertNotif = db.prepare(
        `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, 'sos', 0, ?)`,
      );

      for (const d of matchingDonors) {
        if (compatibleGroups.includes(d.blood_group)) {
          insertNotif.run(
            d.user_id,
            `${urgency} ${bloodGroup} SOS (${city})`,
            `${requestCode} needs ${unitsRequired} unit(s) of ${bloodGroup} at ${hospitalName}.`,
            nowIso,
          );
        }
      }

      const hospitalUsers = db.prepare("SELECT id FROM users WHERE role IN ('hospital', 'admin')").all() as Array<{
        id: number;
      }>;
      for (const hu of hospitalUsers) {
        insertNotif.run(
          hu.id,
          `New ${urgency} SOS Broadcast: ${requestCode}`,
          `${patientName} requires ${unitsRequired} unit(s) of ${bloodGroup} at ${hospitalName} (${city}).`,
          nowIso,
        );
      }

      return { id: Number(info.lastInsertRowid), requestCode };
    })();

    res.status(201).json({ ok: true, ...created });
  });

  router.post('/sos/:id/respond', requireAuth, (req, res) => {
    if (req.authUser!.role !== 'donor') {
      res.status(403).json({ error: 'Only donor accounts can respond to SOS requests.' });
      return;
    }

    const sosId = Number(req.params.id);
    const status = req.body?.status === 'declined' ? 'declined' : 'accepted';
    const shareContact = status === 'accepted' && req.body?.shareContact !== false ? 1 : 0;

    const sos = db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(sosId) as any;
    if (!sos) {
      res.status(404).json({ error: 'SOS request not found.' });
      return;
    }
    if (sos.status === 'Fulfilled') {
      res.status(400).json({ error: 'This SOS request has already been fulfilled.' });
      return;
    }

    const donor = db.prepare('SELECT * FROM donors WHERE user_id = ?').get(req.authUser!.userId) as any;
    if (!donor) {
      res.status(404).json({ error: 'Donor profile not found.' });
      return;
    }

    const nowIso = new Date().toISOString();
    db.transaction(() => {
      db.prepare(
        `INSERT INTO sos_responses (sos_id, donor_id, status, contact_shared, responded_at)
         VALUES (?, ?, ?, ?, ?)
         ON CONFLICT(sos_id, donor_id) DO UPDATE SET
           status = excluded.status,
           contact_shared = excluded.contact_shared,
           responded_at = excluded.responded_at`,
      ).run(sosId, donor.id, status, shareContact, nowIso);

      if (status === 'accepted' && sos.status === 'Open') {
        db.prepare("UPDATE sos_requests SET status = 'Donor Responding' WHERE id = ?").run(sosId);
      }

      if (status === 'accepted') {
        db.prepare(
          `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
           VALUES (?, ?, ?, 'sos', 0, ?)`,
        ).run(
          sos.requester_user_id,
          `Donor Accepted ${sos.request_code}`,
          `Donor #LL-${String(donor.id).padStart(2, '0')} (${donor.blood_group}) accepted and shared contact details for ${sos.hospital_name}.`,
          nowIso,
        );
      }
    })();

    res.json({ ok: true, sosId, status, contactShared: Boolean(shareContact) });
  });

  router.patch('/sos/:id/status', requireAuth, (req, res) => {
    const sosId = Number(req.params.id);
    const nextStatus = sanitizeText(req.body?.status, 30);
    if (!VALID_SOS_STATUS.has(nextStatus)) {
      res.status(400).json({ error: 'Invalid SOS status.' });
      return;
    }

    const sos = db.prepare('SELECT * FROM sos_requests WHERE id = ?').get(sosId) as any;
    if (!sos) {
      res.status(404).json({ error: 'SOS request not found.' });
      return;
    }

    const canManage =
      ['hospital', 'admin'].includes(req.authUser!.role) || req.authUser!.userId === sos.requester_user_id;
    if (!canManage) {
      res.status(403).json({ error: 'Only hospitals, admins, or the requester can update SOS fulfillment status.' });
      return;
    }

    db.prepare('UPDATE sos_requests SET status = ? WHERE id = ?').run(nextStatus, sosId);
    res.json({ ok: true, id: sosId, status: nextStatus });
  });

  // Donation Camps & RSVP
  router.get('/camps', (req, res) => {
    const rows = db.prepare('SELECT * FROM donation_camps ORDER BY camp_date ASC').all() as any[];
    const userRsvps = req.authUser
      ? new Set(
          (
            db.prepare('SELECT camp_id FROM camp_rsvps WHERE user_id = ?').all(req.authUser.userId) as Array<{
              camp_id: number;
            }>
          ).map((r) => r.camp_id),
        )
      : new Set<number>();

    const camps: DonationCamp[] = rows.map((c) => ({
      id: c.id,
      title: c.title,
      organizer: c.organizer,
      hospitalId: c.hospital_id,
      city: c.city,
      venue: c.venue,
      campDate: c.camp_date,
      startTime: c.start_time,
      endTime: c.end_time,
      totalSlots: c.total_slots,
      bookedSlots: c.booked_slots,
      imageUrl: c.image_url,
      hasRsvped: userRsvps.has(c.id),
    }));

    res.json({ camps });
  });

  router.post('/camps', requireAuth, (req, res) => {
    if (!['hospital', 'admin'].includes(req.authUser!.role)) {
      res.status(403).json({ error: 'Only hospitals or admins can publish blood donation camps.' });
      return;
    }

    const title = sanitizeText(req.body?.title, 140);
    const city = sanitizeText(req.body?.city, 80) || 'Bengaluru';
    const venue = sanitizeText(req.body?.venue, 180);
    const campDate = sanitizeText(req.body?.campDate, 20);
    const startTime = sanitizeText(req.body?.startTime, 10) || '09:00';
    const endTime = sanitizeText(req.body?.endTime, 10) || '15:00';
    const totalSlots = Math.max(10, Math.min(500, Number(req.body?.totalSlots) || 60));

    if (!title || !venue || !campDate) {
      res.status(400).json({ error: 'Title, venue, and date are required.' });
      return;
    }

    const hospital = db.prepare('SELECT id, name FROM hospitals WHERE user_id = ?').get(req.authUser!.userId) as
      | { id: number; name: string }
      | undefined;

    const organizer = sanitizeText(req.body?.organizer, 140) || hospital?.name || 'LifeLink Partner Blood Bank';

    const info = db
      .prepare(
        `INSERT INTO donation_camps (
          title, organizer, hospital_id, city, venue, camp_date, start_time, end_time,
          total_slots, booked_slots, image_url
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, '/src/assets/images/camp_community_drive_1796702637185.jpg')`,
      )
      .run(title, organizer, hospital?.id ?? null, city, venue, campDate, startTime, endTime, totalSlots);

    res.status(201).json({ ok: true, id: Number(info.lastInsertRowid) });
  });

  router.post('/camps/:id/rsvp', requireAuth, (req, res) => {
    const campId = Number(req.params.id);
    const camp = db.prepare('SELECT * FROM donation_camps WHERE id = ?').get(campId) as any;
    if (!camp) {
      res.status(404).json({ error: 'Donation camp not found.' });
      return;
    }

    const existing = db
      .prepare('SELECT id FROM camp_rsvps WHERE camp_id = ? AND user_id = ?')
      .get(campId, req.authUser!.userId) as { id: number } | undefined;

    const nowIso = new Date().toISOString();

    const result = db.transaction(() => {
      if (existing) {
        db.prepare('DELETE FROM camp_rsvps WHERE id = ?').run(existing.id);
        db.prepare('UPDATE donation_camps SET booked_slots = MAX(0, booked_slots - 1) WHERE id = ?').run(campId);
        return { hasRsvped: false };
      }
      if (camp.booked_slots >= camp.total_slots) {
        throw new Error('CAMP_FULL');
      }
      db.prepare('INSERT INTO camp_rsvps (camp_id, user_id, created_at) VALUES (?, ?, ?)').run(
        campId,
        req.authUser!.userId,
        nowIso,
      );
      db.prepare('UPDATE donation_camps SET booked_slots = booked_slots + 1 WHERE id = ?').run(campId);
      db.prepare(
        `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
         VALUES (?, ?, ?, 'camp', 0, ?)`,
      ).run(req.authUser!.userId, 'Camp RSVP Confirmed', `Your slot at ${camp.title} (${camp.camp_date}) is reserved.`, nowIso);
      return { hasRsvped: true };
    });

    try {
      const out = result();
      res.json({ ok: true, ...out });
    } catch (err: any) {
      if (err?.message === 'CAMP_FULL') {
        res.status(400).json({ error: 'This camp has reached full capacity.' });
        return;
      }
      throw err;
    }
  });

  // Rare Blood Network
  router.get('/rare-donors', (req, res) => {
    const acceptedIds = getAcceptedSosDonorIdsForViewer(req.authUser);
    const rows = db
      .prepare(
        `SELECT d.*, u.full_name, u.phone
         FROM donors d
         JOIN users u ON u.id = d.user_id
         WHERE d.rare_phenotype IS NOT NULL OR d.blood_group IN ('O-', 'AB-')
         ORDER BY d.is_available DESC, d.total_donations DESC`,
      )
      .all() as any[];

    const donors = rows.map((r) => formatDonorForViewer(r, req.authUser, acceptedIds));
    res.json({ donors });
  });

  // Analytics
  router.get('/analytics', (_req, res) => {
    const summary = getSummaryData();
    const sosRows = db.prepare('SELECT blood_group, units_required, status FROM sos_requests').all() as Array<{
      blood_group: BloodGroup;
      units_required: number;
      status: SosStatus;
    }>;

    const totalDonationsRow = db.prepare('SELECT COALESCE(SUM(total_donations), 0) as total FROM donors').get() as {
      total: number;
    };
    const verifiedDonorsRow = db.prepare('SELECT COUNT(*) as total FROM donors WHERE is_verified = 1').get() as {
      total: number;
    };

    const demandMap = new Map<BloodGroup, number>();
    let openSos = 0;
    let respondingSos = 0;
    let fulfilledSos = 0;
    for (const s of sosRows) {
      demandMap.set(s.blood_group, (demandMap.get(s.blood_group) ?? 0) + s.units_required);
      if (s.status === 'Open') openSos += 1;
      else if (s.status === 'Donor Responding') respondingSos += 1;
      else if (s.status === 'Fulfilled') fulfilledSos += 1;
    }

    const totalSos = openSos + respondingSos + fulfilledSos;
    const fulfillmentRate = totalSos > 0 ? Math.round((fulfilledSos / totalSos) * 100) : 100;

    const supplyVsDemand = summary.unitsByGroup.map((g) => ({
      bloodGroup: g.bloodGroup,
      supplyUnits: g.units,
      demandUnits: (demandMap.get(g.bloodGroup) ?? 0) + (g.bloodGroup === 'O-' || g.bloodGroup === 'A+' ? 4 : 2),
    }));

    const analytics: AnalyticsSummary = {
      totals: {
        totalUnits: summary.totalUnits,
        totalDonations: totalDonationsRow.total,
        openSos,
        respondingSos,
        fulfilledSos,
        fulfillmentRate,
        verifiedHospitals: summary.verifiedHospitals,
        verifiedDonors: verifiedDonorsRow.total,
      },
      supplyVsDemand,
      sosBreakdown: [
        { name: 'Open', value: openSos },
        { name: 'Donor Responding', value: respondingSos },
        { name: 'Fulfilled', value: fulfilledSos },
      ],
      monthlyDonations: [
        { month: 'Jul', donations: 38, emergencyFulfilled: 9 },
        { month: 'Aug', donations: 44, emergencyFulfilled: 12 },
        { month: 'Sep', donations: 52, emergencyFulfilled: 11 },
        { month: 'Oct', donations: 49, emergencyFulfilled: 15 },
        { month: 'Nov', donations: 61, emergencyFulfilled: 14 },
        { month: 'Dec', donations: totalDonationsRow.total, emergencyFulfilled: fulfilledSos + 13 },
      ],
    };

    res.json(analytics);
  });

  // Notifications
  router.get('/notifications', requireAuth, (req, res) => {
    const items = db
      .prepare('SELECT * FROM notifications WHERE user_id = ? ORDER BY id DESC LIMIT 25')
      .all(req.authUser!.userId) as any[];

    const formatted: NotificationItem[] = items.map((n) => ({
      id: n.id,
      userId: n.user_id,
      title: n.title,
      message: n.message,
      type: n.type,
      isRead: Boolean(n.is_read),
      createdAt: n.created_at,
    }));

    const unreadCount = formatted.filter((n) => !n.isRead).length;
    res.json({ items: formatted, unreadCount });
  });

  router.patch('/notifications/read-all', requireAuth, (req, res) => {
    db.prepare('UPDATE notifications SET is_read = 1 WHERE user_id = ?').run(req.authUser!.userId);
    res.json({ ok: true });
  });

  router.patch('/notifications/:id/read', requireAuth, (req, res) => {
    const id = Number(req.params.id);
    db.prepare('UPDATE notifications SET is_read = 1 WHERE id = ? AND user_id = ?').run(id, req.authUser!.userId);
    res.json({ ok: true });
  });

  // System Admin verification console
  router.get('/admin/overview', requireAuth, (req, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'System Admin access required.' });
      return;
    }

    const hospitals = db
      .prepare(
        `SELECT h.*, (SELECT COALESCE(SUM(units), 0) FROM blood_inventory bi WHERE bi.hospital_id = h.id) as total_units
         FROM hospitals h
         ORDER BY h.is_verified ASC, h.id ASC`,
      )
      .all() as any[];

    const donors = db
      .prepare(
        `SELECT d.*, u.full_name, u.phone, u.email
         FROM donors d
         JOIN users u ON u.id = d.user_id
         ORDER BY d.is_verified ASC, d.id ASC`,
      )
      .all() as any[];

    res.json({
      hospitals: hospitals.map((h) => ({
        id: h.id,
        userId: h.user_id,
        name: h.name,
        city: h.city,
        address: h.address,
        latitude: h.latitude,
        longitude: h.longitude,
        phone: h.phone,
        isVerified: Boolean(h.is_verified),
        totalUnits: h.total_units,
      })),
      donors: donors.map((d) => ({
        id: d.id,
        userId: d.user_id,
        maskedHandle: `Donor #LL-${String(d.id).padStart(2, '0')}`,
        fullName: d.full_name,
        phone: d.phone,
        streetAddress: d.street_address,
        bloodGroup: d.blood_group,
        city: d.city,
        area: d.area,
        latitude: d.latitude,
        longitude: d.longitude,
        isAvailable: Boolean(d.is_available),
        isVerified: Boolean(d.is_verified),
        allowDirectContact: Boolean(d.allow_direct_contact),
        lastDonationDate: d.last_donation_date,
        age: d.age,
        weightKg: d.weight_kg,
        totalDonations: d.total_donations,
        rarePhenotype: d.rare_phenotype,
        contactRevealed: true,
      })),
    });
  });

  router.patch('/admin/verify', requireAuth, (req, res) => {
    if (req.authUser!.role !== 'admin') {
      res.status(403).json({ error: 'System Admin access required.' });
      return;
    }

    const targetType = req.body?.targetType === 'donor' ? 'donor' : 'hospital';
    const targetId = Number(req.body?.targetId);
    const isVerified = req.body?.isVerified ? 1 : 0;

    if (!targetId) {
      res.status(400).json({ error: 'Valid target ID required.' });
      return;
    }

    if (targetType === 'hospital') {
      const h = db.prepare('SELECT user_id, name FROM hospitals WHERE id = ?').get(targetId) as any;
      if (!h) {
        res.status(404).json({ error: 'Hospital not found.' });
        return;
      }
      db.prepare('UPDATE hospitals SET is_verified = ? WHERE id = ?').run(isVerified, targetId);
      db.prepare('UPDATE users SET is_verified = ? WHERE id = ?').run(isVerified, h.user_id);
      if (isVerified) {
        db.prepare(
          `INSERT INTO notifications (user_id, title, message, type, is_read, created_at)
           VALUES (?, 'Blood Bank Verified', ?, 'verification', 0, ?)`,
        ).run(h.user_id, `${h.name} has been verified by System Admin.`, new Date().toISOString());
      }
    } else {
      const d = db.prepare('SELECT user_id FROM donors WHERE id = ?').get(targetId) as any;
      if (!d) {
        res.status(404).json({ error: 'Donor not found.' });
        return;
      }
      db.prepare('UPDATE donors SET is_verified = ? WHERE id = ?').run(isVerified, targetId);
      db.prepare('UPDATE users SET is_verified = ? WHERE id = ?').run(isVerified, d.user_id);
    }

    res.json({ ok: true });
  });

  return router;
}
