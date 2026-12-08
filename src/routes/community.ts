import crypto from 'node:crypto';
import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import QRCode from 'qrcode';
import { db } from '../db/index.ts';
import {
  appointments,
  auditLogs,
  bloodBanks,
  bloodInventory,
  certificates,
  chatHistory,
  donationCamps,
  donationHistory,
  donors,
  emergencyRequests,
  hospitals,
  notifications,
  qrIdentities,
  rareDonorProfiles,
  users,
} from '../db/schema.ts';
import {
  BLOOD_GROUPS,
  daysSinceLastDonation,
  meetsStandardInterval,
} from '../lib/compatibility.ts';
import { checkRateLimit, sanitizeText } from '../lib/security.ts';
import { AuthRequest, optionalAuth, requireAuth, requireRole } from '../middleware/auth.ts';
import { askLifeLinkAssistant } from '../services/gemini.ts';
import {
  dispatchNotification,
  getChannelIntegrationStatus,
  recordAuditLog,
} from '../services/notifications.ts';

const router = Router();

function computeBadgeTier(totalDonations: number): string {
  if (totalDonations >= 10) return 'Platinum Lifesaver';
  if (totalDonations >= 5) return 'Lifesaver Gold';
  if (totalDonations >= 3) return 'Guardian Silver';
  if (totalDonations >= 1) return 'Active Responder';
  return 'First Step';
}

// Donor Self-Management
router.get('/donors/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const donorRows = await db
      .select()
      .from(donors)
      .where(eq(donors.userId, req.authUser!.id))
      .limit(1);
    const donor = donorRows[0];
    if (!donor) return res.status(404).json({ error: 'Donor profile not found for this user.' });

    const [history, certs, qrRows, appts, rareRows] = await Promise.all([
      db
        .select()
        .from(donationHistory)
        .where(eq(donationHistory.donorId, donor.id))
        .orderBy(desc(donationHistory.createdAt)),
      db
        .select()
        .from(certificates)
        .where(eq(certificates.donorId, donor.id))
        .orderBy(desc(certificates.issuedAt)),
      db.select().from(qrIdentities).where(eq(qrIdentities.donorId, donor.id)).limit(1),
      db
        .select()
        .from(appointments)
        .where(eq(appointments.userId, req.authUser!.id))
        .orderBy(desc(appointments.createdAt)),
      db.select().from(rareDonorProfiles).where(eq(rareDonorProfiles.donorId, donor.id)).limit(1),
    ]);

    let qrIdentity = qrRows[0];
    if (!qrIdentity) {
      const [createdQr] = await db
        .insert(qrIdentities)
        .values({
          donorId: donor.id,
          verificationToken: `LLQR-${donor.id}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
          isActive: true,
        })
        .returning();
      qrIdentity = createdQr;
    }

    const baseUrl = process.env.APP_URL && process.env.APP_URL !== 'MY_APP_URL'
      ? process.env.APP_URL
      : 'https://lifelink.local';
    const verifyUrl = `${baseUrl}/?verify=${encodeURIComponent(qrIdentity.verificationToken)}`;
    const qrDataUrl = await QRCode.toDataURL(verifyUrl, {
      width: 240,
      margin: 1,
      color: { dark: '#172554', light: '#FFFFFF' },
    });

    const daysSince = daysSinceLastDonation(donor.lastDonationDate);
    const intervalEligible = meetsStandardInterval(donor.lastDonationDate, 90);
    const nextReminderDays = daysSince === null ? 0 : Math.max(0, 90 - daysSince);

    res.json({
      donor,
      history,
      certificates: certs,
      appointments: appts,
      rareProfile: rareRows[0] ?? null,
      qrIdentity: {
        token: qrIdentity.verificationToken,
        qrDataUrl,
        verifyUrl,
      },
      intervalGuidance: {
        daysSinceLastDonation: daysSince,
        standardIntervalMet: intervalEligible,
        daysUntilNextReminder: nextReminderDays,
        disclaimer:
          'Profile interval estimates are reminders only. Qualified medical personnel determine final donation eligibility during clinical screening.',
      },
    });
  } catch (err) {
    console.error('Donor me error:', err);
    res.status(500).json({ error: 'Unable to load donor dashboard.' });
  }
});

router.patch('/donors/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const donorRows = await db
      .select()
      .from(donors)
      .where(eq(donors.userId, req.authUser!.id))
      .limit(1);
    if (!donorRows[0]) return res.status(404).json({ error: 'Donor profile not found.' });

    const d = donorRows[0];
    const updates: Record<string, unknown> = { updatedAt: new Date() };
    if (typeof req.body?.isAvailable === 'boolean') updates.isAvailable = req.body.isAvailable;
    if (typeof req.body?.privacyShowOnMap === 'boolean')
      updates.privacyShowOnMap = req.body.privacyShowOnMap;
    if (typeof req.body?.privacyAllowDirectContact === 'boolean')
      updates.privacyAllowDirectContact = req.body.privacyAllowDirectContact;
    if (typeof req.body?.locationConsent === 'boolean')
      updates.locationConsent = req.body.locationConsent;
    if (typeof req.body?.city === 'string' && req.body.city.trim())
      updates.city = sanitizeText(req.body.city, 80);
    if (typeof req.body?.state === 'string' && req.body.state.trim())
      updates.state = sanitizeText(req.body.state, 80);
    if (typeof req.body?.address === 'string' && req.body.address.trim())
      updates.address = sanitizeText(req.body.address, 250);
    if (typeof req.body?.lastDonationDate === 'string')
      updates.lastDonationDate = sanitizeText(req.body.lastDonationDate, 20) || null;
    if (typeof req.body?.latitude === 'number' && typeof req.body?.longitude === 'number') {
      updates.latitude = req.body.latitude;
      updates.longitude = req.body.longitude;
    }

    const [updated] = await db
      .update(donors)
      .set(updates)
      .where(eq(donors.id, d.id))
      .returning();

    res.json({ donor: updated });
  } catch (err) {
    console.error('Update donor me error:', err);
    res.status(500).json({ error: 'Failed to update donor settings.' });
  }
});

// Log verified donation (Blood bank / hospital / admin) -> awards badge & certificate safely
router.post(
  '/donors/:donorId/donations',
  requireAuth,
  requireRole('blood_bank', 'hospital', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const donorId = Number(req.params.donorId);
      const donorRows = await db.select().from(donors).where(eq(donors.id, donorId)).limit(1);
      if (!donorRows[0]) return res.status(404).json({ error: 'Donor not found.' });

      const donor = donorRows[0];
      // Prevent unsafe / excessively frequent donations
      if (!meetsStandardInterval(donor.lastDonationDate, 56)) {
        return res.status(400).json({
          error:
            'Safety check: minimum medical recovery interval since last donation has not elapsed.',
        });
      }

      const componentType = sanitizeText(req.body?.componentType, 40) || 'Red Blood Cells';
      const donationDate =
        sanitizeText(req.body?.donationDate, 20) || new Date().toISOString().slice(0, 10);
      const verifiedByStaff =
        sanitizeText(req.body?.verifiedByStaff, 120) || req.authUser!.fullName;

      const [hist] = await db
        .insert(donationHistory)
        .values({
          donorId: donor.id,
          componentType,
          unitsDonated: 1,
          donationDate,
          verifiedByStaff,
          remarks: sanitizeText(req.body?.remarks, 200) || 'Verified clinical donation.',
        })
        .returning();

      const nextTotal = donor.totalDonations + 1;
      const nextPoints = donor.points + 100;
      const nextBadge = computeBadgeTier(nextTotal);

      await db
        .update(donors)
        .set({
          totalDonations: nextTotal,
          points: nextPoints,
          badgeTier: nextBadge,
          lastDonationDate: donationDate,
          medicalEligibilityStatus: 'cleared_by_staff',
          medicalClearedBy: verifiedByStaff,
          updatedAt: new Date(),
        })
        .where(eq(donors.id, donor.id));

      const certCode = `CERT-LL-${new Date().getFullYear()}-${Math.floor(1000 + Math.random() * 9000)}`;
      const [cert] = await db
        .insert(certificates)
        .values({
          certificateCode: certCode,
          donorId: donor.id,
          donationHistoryId: hist.id,
          milestoneTitle: `${nextBadge} — Donation #${nextTotal}`,
          unitsTotal: nextTotal,
          issuedBy: verifiedByStaff,
        })
        .returning();

      await dispatchNotification({
        userId: donor.userId,
        title: 'Digital Donation Certificate Issued',
        message: `Thank you for donating ${componentType}. Certificate ${certCode} is ready in your profile.`,
        type: 'verification',
        relatedEntityId: certCode,
      });

      res.status(201).json({ donation: hist, certificate: cert });
    } catch (err) {
      console.error('Log donation error:', err);
      res.status(500).json({ error: 'Failed to log donation.' });
    }
  }
);

// QR Donor Identity Verification (Never leaks phone/email/address publicly)
router.get('/verify-qr/:token', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const token = sanitizeText(req.params.token, 80);
    const qrRows = await db
      .select()
      .from(qrIdentities)
      .where(eq(qrIdentities.verificationToken, token))
      .limit(1);

    if (!qrRows[0] || !qrRows[0].isActive) {
      return res.status(404).json({ error: 'QR verification token not found or inactive.' });
    }

    const donorRows = await db
      .select({
        donor: donors,
        fullName: users.fullName,
      })
      .from(donors)
      .innerJoin(users, eq(donors.userId, users.id))
      .where(eq(donors.id, qrRows[0].donorId))
      .limit(1);

    if (!donorRows[0]) return res.status(404).json({ error: 'Donor record missing.' });

    const { donor, fullName } = donorRows[0];
    const isStaff =
      req.authUser && ['hospital', 'blood_bank', 'admin'].includes(req.authUser.role);

    const historyRows = isStaff
      ? await db
          .select({
            id: donationHistory.id,
            componentType: donationHistory.componentType,
            donationDate: donationHistory.donationDate,
            verifiedByStaff: donationHistory.verifiedByStaff,
          })
          .from(donationHistory)
          .where(eq(donationHistory.donorId, donor.id))
      : [];

    await db
      .update(qrIdentities)
      .set({ lastVerifiedAt: new Date() })
      .where(eq(qrIdentities.id, qrRows[0].id));

    res.json({
      verifiedIdentity: {
        donorCode: `LL-DONOR-${String(donor.id).padStart(4, '0')}`,
        bloodGroup: donor.bloodGroup,
        isVerified: donor.isVerified,
        medicalEligibilityStatus: donor.medicalEligibilityStatus,
        badgeTier: donor.badgeTier,
        city: donor.city,
        state: donor.state,
        verifiedAt: new Date().toISOString(),
        // Sensitive fields only shown to authenticated medical/admin personnel
        authorizedStaffView: isStaff
          ? {
              donorName: fullName,
              totalDonations: donor.totalDonations,
              lastDonationDate: donor.lastDonationDate,
              history: historyRows,
            }
          : null,
      },
    });
  } catch (err) {
    console.error('QR verify error:', err);
    res.status(500).json({ error: 'QR verification failed.' });
  }
});

// Rare Blood Group Network
router.get('/rare-donors', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select({
        rare: rareDonorProfiles,
        donor: donors,
        fullName: users.fullName,
      })
      .from(rareDonorProfiles)
      .innerJoin(donors, eq(rareDonorProfiles.donorId, donors.id))
      .innerJoin(users, eq(donors.userId, users.id));

    const isStaff =
      req.authUser && ['hospital', 'blood_bank', 'admin'].includes(req.authUser.role);

    res.json({
      rareDonors: rows.map((r) => ({
        id: r.rare.id,
        donorId: r.donor.id,
        donorHandle: `Rare Donor #LL-R${String(r.donor.id).padStart(3, '0')}`,
        displayName: isStaff ? r.fullName : `${r.fullName.split(' ')[0]} (Protected)`,
        bloodGroup: r.donor.bloodGroup,
        rarePhenotype: r.rare.rarePhenotype,
        city: r.donor.city,
        state: r.donor.state,
        isAvailable: r.donor.isAvailable,
        verifiedByAdmin: r.rare.verifiedByAdmin,
        emergencyOptIn: r.rare.emergencyOptIn,
        registryNotes: r.rare.registryNotes,
      })),
    });
  } catch (err) {
    console.error('Rare donors list error:', err);
    res.status(500).json({ error: 'Failed to load rare blood directory.' });
  }
});

router.post('/rare-donors/register', requireAuth, async (req: AuthRequest, res) => {
  try {
    const donorRows = await db
      .select()
      .from(donors)
      .where(eq(donors.userId, req.authUser!.id))
      .limit(1);
    if (!donorRows[0]) {
      return res.status(403).json({ error: 'Only registered donors can join the rare network.' });
    }
    const rarePhenotype =
      sanitizeText(req.body?.rarePhenotype, 100) || `${donorRows[0].bloodGroup} Rare Registry`;
    const registryNotes = sanitizeText(req.body?.registryNotes, 250);

    const [upserted] = await db
      .insert(rareDonorProfiles)
      .values({
        donorId: donorRows[0].id,
        rarePhenotype,
        registryNotes,
        emergencyOptIn: req.body?.emergencyOptIn !== false,
        verifiedByAdmin: false,
      })
      .onConflictDoUpdate({
        target: rareDonorProfiles.donorId,
        set: { rarePhenotype, registryNotes, emergencyOptIn: req.body?.emergencyOptIn !== false },
      })
      .returning();

    res.status(201).json({ rareProfile: upserted });
  } catch (err) {
    console.error('Rare donor enroll error:', err);
    res.status(500).json({ error: 'Failed to register rare donor profile.' });
  }
});

// Donation Camps & Appointments
router.get('/camps', async (_req, res) => {
  try {
    const camps = await db.select().from(donationCamps).orderBy(desc(donationCamps.createdAt));
    res.json({ camps });
  } catch (err) {
    console.error('List camps error:', err);
    res.status(500).json({ error: 'Failed to fetch donation camps.' });
  }
});

router.post(
  '/camps',
  requireAuth,
  requireRole('blood_bank', 'hospital', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const title = sanitizeText(req.body?.title, 150);
      const description = sanitizeText(req.body?.description, 400);
      const city = sanitizeText(req.body?.city, 80);
      const state = sanitizeText(req.body?.state, 80) || 'Karnataka';
      const venueAddress = sanitizeText(req.body?.venueAddress, 250);
      const startTime = sanitizeText(req.body?.startTime, 40);
      const endTime = sanitizeText(req.body?.endTime, 40);
      const totalSlots = Math.min(Math.max(Number(req.body?.totalSlots) || 50, 10), 500);
      const latitude = Number(req.body?.latitude) || 12.9716;
      const longitude = Number(req.body?.longitude) || 77.5946;

      if (!title || !city || !venueAddress || !startTime || !endTime) {
        return res.status(400).json({ error: 'Camp title, city, venue, and schedule are required.' });
      }

      const [created] = await db
        .insert(donationCamps)
        .values({
          organizerUserId: req.authUser!.id,
          title,
          description: description || 'Voluntary blood donation camp.',
          city,
          state,
          venueAddress,
          latitude,
          longitude,
          startTime,
          endTime,
          totalSlots,
          bookedSlots: 0,
          status: 'upcoming',
        })
        .returning();

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'DONATION_CAMP_CREATED',
        entityType: 'donation_camps',
        entityId: created.id,
        details: { title, city, totalSlots },
        ipAddress: req.ip,
      });

      res.status(201).json({ camp: created });
    } catch (err) {
      console.error('Create camp error:', err);
      res.status(500).json({ error: 'Failed to create donation camp.' });
    }
  }
);

router.post('/camps/:id/book', requireAuth, async (req: AuthRequest, res) => {
  try {
    const campId = Number(req.params.id);
    const campRows = await db
      .select()
      .from(donationCamps)
      .where(eq(donationCamps.id, campId))
      .limit(1);
    if (!campRows[0]) return res.status(404).json({ error: 'Donation camp not found.' });

    const camp = campRows[0];
    if (camp.bookedSlots >= camp.totalSlots) {
      return res.status(400).json({ error: 'All slots for this camp are currently booked.' });
    }

    const appointmentType =
      req.body?.appointmentType === 'volunteer' ? 'volunteer' : 'donation_slot';
    const donorRows = await db
      .select()
      .from(donors)
      .where(eq(donors.userId, req.authUser!.id))
      .limit(1);

    const [appt] = await db
      .insert(appointments)
      .values({
        userId: req.authUser!.id,
        donorId: donorRows[0]?.id ?? null,
        campId: camp.id,
        appointmentType,
        scheduledAt: sanitizeText(req.body?.scheduledAt, 40) || camp.startTime,
        status: 'booked',
        notes: sanitizeText(req.body?.notes, 200) || null,
      })
      .returning();

    await db
      .update(donationCamps)
      .set({ bookedSlots: camp.bookedSlots + 1 })
      .where(eq(donationCamps.id, camp.id));

    await dispatchNotification({
      userId: req.authUser!.id,
      title: `Camp Booking Confirmed: ${camp.title}`,
      message: `Your ${appointmentType === 'volunteer' ? 'volunteer' : 'donation'} slot at ${camp.venueAddress} is booked.`,
      type: 'appointment',
      relatedEntityId: String(camp.id),
    });

    res.status(201).json({ appointment: appt });
  } catch (err) {
    console.error('Book camp error:', err);
    res.status(500).json({ error: 'Failed to book camp slot.' });
  }
});

// Notifications
router.get('/notifications', requireAuth, async (req: AuthRequest, res) => {
  try {
    const rows = await db
      .select()
      .from(notifications)
      .where(eq(notifications.userId, req.authUser!.id))
      .orderBy(desc(notifications.createdAt));

    res.json({
      notifications: rows,
      channelStatus: getChannelIntegrationStatus(),
    });
  } catch (err) {
    console.error('Notifications fetch error:', err);
    res.status(500).json({ error: 'Failed to load notifications.' });
  }
});

router.patch('/notifications/:id/read', requireAuth, async (req: AuthRequest, res) => {
  try {
    const id = Number(req.params.id);
    const existing = await db
      .select()
      .from(notifications)
      .where(eq(notifications.id, id))
      .limit(1);
    if (!existing[0] || existing[0].userId !== req.authUser!.id) {
      return res.status(404).json({ error: 'Notification not found.' });
    }
    const [updated] = await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.id, id))
      .returning();
    res.json({ notification: updated });
  } catch (err) {
    console.error('Read notification error:', err);
    res.status(500).json({ error: 'Failed to update notification.' });
  }
});

router.post('/notifications/read-all', requireAuth, async (req: AuthRequest, res) => {
  try {
    await db
      .update(notifications)
      .set({ isRead: true })
      .where(eq(notifications.userId, req.authUser!.id));
    res.json({ ok: true });
  } catch (err) {
    console.error('Read all notifications error:', err);
    res.status(500).json({ error: 'Failed to mark notifications read.' });
  }
});

// Predictive Analytics (Database-driven aggregates + clearly labeled estimates)
router.get('/analytics', async (_req, res) => {
  try {
    const [inventoryRows, requestRows, donorRows] = await Promise.all([
      db.select().from(bloodInventory),
      db.select().from(emergencyRequests),
      db.select().from(donors),
    ]);

    const supplyVsDemand = BLOOD_GROUPS.map((group) => {
      const supplyUnits = inventoryRows
        .filter((i) => i.bloodGroup === group && i.status !== 'expired' && i.status !== 'transferred')
        .reduce((sum, i) => sum + i.unitsAvailable, 0);
      const requestedUnits = requestRows
        .filter((r) => r.requiredBloodGroup === group)
        .reduce((sum, r) => sum + r.unitsRequired, 0);
      const estimated30DayDemand = Math.max(4, Math.round(requestedUnits * 2.4 + supplyUnits * 0.35));

      return {
        bloodGroup: group,
        supplyUnits,
        requestedUnits,
        estimated30DayDemand,
        shortageRisk: supplyUnits < estimated30DayDemand * 0.6 ? 'High' : supplyUnits < 12 ? 'Moderate' : 'Healthy',
      };
    });

    const cityMap = new Map<string, { city: string; requests: number; units: number }>();
    for (const r of requestRows) {
      const curr = cityMap.get(r.hospitalCity) ?? { city: r.hospitalCity, requests: 0, units: 0 };
      curr.requests += 1;
      curr.units += r.unitsRequired;
      cityMap.set(r.hospitalCity, curr);
    }

    const componentBreakdown = [
      'Whole Blood',
      'Red Blood Cells',
      'Plasma',
      'Platelets',
      'Cryoprecipitate',
    ].map((comp) => ({
      component: comp,
      units: inventoryRows
        .filter((i) => i.componentType === comp && i.status !== 'expired')
        .reduce((acc, i) => acc + i.unitsAvailable, 0),
    }));

    const expiringSoon = inventoryRows.filter(
      (i) => i.status === 'expiring_soon' || i.status === 'low'
    );

    res.json({
      disclaimer:
        'Demand forecasts and replenishment insights are statistical estimates derived from current database request and inventory history, not guaranteed future availability.',
      supplyVsDemand,
      regionalDemand: Array.from(cityMap.values()),
      componentBreakdown,
      shortageAlerts: expiringSoon,
      donorDistribution: BLOOD_GROUPS.map((g) => ({
        bloodGroup: g,
        donors: donorRows.filter((d) => d.bloodGroup === g).length,
      })),
    });
  } catch (err) {
    console.error('Analytics error:', err);
    res.status(500).json({ error: 'Failed to generate analytics.' });
  }
});

// LifeLink AI Assistant Chatbot (Server-side Gemini 4 Hydrogen)
router.get('/ai/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const sessionId = sanitizeText(req.query.sessionId, 80) || 'default';
    const rows = await db
      .select()
      .from(chatHistory)
      .where(eq(chatHistory.sessionId, sessionId))
      .orderBy(chatHistory.createdAt);
    res.json({ messages: rows });
  } catch (err) {
    console.error('Chat history error:', err);
    res.status(500).json({ error: 'Unable to load chat history.' });
  }
});

router.post('/ai/chat', optionalAuth, async (req: AuthRequest, res) => {
  try {
    if (!checkRateLimit(`chat:${req.authUser?.id ?? req.ip}`, 20, 60_000)) {
      return res.status(429).json({ error: 'Too many chat requests. Please pause briefly.' });
    }
    const message = sanitizeText(req.body?.message, 1000);
    const sessionId = sanitizeText(req.body?.sessionId, 80) || `sess-${Date.now()}`;
    const language = sanitizeText(req.body?.language, 10) || 'en';
    if (!message) return res.status(400).json({ error: 'Message cannot be empty.' });

    const [invRows, bankRows, campRows, historyRows] = await Promise.all([
      db.select().from(bloodInventory),
      db.select().from(bloodBanks),
      db.select().from(donationCamps),
      db
        .select()
        .from(chatHistory)
        .where(eq(chatHistory.sessionId, sessionId))
        .orderBy(chatHistory.createdAt),
    ]);

    const stockSummary = BLOOD_GROUPS.map((g) => {
      const units = invRows
        .filter((i) => i.bloodGroup === g && i.status !== 'expired')
        .reduce((a, b) => a + b.unitsAvailable, 0);
      return `${g}: ${units} units`;
    }).join(', ');

    const contextSummary = `Blood stock across ${bankRows.length} verified banks -> ${stockSummary}.
Banks: ${bankRows.map((b) => `${b.name} (${b.city}, ${b.operatingHours})`).join('; ')}.
Upcoming Camps: ${campRows.map((c) => `${c.title} in ${c.city} (${c.totalSlots - c.bookedSlots} slots left)`).join('; ')}.`;

    await db.insert(chatHistory).values({
      userId: req.authUser?.id ?? null,
      sessionId,
      role: 'user',
      message,
    });

    const result = await askLifeLinkAssistant({
      message,
      history: historyRows.map((h) => ({
        role: h.role === 'assistant' ? 'assistant' : 'user',
        message: h.message,
      })),
      liveContextSummary: contextSummary,
      language,
    });

    await db.insert(chatHistory).values({
      userId: req.authUser?.id ?? null,
      sessionId,
      role: 'assistant',
      message: result.reply,
    });

    res.json({ reply: result.reply, sessionId, aiPowered: result.aiPowered });
  } catch (err: any) {
    console.error('AI Chat error:', err);
    res.status(500).json({
      error: err.message || 'LifeLink Assistant is temporarily unavailable.',
    });
  }
});

// Hospital Dashboard & Staff
router.get(
  '/hospital/overview',
  requireAuth,
  requireRole('hospital', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const hospRows = await db
        .select()
        .from(hospitals)
        .where(eq(hospitals.userId, req.authUser!.id))
        .limit(1);
      const allHosp = hospRows[0] ? hospRows : await db.select().from(hospitals).limit(1);
      const [banks, requests] = await Promise.all([
        db.select().from(bloodBanks),
        db.select().from(emergencyRequests).orderBy(desc(emergencyRequests.createdAt)),
      ]);
      res.json({
        hospital: allHosp[0] ?? null,
        bloodBanks: banks,
        requests,
      });
    } catch (err) {
      console.error('Hospital overview error:', err);
      res.status(500).json({ error: 'Unable to load hospital workspace.' });
    }
  }
);

router.post(
  '/hospital/staff',
  requireAuth,
  requireRole('hospital', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const hospRows = await db
        .select()
        .from(hospitals)
        .where(eq(hospitals.userId, req.authUser!.id))
        .limit(1);
      if (!hospRows[0]) return res.status(404).json({ error: 'Hospital record not found.' });

      const name = sanitizeText(req.body?.name, 100);
      const role = sanitizeText(req.body?.role, 80);
      const email = sanitizeText(req.body?.email, 120);
      if (!name || !role || !email) {
        return res.status(400).json({ error: 'Staff name, role, and email required.' });
      }

      const nextStaff = [...(hospRows[0].authorizedStaff || []), { name, role, email, active: true }];
      const [updated] = await db
        .update(hospitals)
        .set({ authorizedStaff: nextStaff })
        .where(eq(hospitals.id, hospRows[0].id))
        .returning();

      res.json({ hospital: updated });
    } catch (err) {
      console.error('Add staff error:', err);
      res.status(500).json({ error: 'Failed to add authorized staff member.' });
    }
  }
);

// Admin Governance Endpoints
router.get('/admin/overview', requireAuth, requireRole('admin'), async (_req, res) => {
  try {
    const [allUsers, allDonors, allHospitals, allBanks, allRequests, allLogs, allInventory] =
      await Promise.all([
        db
          .select({
            id: users.id,
            email: users.email,
            fullName: users.fullName,
            role: users.role,
            emailVerified: users.emailVerified,
            isActive: users.isActive,
            createdAt: users.createdAt,
          })
          .from(users)
          .orderBy(desc(users.createdAt)),
        db
          .select({
            donor: donors,
            fullName: users.fullName,
            email: users.email,
          })
          .from(donors)
          .innerJoin(users, eq(donors.userId, users.id)),
        db.select().from(hospitals),
        db.select().from(bloodBanks),
        db.select().from(emergencyRequests).orderBy(desc(emergencyRequests.createdAt)),
        db.select().from(auditLogs).orderBy(desc(auditLogs.createdAt)).limit(50),
        db.select().from(bloodInventory),
      ]);

    res.json({
      metrics: {
        totalUsers: allUsers.length,
        totalDonors: allDonors.length,
        verifiedDonors: allDonors.filter((d) => d.donor.isVerified).length,
        registeredHospitals: allHospitals.length,
        registeredBloodBanks: allBanks.length,
        activeRequests: allRequests.filter((r) => !['Fulfilled', 'Cancelled'].includes(r.status)).length,
        completedRequests: allRequests.filter((r) => r.status === 'Fulfilled').length,
        totalInventoryUnits: allInventory
          .filter((i) => i.status !== 'expired')
          .reduce((a, b) => a + b.unitsAvailable, 0),
      },
      users: allUsers,
      donors: allDonors.map((d) => ({ ...d.donor, fullName: d.fullName, email: d.email })),
      hospitals: allHospitals,
      bloodBanks: allBanks,
      requests: allRequests,
      auditLogs: allLogs,
      channelStatus: getChannelIntegrationStatus(),
    });
  } catch (err) {
    console.error('Admin overview error:', err);
    res.status(500).json({ error: 'Unable to load admin console.' });
  }
});

router.patch(
  '/admin/verify/:entityType/:id',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const entityType = req.params.entityType;
      const id = Number(req.params.id);
      const isVerified = Boolean(req.body?.isVerified);

      if (entityType === 'donor') {
        const [updated] = await db
          .update(donors)
          .set({ isVerified, updatedAt: new Date() })
          .where(eq(donors.id, id))
          .returning();
        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: isVerified ? 'DONOR_VERIFIED' : 'DONOR_UNVERIFIED',
          entityType: 'donors',
          entityId: id,
          ipAddress: req.ip,
        });
        return res.json({ updated });
      }
      if (entityType === 'hospital') {
        const [updated] = await db
          .update(hospitals)
          .set({ isVerified })
          .where(eq(hospitals.id, id))
          .returning();
        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: isVerified ? 'HOSPITAL_VERIFIED' : 'HOSPITAL_UNVERIFIED',
          entityType: 'hospitals',
          entityId: id,
          ipAddress: req.ip,
        });
        return res.json({ updated });
      }
      if (entityType === 'blood_bank') {
        const [updated] = await db
          .update(bloodBanks)
          .set({ isVerified })
          .where(eq(bloodBanks.id, id))
          .returning();
        await recordAuditLog({
          actorUserId: req.authUser!.id,
          actorEmail: req.authUser!.email,
          action: isVerified ? 'BLOOD_BANK_VERIFIED' : 'BLOOD_BANK_UNVERIFIED',
          entityType: 'blood_banks',
          entityId: id,
          ipAddress: req.ip,
        });
        return res.json({ updated });
      }
      res.status(400).json({ error: 'Unsupported verification entity type.' });
    } catch (err) {
      console.error('Admin verify error:', err);
      res.status(500).json({ error: 'Verification update failed.' });
    }
  }
);

router.patch(
  '/admin/users/:id/status',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const isActive = Boolean(req.body?.isActive);
      const [updated] = await db
        .update(users)
        .set({ isActive })
        .where(eq(users.id, id))
        .returning({ id: users.id, email: users.email, isActive: users.isActive });

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: isActive ? 'USER_ACTIVATED' : 'USER_SUSPENDED',
        entityType: 'users',
        entityId: id,
        ipAddress: req.ip,
      });

      res.json({ user: updated });
    } catch (err) {
      console.error('Admin user status error:', err);
      res.status(500).json({ error: 'Failed to update user status.' });
    }
  }
);

router.patch(
  '/admin/sos/:id/flag',
  requireAuth,
  requireRole('admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const isFlaggedSuspicious = Boolean(req.body?.isFlaggedSuspicious);
      const flagReason = sanitizeText(req.body?.flagReason, 200);
      const [updated] = await db
        .update(emergencyRequests)
        .set({ isFlaggedSuspicious, flagReason: flagReason || null, updatedAt: new Date() })
        .where(eq(emergencyRequests.id, id))
        .returning();

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: isFlaggedSuspicious ? 'SOS_FLAGGED_SUSPICIOUS' : 'SOS_FLAG_CLEARED',
        entityType: 'emergency_requests',
        entityId: id,
        details: { flagReason },
        ipAddress: req.ip,
      });

      res.json({ request: updated });
    } catch (err) {
      console.error('Flag SOS error:', err);
      res.status(500).json({ error: 'Failed to update SOS flag.' });
    }
  }
);

export default router;
