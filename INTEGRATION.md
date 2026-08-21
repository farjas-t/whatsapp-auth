# Client Application Integration Guide

This guide describes how external client applications (Web, Mobile, iOS, Android, Telegram bots, or internal backend services) integrate with the WhatsApp Inbound Verification Microservice.

---

## 🔑 Authentication

Every request to the microservice must include your Project API Key in the `Authorization` HTTP header:

```http
Authorization: Bearer sk_live_your_project_key_here
Content-Type: application/json
```

---

## 🔁 Verification Workflows

You can verify user phone numbers using either:
1. **Polling Pattern (Fast & simple for frontend/SPA client apps)**
2. **Webhook Push Pattern (Recommended for event-driven backend architectures)**

---

## 1. Initiate Verification Session

When a user initiates login or phone verification, call `POST /api/v1/sessions/create`.

### Request
```http
POST /api/v1/sessions/create
Authorization: Bearer sk_live_your_project_key_here
Content-Type: application/json

{
  "ttl": 300,
  "metadata": {
    "userId": "usr_89234",
    "flow": "signup_verification"
  }
}
```

### Response (201 Created)
```json
{
  "sessionId": "sess_8N2kL9xP4vW1m0",
  "code": "AUTH-9X2K7L",
  "deepLink": "https://wa.me/15551234567?text=AUTH-9X2K7L",
  "qrDataUrl": "data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAA...",
  "expiresAt": "2026-08-21T12:05:00.000Z",
  "ttlSeconds": 300
}
```

### Rendering Options for Frontend:
- **Mobile Browsers:** Render a `"Verify on WhatsApp"` button pointing directly to `deepLink`. When clicked, WhatsApp automatically opens with the code prefilled in the text box. The user taps "Send".
- **Desktop Browsers:** Display the `qrDataUrl` on screen so the user can scan it with their phone camera/WhatsApp.

---

## 2. Check Session Status (Polling)

Poll `GET /api/v1/sessions/:sessionId/status` every 2–3 seconds until `status` transitions from `PENDING` to `VERIFIED` or `EXPIRED`.

### Request
```http
GET /api/v1/sessions/sess_8N2kL9xP4vW1m0/status
Authorization: Bearer sk_live_your_project_key_here
```

### Response (When Verified)
```json
{
  "sessionId": "sess_8N2kL9xP4vW1m0",
  "status": "VERIFIED",
  "phoneNumber": "15559876543",
  "verifiedAt": "2026-08-21T12:01:14.321Z",
  "metadata": {
    "userId": "usr_89234",
    "flow": "signup_verification"
  },
  "expiresAt": "2026-08-21T12:05:00.000Z",
  "createdAt": "2026-08-21T12:00:00.000Z"
}
```

---

## 3. Webhook Push Integration (Optional)

If you configured a **Webhook URL** for your project, the microservice will automatically push an HTTP `POST` request to your server the instant a verification message is received.

### Webhook Headers
```http
POST /api/webhooks/whatsapp-auth
Host: api.yourdomain.com
Content-Type: application/json
X-Webhook-Event: session.verified
X-Webhook-Timestamp: 2026-08-21T12:01:14.321Z
X-Webhook-Signature: a3f87c2b... (64 hex characters)
X-Signature-SHA256: sha256=a3f87c2b...
User-Agent: WhatsApp-Auth-Microservice/1.0
```

### Webhook Payload
```json
{
  "event": "session.verified",
  "sessionId": "sess_8N2kL9xP4vW1m0",
  "projectId": "proj_a1b2c3d4",
  "code": "AUTH-9X2K7L",
  "phoneNumber": "15559876543",
  "metadata": {
    "userId": "usr_89234"
  },
  "verifiedAt": "2026-08-21T12:01:14.321Z",
  "timestamp": "2026-08-21T12:01:14.500Z"
}
```

### Validating Webhook HMAC-SHA256 Signatures

#### Node.js / Express Example
```javascript
import crypto from 'crypto';
import express from 'express';

const app = express();
const WEBHOOK_SECRET = process.env.WHATSAPP_WEBHOOK_SECRET;

app.post('/api/webhooks/whatsapp-auth', express.raw({ type: 'application/json' }), (req, res) => {
  const signature = req.headers['x-webhook-signature'];
  const rawBody = req.body.toString('utf8');

  // Compute expected HMAC
  const expectedSignature = crypto
    .createHmac('sha256', WEBHOOK_SECRET)
    .update(rawBody)
    .digest('hex');

  const isValid = crypto.timingSafeEqual(
    Buffer.from(signature || ''),
    Buffer.from(expectedSignature)
  );

  if (!isValid) {
    return res.status(401).send('Invalid signature');
  }

  const payload = JSON.parse(rawBody);
  const { sessionId, phoneNumber, metadata } = payload;

  console.log(`✅ User ${metadata.userId} verified phone: +${phoneNumber}`);

  res.status(200).json({ received: true });
});
```

#### Python (Flask / FastAPI) Example
```python
import hmac
import hashlib
from fastapi import FastAPI, Request, HTTPException

app = FastAPI()
WEBHOOK_SECRET = "whsec_your_secret_here"

@app.post("/api/webhooks/whatsapp-auth")
async def handle_whatsapp_webhook(request: Request):
    raw_body = await request.body()
    signature = request.headers.get("x-webhook-signature", "")

    expected_signature = hmac.new(
        WEBHOOK_SECRET.encode("utf-8"),
        raw_body,
        hashlib.sha256
    ).hexdigest()

    if not hmac.compare_digest(signature, expected_signature):
        raise HTTPException(status_code=401, detail="Invalid signature")

    payload = await request.json()
    print(f"Verified Phone: {payload['phoneNumber']} for session {payload['sessionId']}")

    return {"status": "success"}
```

---

## 🛑 Cancel a Session

If a user abandons the login screen or requests a new code, you can invalidate the previous session:

```http
POST /api/v1/sessions/:sessionId/cancel
Authorization: Bearer sk_live_your_project_key_here
```
