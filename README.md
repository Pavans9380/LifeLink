# LifeLink — Local-First Blood Donor & Emergency Blood Availability Portal

LifeLink is a local-first full-stack web application built with **React, TypeScript, Tailwind CSS, Express, and `better-sqlite3`**. It runs immediately on `localhost` with **zero cloud databases, zero Firebase SDKs, and zero required API keys**.

## Quick Start

```bash
npm install
npm run dev
```

Open `http://localhost:3000`. The Express server automatically creates and seeds `lifelink.db` on startup.

## Key Features

- **4 User Roles + 1-Click Demo Login**: Donor, Patient/Requester, Hospital/Blood Bank, and System Admin, alongside standard email/password registration and login.
- **Privacy-Protected Donor Search & Leaflet Map**: ABO/Rh compatibility filtering, city/radius search, and OpenStreetMap markers where donor phone numbers and street addresses stay masked until an SOS request is accepted.
- **Emergency SOS Lifecycle (`Open` → `Donor Responding` → `Fulfilled`)**: Global SOS trigger modal, real-time in-app notification bell, donor acceptance with selective contact reveal, and fulfillment controls.
- **Blood Inventory Manager**: Interactive unit counters (`+1` / `-1`), low-stock warnings, 7-day expiry alerts, and batch logging.
- **Donation Camps & Rare Blood Network**: 1-click camp RSVP slots and rare phenotype directory (`Bombay Oh`, `Rh-null`, `O-`, `AB-`).
- **Offline Compatibility & Eligibility Helper**: Deterministic rule engine checking donor age, weight, and 90-day donation interval without external AI keys.
- **Multilingual UI & Instant Reset**: Switch between English, Kannada (`ಕನ್ನಡ`), and Hindi (`हिन्दी`), or click **Reset Demo Data** anytime to restore the initial SQLite dataset.
