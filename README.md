# Multi-Tenant WhatsApp Inbound Verification Microservice

A standalone, self-hosted, lightweight WhatsApp Inbound Verification Microservice packaged for deployment via **Docker Compose / Coolify** on resource-constrained Linux VPS instances (e.g., Oracle Cloud Free Tier, DigitalOcean, Hetzner).

Turn incoming WhatsApp messages into verified session tokens for external client applications with zero external database dependencies and minimal memory footprint (<300MB RAM).

---

## 🌟 Key Features

- **⚡ Lightweight WhatsApp Socket Engine:** Built with `@whiskeysockets/baileys` directly connecting over WebSockets without Chromium/Selenium headless browsers.
- **📱 Device Pairing & Live SSE:** Interactive QR code pairing in the Admin Dashboard with automatic Server-Sent Events (SSE) updates.
- **🔄 Multi-File Auth Persistence:** WhatsApp auth state persists in `./data/baileys_auth` so container restarts preserve the pairing.
- **🔍 Resilient Inbound Matcher:**
  - Phone number normalization to international E.164 format.
  - Fuzzy regex parsing extracting verification codes (e.g., `PREFIX-XXXXXX`) across mixed case, emojis, punctuation, and conversational text.
  - Single-use token consumption preventing replay attacks.
- **🏢 Multi-Tenant Project Partitioning:**
  - Create multiple independent projects from a single WhatsApp connection.
  - Custom prefix per project (e.g., `AUTH-`, `APP1-`, `LOGIN-`) preventing cross-tenant collisions.
  - Scoped API key management (`sk_live_...`) with cryptographic SHA-256 hashing.
- **🔔 Real-time Outbound Webhooks:** Outbound push notifications signed with HMAC-SHA256 (`X-Webhook-Signature`).
- **💬 Instant Auto-Reply Confirmation:** Configurable automated response (e.g., *"✅ Verification successful! Return to your browser."*).
- **📊 Modern Admin Dashboard:** Dark glassmorphism UI featuring live WhatsApp status, metric cards, 7-day volume graphs, real-time searchable logs, interactive API docs, and a built-in verification simulator.
- **💾 Self-Contained Persistence:** Embedded SQLite with Write-Ahead Logging (WAL) mode in mounted `./data/db.sqlite`.
- **📖 Interactive OpenAPI / Swagger UI:** Available at `/api-docs` and integrated into the Admin UI.

---

## 🏗️ Architecture & Verification Flow

```mermaid
sequenceDiagram
    autonumber
    actor User as User / Mobile Browser
    participant ClientApp as Client Backend App
    participant Microservice as WhatsApp Auth Microservice
    participant WhatsApp as WhatsApp Web Sockets

    Note over ClientApp,Microservice: Step 1: Session Initiation
    ClientApp->>Microservice: POST /api/v1/sessions/create (Bearer sk_live_...)
    Microservice-->>ClientApp: Returns { sessionId, code, deepLink, expiresAt }
    ClientApp-->>User: Displays "Verify via WhatsApp" link / QR Code

    Note over User,WhatsApp: Step 2: Inbound WhatsApp Action
    User->>WhatsApp: Clicks deep link -> Sends "AUTH-9X2K7L" to bot
    WhatsApp->>Microservice: Inbound Message Intercepted via Socket
    Microservice->>Microservice: Normalizes E.164 phone & extracts code
    Microservice->>Microservice: Atomically transitions session from PENDING -> VERIFIED
    Microservice-->>WhatsApp: (Optional) Instant Auto-Reply "✅ Verified!"

    Note over Microservice,ClientApp: Step 3: Verification Confirmation
    alt Webhook Push Channel
        Microservice->>ClientApp: POST Webhook (HMAC-SHA256 Signed Payload)
    else Polling Channel
        ClientApp->>Microservice: GET /api/v1/sessions/:sessionId/status
        Microservice-->>ClientApp: Returns { status: "VERIFIED", phoneNumber: "15551234567" }
    end
    ClientApp-->>User: Login / Verification Complete!
```

---

## 🚀 Quick Start (Docker Compose)

### 1. Clone & Configure
```bash
git clone https://github.com/your-org/whatsapp-auth.git
cd whatsapp-auth

# Copy environment file
cp .env.example .env
```

### 2. Set Admin Password
Edit `.env` and set a strong `ADMIN_PASSWORD`:
```env
PORT=3000
ADMIN_PASSWORD=your_super_secret_admin_password
BASE_URL=http://your-server-ip:3000
```

### 3. Launch with Docker Compose
```bash
docker compose up -d
```

### 4. Access Admin Dashboard & Pair Device
1. Open your browser at `http://localhost:3000` (or `http://your-server-ip:3000`).
2. Log in using your `ADMIN_PASSWORD`.
3. Go to **Device Status** and scan the displayed QR code with WhatsApp (*Settings > Linked Devices > Link a Device*).
4. Navigate to **Projects & Keys** and create your first tenant project to generate an API key.

---

## 🛠️ Local Development Setup

### Prerequisites
- Node.js >= 20.x
- npm >= 10.x

### Installation & Run
```bash
# 1. Install dependencies
npm install

# 2. Start in development mode (Client Vite + Server TSX hot-reloading)
npm run dev

# 3. Run automated tests (Vitest)
npm test

# 4. Build for production
npm run build
npm start
```

---

## 📡 REST API Summary

All endpoints are served at `/api/v1/`. Authenticate via `Authorization: Bearer sk_live_...`.

| Method | Endpoint | Description |
|---|---|---|
| `POST` | `/api/v1/sessions/create` | Creates a new verification session with `code`, `deepLink`, and `qrDataUrl`. |
| `GET` | `/api/v1/sessions/:sessionId/status` | Returns session status (`PENDING`, `VERIFIED`, `EXPIRED`), verified phone, and metadata. |
| `POST` | `/api/v1/sessions/:sessionId/cancel` | Cancels a pending verification session. |
| `GET` | `/api/v1/health` | Public health check returning socket state, memory metrics, and uptime. |
| `GET` | `/api-docs` | Interactive Swagger UI API explorer. |

---

## 📂 Project Structure

```
whatsapp-auth/
├── Dockerfile                     # Multi-stage production container build
├── docker-compose.yml             # Pre-configured container with volume mounts & resource limits
├── coolify.yaml                   # Coolify deployment specification
├── data/                          # Host volume mount (db.sqlite + WhatsApp auth state)
├── src/
│   ├── client/                    # Modern Admin UI (React + Tailwind CSS + Lucide + Chart.js)
│   │   ├── src/
│   │   │   ├── components/        # UI components (QR card, Stats, Projects, Logs, Simulator)
│   │   │   └── hooks/useSSE.ts    # Real-time SSE subscription hook
│   ├── server/
│   │   ├── api/                   # Express app, middlewares, routes, and Swagger docs
│   │   ├── db/                    # SQLite connection (WAL mode) and repositories
│   │   ├── whatsapp/              # Baileys socket lifecycle, message matcher, auto-reply
│   │   └── webhook/               # HMAC-SHA256 signed outbound webhook dispatcher
│   └── shared/
│       └── types.ts               # Shared TypeScript schemas and DTOs
└── tests/                         # Vitest test suite (100% passing)
```

---

## 📄 License
MIT License.
