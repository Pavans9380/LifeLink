# LifeLink — AI-Powered Blood Donor & Emergency Blood Availability Portal

LifeLink is a full-stack healthcare coordination platform built with React, TypeScript, Tailwind CSS, Express.js, PostgreSQL (Cloud SQL + Drizzle ORM), Firebase Authentication, OpenStreetMap (Leaflet), Recharts, QR identity verification, and Google Gemini (`@google/genai`).

## Core Capabilities

- **Five Role-Based Workspaces**: Dedicated dashboards for Donors, Patients/Requesters, Hospitals, Blood Banks, and Administrators.
- **Component-Aware Blood Search & OpenStreetMap**: Clinically accurate compatibility matrices for Whole Blood, Red Blood Cells, Plasma (FFP), Platelets, and Cryoprecipitate with privacy-preserving donor proximity zones.
- **Emergency SOS Dispatch**: Multi-stage request tracking (`Submitted` -> `Under Verification` -> `Searching for Blood` -> `Donor Responded` -> `Blood Bank Contacted` -> `Fulfilled` / `Cancelled`), duplicate prevention, rate limiting, and medical requisition uploads.
- **Real-Time Blood Inventory**: Batch-level component tracking, expiry/low-stock alerts, inter-facility transfers, and CSV stock exports.
- **AI Smart Matching & LifeLink Assistant**: Server-side `@google/genai` (`gemini-4-hydrogen`) coordination guidance with strict non-diagnostic clinical disclaimers.
- **Rare Blood Group Network, Donation Camps, QR Donor ID & Analytics**: Secure QR token verification, milestone certificates, camp slot booking, multilingual switcher (English, Kannada, Hindi), and demand forecasts.

## Environment Variables

Configure runtime secrets in your environment (see `.env.example`):

- `GEMINI_API_KEY`: Required for LifeLink AI Assistant and AI Smart Matching summaries.
- `SQL_HOST`, `SQL_DB_NAME`, `SQL_USER`, `SQL_PASSWORD`, `SQL_ADMIN_USER`, `SQL_ADMIN_PASSWORD`: Managed automatically by AI Studio Cloud SQL provisioning.
- `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`: Optional SMTP email notification delivery.
- `TWILIO_ACCOUNT_SID`, `TWILIO_AUTH_TOKEN`, `TWILIO_PHONE_NUMBER`, `TWILIO_WHATSAPP_NUMBER`: Optional SMS/WhatsApp alert delivery.
- `ADMIN_PASSCODE`: Optional environment-configured administrator passcode (otherwise use the First-Run Admin Setup form on `/login`).

## Local Development & Build

```bash
npm install
npm run dev
```

Production build:

```bash
npm run build
npm start
```

## Regulatory & Clinical Notice

LifeLink is a coordination software platform. Donor medical eligibility, infectious screening, and blood cross-matching must always be determined by qualified blood bank and hospital medical personnel. Conduct formal privacy, security, and local blood-banking regulatory reviews prior to clinical deployment.
