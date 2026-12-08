import fs from 'node:fs';
import path from 'node:path';
import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import multer from 'multer';
import { db } from '../db/index.ts';
import {
  bloodBanks,
  donorResponses,
  donors,
  emergencyRequests,
  users,
} from '../db/schema.ts';
import { getCompatibleDonorGroups, haversineKm, meetsStandardInterval } from '../lib/compatibility.ts';
import { checkRateLimit, sanitizeText } from '../lib/security.ts';
import { AuthRequest, optionalAuth, requireAuth } from '../middleware/auth.ts';
import { dispatchNotification, recordAuditLog } from '../services/notifications.ts';

const router = Router();

const UPLOAD_DIR = path.resolve(process.cwd(), 'uploads');
if (!fs.existsSync(UPLOAD_DIR)) {
  fs.mkdirSync(UPLOAD_DIR, { recursive: true });
}

const upload = multer({
  storage: multer.diskStorage({
    destination: (_req, _file, cb) => cb(null, UPLOAD_DIR),
    filename: (_req, file, cb) => {
      const ext = path.extname(file.originalname).replace(/[^a-zA-Z0-9.]/g, '').slice(0, 10);
      cb(null, `sos-${Date.now()}-${Math.random().toString(36).slice(2, 8)}${ext}`);
    },
  }),
  limits: { fileSize: 5 * 1024 * 1024 },
  fileFilter: (_req, file, cb) => {
    const allowed = ['application/pdf', 'image/png', 'image/jpeg', 'image/webp'];
    if (allowed.includes(file.mimetype)) {
      cb(null, true);
    } else {
      cb(new Error('Only PDF, PNG, JPG, or WEBP medical documents are accepted.'));
    }
  },
});

const SOS_STATUSES = [
  'Submitted',
  'Under Verification',
  'Searching for Blood',
  'Donor Responded',
  'Blood Bank Contacted',
  'Fulfilled',
  'Cancelled',
];

router.get('/', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(emergencyRequests)
      .orderBy(desc(emergencyRequests.createdAt));

    const allResponses = await db
      .select({
        response: donorResponses,
        donorBloodGroup: donors.bloodGroup,
        donorCity: donors.city,
      })
      .from(donorResponses)
      .innerJoin(donors, eq(donorResponses.donorId, donors.id));

    const formatted = rows.map((r) => {
      const responses = allResponses
        .filter((resp) => resp.response.requestId === r.id)
        .map((resp) => ({
          id: resp.response.id,
          donorId: resp.response.donorId,
          donorHandle: `Donor #LL-${String(resp.response.donorId).padStart(4, '0')}`,
          bloodGroup: resp.donorBloodGroup,
          city: resp.donorCity,
          responseStatus: resp.response.responseStatus,
          etaMinutes: resp.response.etaMinutes,
          notes: resp.response.notes,
          respondedAt: resp.response.respondedAt,
        }));

      const isAuthorizedToSeeContact =
        req.authUser &&
        (req.authUser.id === r.requesterUserId ||
          ['hospital', 'blood_bank', 'admin'].includes(req.authUser.role));

      return {
        ...r,
        contactPhone: isAuthorizedToSeeContact ? r.contactPhone : 'Protected (Verified Staff Only)',
        medicalDocPath: r.medicalDocPath ? `/api/sos/${r.id}/document` : null,
        responses,
      };
    });

    res.json({ requests: formatted });
  } catch (err) {
    console.error('List SOS error:', err);
    res.status(500).json({ error: 'Unable to load emergency requests.' });
  }
});

router.get('/track/:requestCode', async (req, res) => {
  try {
    const code = sanitizeText(req.params.requestCode, 40).toUpperCase();
    const rows = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.requestCode, code))
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Emergency request ID not found.' });

    const r = rows[0];
    const responses = await db
      .select()
      .from(donorResponses)
      .where(eq(donorResponses.requestId, r.id));

    res.json({
      request: {
        id: r.id,
        requestCode: r.requestCode,
        hospitalName: r.hospitalName,
        hospitalCity: r.hospitalCity,
        requiredBloodGroup: r.requiredBloodGroup,
        componentRequired: r.componentRequired,
        unitsRequired: r.unitsRequired,
        unitsFulfilled: r.unitsFulfilled,
        emergencyLevel: r.emergencyLevel,
        status: r.status,
        requiredBy: r.requiredBy,
        createdAt: r.createdAt,
        updatedAt: r.updatedAt,
        donorResponseCount: responses.filter((x) => x.responseStatus === 'accepted').length,
      },
    });
  } catch (err) {
    console.error('Track SOS error:', err);
    res.status(500).json({ error: 'Failed to track request.' });
  }
});

router.post('/', optionalAuth, upload.single('medicalDocument'), async (req: AuthRequest, res) => {
  try {
    const rateKey = `sos:${req.authUser?.id ?? req.ip}`;
    if (!checkRateLimit(rateKey, 5, 5 * 60_000)) {
      return res.status(429).json({
        error: 'Rate limit reached: please wait a few minutes before submitting another SOS.',
      });
    }

    const patientName = sanitizeText(req.body?.patientName, 120);
    const hospitalName = sanitizeText(req.body?.hospitalName, 160);
    const requiredBloodGroup = sanitizeText(req.body?.requiredBloodGroup, 10);
    const componentRequired = sanitizeText(req.body?.componentRequired, 40) || 'Red Blood Cells';
    const unitsRequired = Math.min(Math.max(Number(req.body?.unitsRequired) || 1, 1), 20);
    const hospitalCity = sanitizeText(req.body?.hospitalCity, 80) || 'Bengaluru';
    const hospitalState = sanitizeText(req.body?.hospitalState, 80) || 'Karnataka';
    const hospitalAddress = sanitizeText(req.body?.hospitalAddress, 250) || hospitalCity;
    const requiredBy = sanitizeText(req.body?.requiredBy, 40) || new Date(Date.now() + 4 * 3600_000).toISOString();
    const emergencyLevel = ['Critical', 'High', 'Normal'].includes(req.body?.emergencyLevel)
      ? req.body.emergencyLevel
      : 'High';
    const contactName = sanitizeText(req.body?.contactName, 120);
    const contactPhone = sanitizeText(req.body?.contactPhone, 30);
    const lat = req.body?.latitude ? Number(req.body.latitude) : 12.9716;
    const lng = req.body?.longitude ? Number(req.body.longitude) : 77.5946;

    if (!patientName || !hospitalName || !requiredBloodGroup || !contactName || !contactPhone) {
      return res.status(400).json({
        error: 'Patient name, hospital, blood group, contact name, and contact phone are required.',
      });
    }

    // Duplicate prevention check (same phone + blood group + hospital in active queue)
    const activeRecent = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.contactPhone, contactPhone));
    const duplicate = activeRecent.find(
      (r) =>
        r.requiredBloodGroup === requiredBloodGroup &&
        r.hospitalName.toLowerCase() === hospitalName.toLowerCase() &&
        !['Fulfilled', 'Cancelled'].includes(r.status)
    );
    if (duplicate) {
      return res.status(409).json({
        error: `An active emergency request (${duplicate.requestCode}) already exists for this hospital and blood group.`,
        existingRequestCode: duplicate.requestCode,
      });
    }

    const requestCode = `SOS-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;

    // Pick closest verified blood bank for escalation
    const allBanks = await db.select().from(bloodBanks);
    const sortedBanks = [...allBanks].sort(
      (a, b) =>
        (haversineKm(lat, lng, a.latitude, a.longitude) ?? 999) -
        (haversineKm(lat, lng, b.latitude, b.longitude) ?? 999)
    );
    const nearestBank = sortedBanks[0] ?? null;

    const initialStatus = emergencyLevel === 'Critical' ? 'Searching for Blood' : 'Under Verification';

    const [created] = await db
      .insert(emergencyRequests)
      .values({
        requestCode,
        requesterUserId: req.authUser?.id ?? null,
        patientName,
        hospitalName,
        requiredBloodGroup,
        componentRequired,
        unitsRequired,
        hospitalCity,
        hospitalState,
        hospitalAddress,
        latitude: lat,
        longitude: lng,
        requiredBy,
        emergencyLevel,
        contactName,
        contactPhone,
        medicalDocPath: req.file ? req.file.filename : null,
        medicalDocName: req.file ? sanitizeText(req.file.originalname, 120) : null,
        status: initialStatus,
        escalatedToBloodBankId: nearestBank?.id ?? null,
      })
      .returning();

    // Notify eligible compatible donors nearby
    const compatibleGroups = getCompatibleDonorGroups(requiredBloodGroup, componentRequired);
    const allDonors = await db.select().from(donors);
    const matchingDonors = allDonors.filter((d) => {
      if (!d.isAvailable || !compatibleGroups.includes(d.bloodGroup as any)) return false;
      if (!meetsStandardInterval(d.lastDonationDate, 90)) return false;
      const dist = haversineKm(lat, lng, d.latitude, d.longitude);
      return dist === null || dist <= 35;
    });

    for (const donor of matchingDonors.slice(0, 15)) {
      await dispatchNotification({
        userId: donor.userId,
        title: `${emergencyLevel} SOS: ${requiredBloodGroup} ${componentRequired} Needed`,
        message: `${hospitalName} (${hospitalCity}) urgently needs ${unitsRequired} unit(s). Request ID: ${requestCode}.`,
        type: 'sos_alert',
        relatedEntityId: requestCode,
      });
    }

    // Notify nearby verified blood banks
    for (const bank of sortedBanks.slice(0, 3)) {
      await dispatchNotification({
        userId: bank.userId,
        title: `Emergency Blood Dispatch ${requestCode}`,
        message: `${emergencyLevel} request for ${unitsRequired}x ${requiredBloodGroup} ${componentRequired} at ${hospitalName}.`,
        type: 'sos_alert',
        relatedEntityId: requestCode,
      });
    }

    await recordAuditLog({
      actorUserId: req.authUser?.id ?? null,
      actorEmail: req.authUser?.email ?? contactName,
      action: 'SOS_REQUEST_CREATED',
      entityType: 'emergency_requests',
      entityId: requestCode,
      details: {
        emergencyLevel,
        requiredBloodGroup,
        componentRequired,
        notifiedDonors: matchingDonors.length,
      },
      ipAddress: req.ip,
    });

    res.status(201).json({
      request: created,
      notifiedDonorsCount: matchingDonors.length,
      notifiedBanksCount: Math.min(sortedBanks.length, 3),
    });
  } catch (err: any) {
    console.error('Create SOS error:', err);
    res.status(500).json({ error: err.message || 'Unable to submit emergency request.' });
  }
});

router.post('/:id/respond', requireAuth, async (req: AuthRequest, res) => {
  try {
    const requestId = Number(req.params.id);
    const responseStatus = req.body?.responseStatus === 'declined' ? 'declined' : 'accepted';
    const etaMinutes = req.body?.etaMinutes ? Math.max(5, Number(req.body.etaMinutes)) : 30;
    const notes = sanitizeText(req.body?.notes, 200);

    const donorRows = await db
      .select()
      .from(donors)
      .where(eq(donors.userId, req.authUser!.id))
      .limit(1);
    if (!donorRows[0]) {
      return res.status(403).json({ error: 'Only registered donors can respond to SOS dispatches.' });
    }

    const reqRows = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.id, requestId))
      .limit(1);
    if (!reqRows[0]) return res.status(404).json({ error: 'Emergency request not found.' });

    const [createdResponse] = await db
      .insert(donorResponses)
      .values({
        requestId,
        donorId: donorRows[0].id,
        responseStatus,
        etaMinutes: responseStatus === 'accepted' ? etaMinutes : null,
        notes: notes || null,
      })
      .returning();

    if (responseStatus === 'accepted' && !['Fulfilled', 'Cancelled'].includes(reqRows[0].status)) {
      await db
        .update(emergencyRequests)
        .set({ status: 'Donor Responded', updatedAt: new Date() })
        .where(eq(emergencyRequests.id, requestId));
    }

    if (reqRows[0].requesterUserId) {
      await dispatchNotification({
        userId: reqRows[0].requesterUserId,
        title:
          responseStatus === 'accepted'
            ? `Donor Accepted ${reqRows[0].requestCode}`
            : `Donor Response Update on ${reqRows[0].requestCode}`,
        message:
          responseStatus === 'accepted'
            ? `A verified ${donorRows[0].bloodGroup} donor responded (ETA ${etaMinutes} mins).`
            : `A donor could not attend ${reqRows[0].requestCode}; automated matching continues.`,
        type: 'donor_response',
        relatedEntityId: reqRows[0].requestCode,
      });
    }

    res.status(201).json({ response: createdResponse });
  } catch (err) {
    console.error('Donor respond error:', err);
    res.status(500).json({ error: 'Failed to submit donor response.' });
  }
});

router.patch('/:id/status', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const nextStatus = sanitizeText(req.body?.status, 40);
    if (!SOS_STATUSES.includes(nextStatus)) {
      return res.status(400).json({ error: 'Invalid SOS status.' });
    }

    const rows = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.id, id))
      .limit(1);
    if (!rows[0]) return res.status(404).json({ error: 'Request not found.' });

    const isOwner = rows[0].requesterUserId === req.authUser!.id;
    const isStaff = ['hospital', 'blood_bank', 'admin'].includes(req.authUser!.role);
    if (!isStaff && !(isOwner && nextStatus === 'Cancelled')) {
      return res.status(403).json({ error: 'Insufficient permissions to update this status.' });
    }

    const unitsFulfilled =
      req.body?.unitsFulfilled !== undefined
        ? Math.max(0, Number(req.body.unitsFulfilled))
        : rows[0].unitsFulfilled;

    const [updated] = await db
      .update(emergencyRequests)
      .set({
        status: nextStatus,
        unitsFulfilled,
        escalatedToBloodBankId: req.body?.escalatedToBloodBankId
          ? Number(req.body.escalatedToBloodBankId)
          : rows[0].escalatedToBloodBankId,
        updatedAt: new Date(),
      })
      .where(eq(emergencyRequests.id, id))
      .returning();

    if (rows[0].requesterUserId) {
      await dispatchNotification({
        userId: rows[0].requesterUserId,
        title: `Request ${rows[0].requestCode} Updated`,
        message: `Status changed to "${nextStatus}".`,
        type: 'status_update',
        relatedEntityId: rows[0].requestCode,
      });
    }

    await recordAuditLog({
      actorUserId: req.authUser!.id,
      actorEmail: req.authUser!.email,
      action: 'SOS_STATUS_UPDATED',
      entityType: 'emergency_requests',
      entityId: rows[0].requestCode,
      details: { status: nextStatus, unitsFulfilled },
      ipAddress: req.ip,
    });

    res.json({ request: updated });
  } catch (err) {
    console.error('Update SOS status error:', err);
    res.status(500).json({ error: 'Failed to update SOS status.' });
  }
});

router.get('/:id/document', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const rows = await db
      .select()
      .from(emergencyRequests)
      .where(eq(emergencyRequests.id, id))
      .limit(1);
    if (!rows[0] || !rows[0].medicalDocPath) {
      return res.status(404).json({ error: 'Document not found.' });
    }

    const isAllowed =
      req.authUser!.id === rows[0].requesterUserId ||
      ['hospital', 'blood_bank', 'admin'].includes(req.authUser!.role);
    if (!isAllowed) {
      return res.status(403).json({ error: 'Access restricted to authorized clinical staff.' });
    }

    const resolvedPath = path.resolve(UPLOAD_DIR, path.basename(rows[0].medicalDocPath));
    if (!resolvedPath.startsWith(UPLOAD_DIR + path.sep) || !fs.existsSync(resolvedPath)) {
      return res.status(404).json({ error: 'Document file missing.' });
    }
    res.sendFile(resolvedPath);
  } catch (err) {
    console.error('Document download error:', err);
    res.status(500).json({ error: 'Failed to retrieve document.' });
  }
});

export default router;
