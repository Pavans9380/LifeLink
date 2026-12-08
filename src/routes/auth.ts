import crypto from 'node:crypto';
import { Router } from 'express';
import { eq, or } from 'drizzle-orm';
import { db } from '../db/index.ts';
import {
  bloodBanks,
  donors,
  hospitals,
  qrIdentities,
  rareDonorProfiles,
  users,
} from '../db/schema.ts';
import { RARE_BLOOD_GROUPS } from '../lib/compatibility.ts';
import {
  checkRateLimit,
  generateOtpCode,
  hashPassword,
  sanitizeText,
  signSessionToken,
  verifyPassword,
} from '../lib/security.ts';
import { AuthRequest, requireAuth } from '../middleware/auth.ts';
import { dispatchNotification, recordAuditLog } from '../services/notifications.ts';

const router = Router();

async function buildUserSessionBundle(userId: number) {
  const userRows = await db.select().from(users).where(eq(users.id, userId)).limit(1);
  const user = userRows[0];
  if (!user) return null;

  const [donorRows, hospitalRows, bankRows] = await Promise.all([
    db.select().from(donors).where(eq(donors.userId, user.id)).limit(1),
    db.select().from(hospitals).where(eq(hospitals.userId, user.id)).limit(1),
    db.select().from(bloodBanks).where(eq(bloodBanks.userId, user.id)).limit(1),
  ]);

  return {
    id: user.id,
    uid: user.uid,
    email: user.email,
    phone: user.phone,
    fullName: user.fullName,
    role: user.role,
    emailVerified: user.emailVerified,
    phoneVerified: user.phoneVerified,
    preferredLanguage: user.preferredLanguage,
    notificationPrefs: user.notificationPrefs,
    donorProfile: donorRows[0] ?? null,
    hospitalProfile: hospitalRows[0] ?? null,
    bloodBankProfile: bankRows[0] ?? null,
  };
}

router.get('/admin-bootstrap-status', async (_req, res) => {
  try {
    const existingAdmins = await db
      .select({ id: users.id, passwordHash: users.passwordHash, email: users.email })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    const claimed = Boolean(existingAdmins[0]?.passwordHash) || hasEnvPasscode;
    res.json({
      adminClaimed: claimed,
      adminEmail: existingAdmins[0]?.email ?? null,
      envPasscodeConfigured: hasEnvPasscode,
    });
  } catch (err) {
    console.error('Admin bootstrap check failed:', err);
    res.status(500).json({ error: 'Unable to check admin status.' });
  }
});

router.post('/admin-claim', async (req, res) => {
  try {
    const hasEnvPasscode = Boolean(process.env.ADMIN_PASSCODE && process.env.ADMIN_PASSCODE.trim());
    if (hasEnvPasscode) {
      return res.status(403).json({ error: 'Admin access is managed via environment passcode.' });
    }

    const existingAdmins = await db
      .select({ id: users.id, passwordHash: users.passwordHash })
      .from(users)
      .where(eq(users.role, 'admin'))
      .limit(1);

    if (existingAdmins[0]?.passwordHash) {
      return res.status(409).json({ error: 'Administrator account has already been claimed.' });
    }

    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const fullName = sanitizeText(req.body?.fullName, 100) || 'Platform Administrator';
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!email || !email.includes('@') || password.length < 8) {
      return res
        .status(400)
        .json({ error: 'Valid admin email and password (minimum 8 characters) are required.' });
    }

    const passwordHash = hashPassword(password);
    const uid = `admin-${crypto.randomUUID()}`;

    const [created] = await db
      .insert(users)
      .values({
        uid,
        email,
        fullName,
        passwordHash,
        role: 'admin',
        emailVerified: true,
        phoneVerified: true,
      })
      .returning();

    await recordAuditLog({
      actorUserId: created.id,
      actorEmail: created.email,
      action: 'ADMIN_BOOTSTRAP_CLAIMED',
      entityType: 'users',
      entityId: created.id,
      ipAddress: req.ip,
    });

    const token = signSessionToken({
      userId: created.id,
      uid: created.uid,
      email: created.email,
      role: created.role,
    });
    const profile = await buildUserSessionBundle(created.id);
    res.status(201).json({ token, user: profile });
  } catch (err: any) {
    console.error('Admin claim failed:', err);
    if (err?.code === '23505') {
      return res.status(409).json({ error: 'Email already registered.' });
    }
    res.status(500).json({ error: 'Failed to initialize administrator account.' });
  }
});

router.post('/register', async (req, res) => {
  try {
    const ipKey = `reg:${req.ip}`;
    if (!checkRateLimit(ipKey, 15, 60_000)) {
      return res.status(429).json({ error: 'Too many registration attempts. Please wait a minute.' });
    }

    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const phone = sanitizeText(req.body?.phone, 30);
    const fullName = sanitizeText(req.body?.fullName, 120);
    const password = typeof req.body?.password === 'string' ? req.body.password : '';
    const requestedRole = sanitizeText(req.body?.role, 30) || 'patient';
    const allowedSelfRoles = ['donor', 'patient', 'hospital', 'blood_bank'];

    if (!allowedSelfRoles.includes(requestedRole)) {
      return res.status(400).json({ error: 'Invalid registration role selected.' });
    }
    if (!email || !email.includes('@') || !fullName || password.length < 6) {
      return res.status(400).json({
        error: 'Full name, valid email address, and password (at least 6 characters) are required.',
      });
    }

    const existing = await db
      .select({ id: users.id })
      .from(users)
      .where(eq(users.email, email))
      .limit(1);
    if (existing[0]) {
      return res.status(409).json({ error: 'An account with this email already exists.' });
    }

    const otpCode = generateOtpCode();
    const otpExpiresAt = new Date(Date.now() + 15 * 60_000);
    const uid = `ll-${crypto.randomUUID()}`;

    const [createdUser] = await db
      .insert(users)
      .values({
        uid,
        email,
        phone: phone || null,
        passwordHash: hashPassword(password),
        fullName,
        role: requestedRole,
        otpCode,
        otpExpiresAt,
        preferredLanguage: sanitizeText(req.body?.preferredLanguage, 10) || 'en',
      })
      .returning();

    if (requestedRole === 'donor') {
      const bloodGroup = sanitizeText(req.body?.bloodGroup, 10) || 'O+';
      const dateOfBirth = sanitizeText(req.body?.dateOfBirth, 20) || '1995-01-01';
      const city = sanitizeText(req.body?.city, 80) || 'Bengaluru';
      const state = sanitizeText(req.body?.state, 80) || 'Karnataka';
      const address = sanitizeText(req.body?.address, 250) || `${city}, ${state}`;
      const locationConsent = Boolean(req.body?.locationConsent);
      const lat =
        locationConsent && typeof req.body?.latitude === 'number' ? req.body.latitude : 12.9716;
      const lng =
        locationConsent && typeof req.body?.longitude === 'number' ? req.body.longitude : 77.5946;

      const [createdDonor] = await db
        .insert(donors)
        .values({
          userId: createdUser.id,
          bloodGroup,
          dateOfBirth,
          gender: sanitizeText(req.body?.gender, 30) || null,
          city,
          state,
          address,
          latitude: lat,
          longitude: lng,
          locationConsent,
          lastDonationDate: sanitizeText(req.body?.lastDonationDate, 20) || null,
          isAvailable: req.body?.isAvailable !== false,
          isVerified: false,
          medicalEligibilityStatus: 'pending_clinical_review',
          profilePhotoUrl: sanitizeText(req.body?.profilePhotoUrl, 300) || null,
        })
        .returning();

      await db.insert(qrIdentities).values({
        donorId: createdDonor.id,
        verificationToken: `LLQR-${createdDonor.id}-${crypto.randomBytes(6).toString('hex').toUpperCase()}`,
        isActive: true,
      });

      if (RARE_BLOOD_GROUPS.includes(bloodGroup as any)) {
        await db.insert(rareDonorProfiles).values({
          donorId: createdDonor.id,
          rarePhenotype: `${bloodGroup} Rare Network Member`,
          registryNotes: 'Auto-enrolled during registration pending admin verification.',
          emergencyOptIn: true,
          verifiedByAdmin: false,
        });
      }
    } else if (requestedRole === 'hospital') {
      await db.insert(hospitals).values({
        userId: createdUser.id,
        name: sanitizeText(req.body?.organizationName, 160) || fullName,
        registrationNumber: sanitizeText(req.body?.licenseNumber, 80) || `HOSP-${createdUser.id}`,
        city: sanitizeText(req.body?.city, 80) || 'Bengaluru',
        state: sanitizeText(req.body?.state, 80) || 'Karnataka',
        address: sanitizeText(req.body?.address, 250) || 'Hospital Campus',
        latitude: typeof req.body?.latitude === 'number' ? req.body.latitude : 12.9716,
        longitude: typeof req.body?.longitude === 'number' ? req.body.longitude : 77.5946,
        phone: phone || '+91-80-00000000',
        email,
        emergencyDeskPhone: phone || null,
        isVerified: false,
      });
    } else if (requestedRole === 'blood_bank') {
      await db.insert(bloodBanks).values({
        userId: createdUser.id,
        name: sanitizeText(req.body?.organizationName, 160) || fullName,
        licenseNumber: sanitizeText(req.body?.licenseNumber, 80) || `BB-${createdUser.id}`,
        city: sanitizeText(req.body?.city, 80) || 'Bengaluru',
        state: sanitizeText(req.body?.state, 80) || 'Karnataka',
        address: sanitizeText(req.body?.address, 250) || 'Blood Centre Premises',
        latitude: typeof req.body?.latitude === 'number' ? req.body.latitude : 12.9716,
        longitude: typeof req.body?.longitude === 'number' ? req.body.longitude : 77.5946,
        phone: phone || '+91-80-00000000',
        email,
        isVerified: false,
      });
    }

    await dispatchNotification({
      userId: createdUser.id,
      title: 'Welcome to LifeLink',
      message: 'Your account is active. Complete OTP verification to unlock verified notifications.',
      type: 'verification',
    });

    await recordAuditLog({
      actorUserId: createdUser.id,
      actorEmail: createdUser.email,
      action: 'USER_REGISTERED',
      entityType: 'users',
      entityId: createdUser.id,
      details: { role: requestedRole },
      ipAddress: req.ip,
    });

    const token = signSessionToken({
      userId: createdUser.id,
      uid: createdUser.uid,
      email: createdUser.email,
      role: createdUser.role,
    });
    const profile = await buildUserSessionBundle(createdUser.id);

    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    res.status(201).json({
      token,
      user: profile,
      otpRequired: true,
      otpDeliveryMode: smtpConfigured ? 'smtp_email' : 'preview_sandbox',
      previewOtp: smtpConfigured ? undefined : otpCode,
    });
  } catch (err) {
    console.error('Registration error:', err);
    res.status(500).json({ error: 'Unable to complete registration. Please try again.' });
  }
});

router.post('/login', async (req, res) => {
  try {
    if (!checkRateLimit(`login:${req.ip}`, 25, 60_000)) {
      return res.status(429).json({ error: 'Too many login attempts. Please wait briefly.' });
    }

    const identifier = sanitizeText(req.body?.identifier || req.body?.email, 120).toLowerCase();
    const password = typeof req.body?.password === 'string' ? req.body.password : '';

    if (!identifier || !password) {
      return res.status(400).json({ error: 'Email/phone and password are required.' });
    }

    // Support environment-configured admin passcode if user logs in as admin
    if (
      process.env.ADMIN_PASSCODE &&
      identifier === 'admin@lifelink.org' &&
      password === process.env.ADMIN_PASSCODE
    ) {
      const [adminRow] = await db
        .insert(users)
        .values({
          uid: 'env-admin-lifelink',
          email: 'admin@lifelink.org',
          fullName: 'LifeLink Platform Administrator',
          role: 'admin',
          emailVerified: true,
          phoneVerified: true,
        })
        .onConflictDoUpdate({
          target: users.email,
          set: { role: 'admin', isActive: true },
        })
        .returning();

      const token = signSessionToken({
        userId: adminRow.id,
        uid: adminRow.uid,
        email: adminRow.email,
        role: adminRow.role,
      });
      const profile = await buildUserSessionBundle(adminRow.id);
      return res.json({ token, user: profile });
    }

    const matched = await db
      .select()
      .from(users)
      .where(or(eq(users.email, identifier), eq(users.phone, identifier)))
      .limit(1);

    const user = matched[0];
    if (!user || !user.passwordHash || !verifyPassword(password, user.passwordHash)) {
      return res.status(401).json({ error: 'Invalid credentials. Please check and try again.' });
    }
    if (!user.isActive) {
      return res.status(403).json({ error: 'This account has been deactivated by an administrator.' });
    }

    const token = signSessionToken({
      userId: user.id,
      uid: user.uid,
      email: user.email,
      role: user.role,
    });
    const profile = await buildUserSessionBundle(user.id);
    res.json({ token, user: profile });
  } catch (err) {
    console.error('Login failed:', err);
    res.status(500).json({ error: 'Sign-in failed. Please try again.' });
  }
});

router.post('/verify-otp', requireAuth, async (req: AuthRequest, res) => {
  try {
    const code = sanitizeText(req.body?.otpCode, 10);
    const userRows = await db.select().from(users).where(eq(users.id, req.authUser!.id)).limit(1);
    const user = userRows[0];
    if (!user) return res.status(404).json({ error: 'User not found.' });

    if (!user.otpCode || !user.otpExpiresAt || new Date() > user.otpExpiresAt) {
      return res.status(400).json({ error: 'OTP expired. Request a fresh verification code.' });
    }
    if (user.otpCode !== code) {
      return res.status(400).json({ error: 'Incorrect OTP code.' });
    }

    await db
      .update(users)
      .set({
        emailVerified: true,
        phoneVerified: Boolean(user.phone),
        otpCode: null,
        otpExpiresAt: null,
      })
      .where(eq(users.id, user.id));

    await recordAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'OTP_VERIFIED',
      entityType: 'users',
      entityId: user.id,
      ipAddress: req.ip,
    });

    const profile = await buildUserSessionBundle(user.id);
    res.json({ verified: true, user: profile });
  } catch (err) {
    console.error('OTP verify failed:', err);
    res.status(500).json({ error: 'Verification failed.' });
  }
});

router.post('/resend-otp', requireAuth, async (req: AuthRequest, res) => {
  try {
    if (!checkRateLimit(`otp:${req.authUser!.id}`, 5, 60_000)) {
      return res.status(429).json({ error: 'Please wait before requesting another OTP.' });
    }
    const otpCode = generateOtpCode();
    const otpExpiresAt = new Date(Date.now() + 15 * 60_000);

    await db
      .update(users)
      .set({ otpCode, otpExpiresAt })
      .where(eq(users.id, req.authUser!.id));

    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    res.json({
      sent: true,
      otpDeliveryMode: smtpConfigured ? 'smtp_email' : 'preview_sandbox',
      previewOtp: smtpConfigured ? undefined : otpCode,
    });
  } catch (err) {
    console.error('OTP resend error:', err);
    res.status(500).json({ error: 'Failed to issue OTP.' });
  }
});

router.post('/forgot-password', async (req, res) => {
  try {
    if (!checkRateLimit(`fp:${req.ip}`, 8, 60_000)) {
      return res.status(429).json({ error: 'Too many reset requests. Please try later.' });
    }
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const matched = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = matched[0];
    if (!user) {
      // Do not leak email existence
      return res.json({ message: 'If an account matches that email, reset instructions are ready.' });
    }

    const resetToken = generateOtpCode();
    const resetExpiresAt = new Date(Date.now() + 20 * 60_000);
    await db
      .update(users)
      .set({ resetToken, resetExpiresAt })
      .where(eq(users.id, user.id));

    const smtpConfigured = Boolean(process.env.SMTP_HOST && process.env.SMTP_USER);
    res.json({
      message: 'If an account matches that email, reset instructions are ready.',
      deliveryMode: smtpConfigured ? 'smtp_email' : 'preview_sandbox',
      previewResetCode: smtpConfigured ? undefined : resetToken,
    });
  } catch (err) {
    console.error('Forgot password failed:', err);
    res.status(500).json({ error: 'Unable to initiate password reset.' });
  }
});

router.post('/reset-password', async (req, res) => {
  try {
    const email = sanitizeText(req.body?.email, 120).toLowerCase();
    const resetCode = sanitizeText(req.body?.resetCode, 20);
    const newPassword = typeof req.body?.newPassword === 'string' ? req.body.newPassword : '';
    if (!email || !resetCode || newPassword.length < 6) {
      return res.status(400).json({ error: 'Email, reset code, and new password (6+ chars) required.' });
    }

    const matched = await db.select().from(users).where(eq(users.email, email)).limit(1);
    const user = matched[0];
    if (!user || user.resetToken !== resetCode || !user.resetExpiresAt || new Date() > user.resetExpiresAt) {
      return res.status(400).json({ error: 'Invalid or expired password reset code.' });
    }

    await db
      .update(users)
      .set({
        passwordHash: hashPassword(newPassword),
        resetToken: null,
        resetExpiresAt: null,
      })
      .where(eq(users.id, user.id));

    await recordAuditLog({
      actorUserId: user.id,
      actorEmail: user.email,
      action: 'PASSWORD_RESET',
      entityType: 'users',
      entityId: user.id,
      ipAddress: req.ip,
    });

    res.json({ reset: true });
  } catch (err) {
    console.error('Reset password failed:', err);
    res.status(500).json({ error: 'Password reset failed.' });
  }
});

router.get('/me', requireAuth, async (req: AuthRequest, res) => {
  try {
    const profile = await buildUserSessionBundle(req.authUser!.id);
    if (!profile) return res.status(404).json({ error: 'User profile not found.' });
    res.json({ user: profile });
  } catch (err) {
    console.error('Fetch me failed:', err);
    res.status(500).json({ error: 'Unable to load profile.' });
  }
});

router.patch('/profile', requireAuth, async (req: AuthRequest, res) => {
  try {
    const updates: Record<string, unknown> = {};
    if (typeof req.body?.fullName === 'string' && req.body.fullName.trim()) {
      updates.fullName = sanitizeText(req.body.fullName, 120);
    }
    if (typeof req.body?.phone === 'string') {
      updates.phone = sanitizeText(req.body.phone, 30) || null;
    }
    if (['en', 'kn', 'hi'].includes(req.body?.preferredLanguage)) {
      updates.preferredLanguage = req.body.preferredLanguage;
    }
    if (req.body?.notificationPrefs && typeof req.body.notificationPrefs === 'object') {
      updates.notificationPrefs = {
        inApp: Boolean(req.body.notificationPrefs.inApp),
        email: Boolean(req.body.notificationPrefs.email),
        sms: Boolean(req.body.notificationPrefs.sms),
        whatsapp: Boolean(req.body.notificationPrefs.whatsapp),
        emergencyAlerts: Boolean(req.body.notificationPrefs.emergencyAlerts),
      };
    }

    if (Object.keys(updates).length > 0) {
      await db.update(users).set(updates).where(eq(users.id, req.authUser!.id));
    }

    const profile = await buildUserSessionBundle(req.authUser!.id);
    res.json({ user: profile });
  } catch (err) {
    console.error('Profile update failed:', err);
    res.status(500).json({ error: 'Failed to update profile.' });
  }
});

export default router;
