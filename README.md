# VARAS Ey-Auto 2.0 🚖⚡

> **Verified Auto Ride Assistance System**  
> A scalable, native Node.js and React 19 mobility booking platform featuring passenger dispatch, driver ledgers, OTP ride verification, and dynamic Web Audio SOS emergency sirens.

---

## 🌟 Key Architecture Highlights
- **Native Node.js Backend:** Built directly with the native `http` module to demonstrate fundamental networking, request pipelining, real-time Server-Sent Events (SSE), and JWT session handling without heavy frameworks.
- **Three Distinct Role Portals (`/passenger`, `/driver`, `/admin`):**
  - **Passenger:** Auto-detected live GPS pickup, OpenStreetMap Nominatim destination autocomplete, automatic Haversine road-distance & fare calculation, interactive Leaflet map, OTP verification, and live-GPS emergency SOS.
  - **Driver:** Partner portal with one-click Online/Offline duty control, instant SSE ride-request pop-up alerts + audio chime, OTP verification, and gross vs. 85% net earnings ledger (15% platform commission engine).
  - **Administrator:** Driver verification tribunal, demand analytics, complaint queue, and instant SOS broadcast with coordinates + Web Audio police siren.
- **Real-Time Multi-Browser Sync:** Zero-refresh Server-Sent Events (`/api/events/stream`) with automatic background sync fallback across Passenger, Driver, and Admin tabs.
- **Security & Cryptography:** PBKDF2 hashing with per-user salt, JWT authorization middleware, and mutation rate limiting.
- **Client-Side Web Audio SOS:** Dynamic emergency police siren synthesis in the browser using the Web Audio API without external audio assets.
- **Database Migration Ready:** Prepared with Mongoose schemas for seamless migration from local JSON persistence to MongoDB.

---

## 📸 Screenshots

### Interactive Landing Page & Live Auto-Rickshaw Map
![Landing Page](docs/screenshots/landing.png)

### Role-Based Login (`/passenger`, `/driver`, `/admin`)
![Passenger Login](docs/screenshots/passenger-login.png)

### Admin Operations & Analytics Dashboard
![Admin Dashboard](docs/screenshots/admin-dashboard.png)

---

## 🚀 Getting Started

### 1. Prerequisites
- Node.js (v18.0.0 or higher)
- npm or yarn

### 2. Installation
```bash
# Clone the repository
git clone https://github.com/Athul3588krishna/VARAS-Ey-Auto-2.0.git
cd VARAS-Ey-Auto-2.0

# Install backend dependencies
cd backend && npm install

# Install frontend dependencies
cd ../frontend && npm install
```

### 3. Running the App
```bash
# Start backend server (Port 5000)
cd backend && node index.js

# Start frontend application (Port 5173)
cd frontend && npm run dev
```

### 4. Running Unit Tests
```bash
node backend/tests/fare.test.js
node backend/tests/otp.test.js
```

---

## 📁 Repository Structure
```text
VARAS-Ey-Auto-2.0/
├── backend/
│   ├── config/env.js          # Environment configuration
│   ├── connect/database.js    # Data persistence layer
│   ├── controllers/           # Ride, auth, driver business logic
│   ├── middleware/            # JWT auth, rate limiter, validators
│   ├── models/schemas.js      # Production MongoDB schemas
│   ├── tests/                 # Automated fare & OTP unit tests
│   ├── utils/                 # Cryptography & fare calculator
│   └── index.js               # Native HTTP server entry point
├── frontend/
│   └── src/                   # React 19 UI shell, pages & Web Audio siren
└── README.md
```

---

## 📜 License
MIT License
