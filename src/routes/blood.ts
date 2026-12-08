import { Router } from 'express';
import { desc, eq } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  bloodBanks,
  bloodInventory,
  donationCamps,
  donors,
  emergencyRequests,
  hospitals,
  inventoryTransfers,
  users,
} from '../db/schema.ts';
import {
  BLOOD_GROUPS,
  getCompatibleDonorGroups,
  haversineKm,
  isCompatible,
  meetsStandardInterval,
} from '../lib/compatibility.ts';
import { sanitizeText } from '../lib/security.ts';
import { AuthRequest, optionalAuth, requireAuth, requireRole } from '../middleware/auth.ts';
import { generateSmartMatchAdvice } from '../services/gemini.ts';
import { dispatchNotification, recordAuditLog } from '../services/notifications.ts';

const router = Router();

function computeInventoryStatus(units: number, expiryDate: string): string {
  const now = new Date();
  const exp = new Date(expiryDate);
  if (!Number.isNaN(exp.getTime())) {
    const diffDays = (exp.getTime() - now.getTime()) / (1000 * 60 * 60 * 24);
    if (diffDays <= 0) return 'expired';
    if (diffDays <= 7) return 'expiring_soon';
  }
  if (units <= 0) return 'expired';
  if (units <= 5) return 'low';
  return 'available';
}

router.get('/public/summary', async (_req, res) => {
  try {
    const [allDonors, allBanks, allHospitals, allInventory, allRequests, allCamps] = await Promise.all([
      db.select().from(donors),
      db.select().from(bloodBanks),
      db.select().from(hospitals),
      db.select().from(bloodInventory),
      db.select().from(emergencyRequests),
      db.select().from(donationCamps),
    ]);

    const activeInventory = allInventory.filter(
      (i) => i.status !== 'expired' && i.status !== 'transferred' && i.unitsAvailable > 0
    );

    const unitsByGroup = BLOOD_GROUPS.map((group) => {
      const groupRows = activeInventory.filter((i) => i.bloodGroup === group);
      const totalUnits = groupRows.reduce((acc, r) => acc + r.unitsAvailable, 0);
      return {
        bloodGroup: group,
        totalUnits,
        batches: groupRows.length,
        status: totalUnits === 0 ? 'Critical' : totalUnits < 8 ? 'Low' : 'Available',
      };
    });

    res.json({
      stats: {
        totalDonors: allDonors.length,
        verifiedDonors: allDonors.filter((d) => d.isVerified).length,
        availableDonors: allDonors.filter((d) => d.isAvailable).length,
        registeredBloodBanks: allBanks.length,
        registeredHospitals: allHospitals.length,
        activeEmergencyRequests: allRequests.filter(
          (r) => !['Fulfilled', 'Cancelled'].includes(r.status)
        ).length,
        fulfilledRequests: allRequests.filter((r) => r.status === 'Fulfilled').length,
        totalUnitsAvailable: activeInventory.reduce((acc, r) => acc + r.unitsAvailable, 0),
        upcomingCamps: allCamps.filter((c) => c.status === 'upcoming' || c.status === 'active').length,
      },
      unitsByGroup,
      featuredBanks: allBanks.slice(0, 6).map((b) => ({
        id: b.id,
        name: b.name,
        city: b.city,
        state: b.state,
        address: b.address,
        phone: b.phone,
        operatingHours: b.operatingHours,
        latitude: b.latitude,
        longitude: b.longitude,
        isVerified: b.isVerified,
      })),
      featuredCamps: allCamps.slice(0, 3),
    });
  } catch (err) {
    console.error('Public summary error:', err);
    res.status(500).json({ error: 'Unable to load platform summary.' });
  }
});

router.get('/search', optionalAuth, async (req: AuthRequest, res) => {
  try {
    const bloodGroup = sanitizeText(req.query.bloodGroup, 10) || 'O-';
    const component = sanitizeText(req.query.component, 40) || 'Red Blood Cells';
    const city = sanitizeText(req.query.city, 80);
    const state = sanitizeText(req.query.state, 80);
    const radiusKm = Math.min(Math.max(Number(req.query.radiusKm) || 50, 5), 500);
    const verifiedOnly = req.query.verifiedOnly === 'true';
    const availableOnly = req.query.availableOnly !== 'false';
    const searchLat = req.query.lat ? Number(req.query.lat) : 12.9716;
    const searchLng = req.query.lng ? Number(req.query.lng) : 77.5946;

    const compatibleGroups = getCompatibleDonorGroups(bloodGroup, component);

    const [donorRows, bankRows, inventoryRows] = await Promise.all([
      db
        .select({
          donor: donors,
          userFullName: users.fullName,
        })
        .from(donors)
        .innerJoin(users, eq(donors.userId, users.id)),
      db.select().from(bloodBanks),
      db.select().from(bloodInventory),
    ]);

    const matchedDonors = donorRows
      .filter(({ donor }) => {
        if (!compatibleGroups.includes(donor.bloodGroup as any)) return false;
        if (verifiedOnly && !donor.isVerified) return false;
        if (availableOnly && !donor.isAvailable) return false;
        if (city && !donor.city.toLowerCase().includes(city.toLowerCase())) return false;
        if (state && !donor.state.toLowerCase().includes(state.toLowerCase())) return false;
        const dist = haversineKm(searchLat, searchLng, donor.latitude, donor.longitude);
        if (dist !== null && dist > radiusKm) return false;
        return true;
      })
      .map(({ donor, userFullName }) => {
        const dist = haversineKm(searchLat, searchLng, donor.latitude, donor.longitude);
        const intervalReady = meetsStandardInterval(donor.lastDonationDate, 90);
        // Privacy protection: jitter public coordinates (~0.8 km) and hide exact residential street & phone
        const jitterLat = donor.latitude ? Math.round(donor.latitude * 100) / 100 : null;
        const jitterLng = donor.longitude ? Math.round(donor.longitude * 100) / 100 : null;
        const score =
          (donor.bloodGroup === bloodGroup ? 40 : 25) +
          (donor.isVerified ? 25 : 0) +
          (intervalReady ? 20 : 0) +
          (dist !== null ? Math.max(0, 15 - dist * 0.3) : 5);

        return {
          id: donor.id,
          donorHandle: `Donor #LL-${String(donor.id).padStart(4, '0')}`,
          displayName: req.authUser && ['hospital', 'blood_bank', 'admin'].includes(req.authUser.role)
            ? userFullName
            : `${userFullName.split(' ')[0]} ${userFullName.split(' ')[1]?.[0] ?? ''}.`.trim(),
          bloodGroup: donor.bloodGroup,
          city: donor.city,
          state: donor.state,
          approximateLat: donor.privacyShowOnMap ? jitterLat : null,
          approximateLng: donor.privacyShowOnMap ? jitterLng : null,
          distanceKm: dist,
          isAvailable: donor.isAvailable,
          isVerified: donor.isVerified,
          intervalReady,
          medicalEligibilityStatus: donor.medicalEligibilityStatus,
          lastUpdated: donor.updatedAt,
          totalDonations: donor.totalDonations,
          badgeTier: donor.badgeTier,
          suitabilityScore: Math.round(score),
        };
      })
      .sort((a, b) => b.suitabilityScore - a.suitabilityScore);

    const matchedBanks = bankRows
      .filter((bank) => {
        if (city && !bank.city.toLowerCase().includes(city.toLowerCase())) return false;
        if (state && !bank.state.toLowerCase().includes(state.toLowerCase())) return false;
        const dist = haversineKm(searchLat, searchLng, bank.latitude, bank.longitude);
        if (dist !== null && dist > radiusKm) return false;
        return true;
      })
      .map((bank) => {
        const dist = haversineKm(searchLat, searchLng, bank.latitude, bank.longitude);
        const stock = inventoryRows.filter(
          (inv) =>
            inv.bloodBankId === bank.id &&
            inv.status !== 'expired' &&
            inv.status !== 'transferred' &&
            inv.unitsAvailable > 0 &&
            inv.componentType === component &&
            isCompatible(inv.bloodGroup, bloodGroup, component)
        );
        const compatibleUnits = stock.reduce((sum, s) => sum + s.unitsAvailable, 0);
        return {
          id: bank.id,
          name: bank.name,
          licenseNumber: bank.licenseNumber,
          city: bank.city,
          state: bank.state,
          address: bank.address,
          phone: bank.phone,
          operatingHours: bank.operatingHours,
          latitude: bank.latitude,
          longitude: bank.longitude,
          distanceKm: dist,
          isVerified: bank.isVerified,
          compatibleUnits,
          matchingBatches: stock.map((s) => ({
            id: s.id,
            bloodGroup: s.bloodGroup,
            componentType: s.componentType,
            unitsAvailable: s.unitsAvailable,
            expiryDate: s.expiryDate,
            status: s.status,
          })),
        };
      })
      .filter((b) => b.compatibleUnits > 0 || !req.query.onlyStocked)
      .sort((a, b) => (a.distanceKm ?? 999) - (b.distanceKm ?? 999));

    res.json({
      query: { bloodGroup, component, compatibleGroups, city, radiusKm },
      donors: matchedDonors,
      bloodBanks: matchedBanks,
    });
  } catch (err) {
    console.error('Search error:', err);
    res.status(500).json({ error: 'Blood availability search failed.' });
  }
});

router.post('/ai/match', async (req, res) => {
  try {
    const bloodGroup = sanitizeText(req.body?.bloodGroup, 10) || 'O-';
    const component = sanitizeText(req.body?.component, 40) || 'Red Blood Cells';
    const city = sanitizeText(req.body?.city, 80) || 'Bengaluru';
    const radiusKm = Math.min(Math.max(Number(req.body?.radiusKm) || 15, 5), 300);
    const emergencyLevel = sanitizeText(req.body?.emergencyLevel, 20) || 'High';
    const lat = typeof req.body?.lat === 'number' ? req.body.lat : 12.9716;
    const lng = typeof req.body?.lng === 'number' ? req.body.lng : 77.5946;

    const compatibleGroups = getCompatibleDonorGroups(bloodGroup, component);
    const [allDonors, allBanks, allInventory] = await Promise.all([
      db.select().from(donors),
      db.select().from(bloodBanks),
      db.select().from(bloodInventory),
    ]);

    const candidateDonors = allDonors.filter((d) => {
      if (!d.isAvailable) return false;
      if (!compatibleGroups.includes(d.bloodGroup as any)) return false;
      if (!meetsStandardInterval(d.lastDonationDate, 90)) return false;
      const dist = haversineKm(lat, lng, d.latitude, d.longitude);
      return dist === null || dist <= radiusKm;
    });

    const distances = candidateDonors
      .map((d) => haversineKm(lat, lng, d.latitude, d.longitude))
      .filter((d): d is number => d !== null);

    const matchingBanks = allBanks.filter((b) => {
      const dist = haversineKm(lat, lng, b.latitude, b.longitude);
      return dist === null || dist <= Math.max(radiusKm, 50);
    });

    const bankIds = new Set(matchingBanks.map((b) => b.id));
    const totalAvailableUnits = allInventory
      .filter(
        (inv) =>
          bankIds.has(inv.bloodBankId) &&
          inv.status !== 'expired' &&
          inv.status !== 'transferred' &&
          inv.componentType === component &&
          isCompatible(inv.bloodGroup, bloodGroup, component)
      )
      .reduce((acc, i) => acc + i.unitsAvailable, 0);

    const advice = await generateSmartMatchAdvice({
      bloodGroup,
      component,
      city,
      radiusKm,
      matchedDonorCount: candidateDonors.length,
      verifiedDonorCount: candidateDonors.filter((d) => d.isVerified).length,
      closestDonorKm: distances.length ? Math.min(...distances) : null,
      matchingBankCount: matchingBanks.length,
      totalAvailableUnits,
      emergencyLevel,
    });

    res.json({ advice, compatibleGroups });
  } catch (err) {
    console.error('AI match error:', err);
    res.status(500).json({ error: 'Unable to compute smart donor match.' });
  }
});

router.get('/inventory', optionalAuth, async (req, res) => {
  try {
    const bankIdFilter = req.query.bloodBankId ? Number(req.query.bloodBankId) : null;
    const rows = await db
      .select({
        item: bloodInventory,
        bankName: bloodBanks.name,
        bankCity: bloodBanks.city,
        bankState: bloodBanks.state,
      })
      .from(bloodInventory)
      .innerJoin(bloodBanks, eq(bloodInventory.bloodBankId, bloodBanks.id))
      .orderBy(desc(bloodInventory.updatedAt));

    const filtered = bankIdFilter ? rows.filter((r) => r.item.bloodBankId === bankIdFilter) : rows;
    res.json({
      inventory: filtered.map((r) => ({
        ...r.item,
        status: computeInventoryStatus(r.item.unitsAvailable, r.item.expiryDate),
        bloodBankName: r.bankName,
        city: r.bankCity,
        state: r.bankState,
      })),
    });
  } catch (err) {
    console.error('Inventory list error:', err);
    res.status(500).json({ error: 'Failed to load blood inventory.' });
  }
});

router.post(
  '/inventory',
  requireAuth,
  requireRole('blood_bank', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      let bloodBankId = req.body?.bloodBankId ? Number(req.body.bloodBankId) : null;
      if (req.authUser!.role === 'blood_bank') {
        const ownBanks = await db
          .select()
          .from(bloodBanks)
          .where(eq(bloodBanks.userId, req.authUser!.id))
          .limit(1);
        if (!ownBanks[0]) {
          return res.status(400).json({ error: 'No blood bank profile linked to this account.' });
        }
        bloodBankId = ownBanks[0].id;
      }

      if (!bloodBankId) {
        const firstBank = await db.select().from(bloodBanks).limit(1);
        bloodBankId = firstBank[0]?.id ?? null;
      }
      if (!bloodBankId) {
        return res.status(400).json({ error: 'Target blood bank is required.' });
      }

      const bloodGroup = sanitizeText(req.body?.bloodGroup, 10);
      const componentType = sanitizeText(req.body?.componentType, 40);
      const unitsAvailable = Math.max(0, Number(req.body?.unitsAvailable) || 0);
      const collectionDate = sanitizeText(req.body?.collectionDate, 20);
      const expiryDate = sanitizeText(req.body?.expiryDate, 20);
      const batchCode =
        sanitizeText(req.body?.batchCode, 40) || `LL-${Date.now().toString().slice(-6)}`;

      if (!BLOOD_GROUPS.includes(bloodGroup as any) || !componentType || !collectionDate || !expiryDate) {
        return res.status(400).json({ error: 'Valid blood group, component, and dates required.' });
      }

      const status = computeInventoryStatus(unitsAvailable, expiryDate);
      const [inserted] = await db
        .insert(bloodInventory)
        .values({
          bloodBankId,
          batchCode,
          bloodGroup,
          componentType,
          unitsAvailable,
          collectionDate,
          expiryDate,
          status,
          updatedByUserId: req.authUser!.id,
          notes: sanitizeText(req.body?.notes, 200) || null,
        })
        .returning();

      if (status === 'low' || status === 'expiring_soon') {
        await dispatchNotification({
          userId: req.authUser!.id,
          title: `Inventory Alert: ${bloodGroup} ${componentType}`,
          message: `Batch ${batchCode} logged with status "${status}" (${unitsAvailable} units).`,
          type: 'low_stock',
          relatedEntityId: batchCode,
        });
      }

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'INVENTORY_ADDED',
        entityType: 'blood_inventory',
        entityId: inserted.id,
        details: { batchCode, bloodGroup, componentType, unitsAvailable },
        ipAddress: req.ip,
      });

      res.status(201).json({ item: inserted });
    } catch (err) {
      console.error('Create inventory error:', err);
      res.status(500).json({ error: 'Failed to add inventory batch.' });
    }
  }
);

router.patch(
  '/inventory/:id',
  requireAuth,
  requireRole('blood_bank', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db.select().from(bloodInventory).where(eq(bloodInventory.id, id)).limit(1);
      if (!existing[0]) return res.status(404).json({ error: 'Inventory batch not found.' });

      if (req.authUser!.role === 'blood_bank') {
        const ownBanks = await db
          .select()
          .from(bloodBanks)
          .where(eq(bloodBanks.userId, req.authUser!.id))
          .limit(1);
        if (!ownBanks[0] || ownBanks[0].id !== existing[0].bloodBankId) {
          return res.status(403).json({ error: 'You may only update your own blood bank stock.' });
        }
      }

      const unitsAvailable =
        req.body?.unitsAvailable !== undefined
          ? Math.max(0, Number(req.body.unitsAvailable))
          : existing[0].unitsAvailable;
      const expiryDate = sanitizeText(req.body?.expiryDate, 20) || existing[0].expiryDate;
      const nextStatus =
        req.body?.status === 'expired'
          ? 'expired'
          : computeInventoryStatus(unitsAvailable, expiryDate);

      const [updated] = await db
        .update(bloodInventory)
        .set({
          unitsAvailable,
          expiryDate,
          status: nextStatus,
          notes:
            req.body?.notes !== undefined ? sanitizeText(req.body.notes, 200) : existing[0].notes,
          updatedByUserId: req.authUser!.id,
          updatedAt: new Date(),
        })
        .where(eq(bloodInventory.id, id))
        .returning();

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'INVENTORY_UPDATED',
        entityType: 'blood_inventory',
        entityId: id,
        details: { unitsAvailable, status: nextStatus },
        ipAddress: req.ip,
      });

      res.json({ item: updated });
    } catch (err) {
      console.error('Update inventory error:', err);
      res.status(500).json({ error: 'Failed to update inventory.' });
    }
  }
);

router.delete(
  '/inventory/:id',
  requireAuth,
  requireRole('blood_bank', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const existing = await db.select().from(bloodInventory).where(eq(bloodInventory.id, id)).limit(1);
      if (!existing[0]) return res.status(404).json({ error: 'Batch not found.' });

      if (req.authUser!.role === 'blood_bank') {
        const ownBanks = await db
          .select()
          .from(bloodBanks)
          .where(eq(bloodBanks.userId, req.authUser!.id))
          .limit(1);
        if (!ownBanks[0] || ownBanks[0].id !== existing[0].bloodBankId) {
          return res.status(403).json({ error: 'Restricted to own facility inventory.' });
        }
      }

      await db.delete(bloodInventory).where(eq(bloodInventory.id, id));
      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'INVENTORY_REMOVED',
        entityType: 'blood_inventory',
        entityId: id,
        details: { batchCode: existing[0].batchCode },
        ipAddress: req.ip,
      });

      res.json({ deleted: true });
    } catch (err) {
      console.error('Delete inventory error:', err);
      res.status(500).json({ error: 'Failed to remove batch.' });
    }
  }
);

router.get('/inventory/transfers', requireAuth, async (_req, res) => {
  try {
    const rows = await db
      .select({
        transfer: inventoryTransfers,
        fromBankName: bloodBanks.name,
      })
      .from(inventoryTransfers)
      .innerJoin(bloodBanks, eq(inventoryTransfers.fromBloodBankId, bloodBanks.id))
      .orderBy(desc(inventoryTransfers.createdAt));

    res.json({
      transfers: rows.map((r) => ({ ...r.transfer, fromBankName: r.fromBankName })),
    });
  } catch (err) {
    console.error('Transfer fetch error:', err);
    res.status(500).json({ error: 'Failed to fetch transfers.' });
  }
});

router.post(
  '/inventory/transfers',
  requireAuth,
  requireRole('blood_bank', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const ownBanks = await db
        .select()
        .from(bloodBanks)
        .where(eq(bloodBanks.userId, req.authUser!.id))
        .limit(1);
      const allBanks = ownBanks[0] ? ownBanks : await db.select().from(bloodBanks).limit(1);
      const fromBankId = Number(req.body?.fromBloodBankId) || allBanks[0]?.id;

      const toFacilityName = sanitizeText(req.body?.toFacilityName, 160);
      const bloodGroup = sanitizeText(req.body?.bloodGroup, 10);
      const componentType = sanitizeText(req.body?.componentType, 40);
      const units = Math.max(1, Number(req.body?.units) || 1);

      if (!fromBankId || !toFacilityName || !bloodGroup || !componentType) {
        return res.status(400).json({ error: 'Destination facility, blood group, and component required.' });
      }

      const [created] = await db
        .insert(inventoryTransfers)
        .values({
          fromBloodBankId: fromBankId,
          toFacilityName,
          bloodGroup,
          componentType,
          units,
          status: 'in_transit',
          authorizedByUserId: req.authUser!.id,
        })
        .returning();

      await recordAuditLog({
        actorUserId: req.authUser!.id,
        actorEmail: req.authUser!.email,
        action: 'INVENTORY_TRANSFER_CREATED',
        entityType: 'inventory_transfers',
        entityId: created.id,
        details: { toFacilityName, bloodGroup, componentType, units },
        ipAddress: req.ip,
      });

      res.status(201).json({ transfer: created });
    } catch (err) {
      console.error('Transfer create error:', err);
      res.status(500).json({ error: 'Failed to initiate blood transfer.' });
    }
  }
);

router.patch(
  '/inventory/transfers/:id',
  requireAuth,
  requireRole('blood_bank', 'admin'),
  async (req: AuthRequest, res) => {
    try {
      const id = Number(req.params.id);
      const nextStatus = sanitizeText(req.body?.status, 30);
      if (!['requested', 'in_transit', 'completed', 'cancelled'].includes(nextStatus)) {
        return res.status(400).json({ error: 'Invalid transfer status.' });
      }
      const [updated] = await db
        .update(inventoryTransfers)
        .set({ status: nextStatus })
        .where(eq(inventoryTransfers.id, id))
        .returning();
      res.json({ transfer: updated });
    } catch (err) {
      console.error('Transfer update error:', err);
      res.status(500).json({ error: 'Failed to update transfer.' });
    }
  }
);

export default router;
