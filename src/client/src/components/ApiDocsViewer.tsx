import React, { useState } from 'react';
import {
  BookOpen,
  Code2,
  Copy,
  Check,
  ExternalLink,
  Shield,
  Zap,
  Terminal,
} from 'lucide-react';

export const ApiDocsViewer: React.FC = () => {
  const [activeLang, setActiveLang] = useState<'curl' | 'node' | 'python' | 'php'>('node');
  const [copiedCode, setCopiedCode] = useState<string | null>(null);

  const handleCopy = (code: string, id: string) => {
    navigator.clipboard.writeText(code);
    setCopiedCode(id);
    setTimeout(() => setCopiedCode(null), 2000);
  };

  const curlCode = `# 1. Create a verification session
curl -X POST http://localhost:3000/api/v1/sessions/create \\
  -H "Authorization: Bearer sk_live_your_project_key_here" \\
  -H "Content-Type: application/json" \\
  -d '{"ttl": 300, "metadata": {"userId": "12345"}}'

# 2. Check session status (polling)
curl http://localhost:3000/api/v1/sessions/sess_AbCdEf1234567890/status \\
  -H "Authorization: Bearer sk_live_your_project_key_here"`;

  const nodeCode = `// Node.js (TypeScript / JavaScript)
const API_BASE = "http://localhost:3000";
const API_KEY = "sk_live_your_project_key_here";

// 1. Initiate Verification Session
async function createVerification(userId) {
  const res = await fetch(\`\${API_BASE}/api/v1/sessions/create\`, {
    method: "POST",
    headers: {
      "Authorization": \`Bearer \${API_KEY}\`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      ttl: 300,
      metadata: { userId },
    }),
  });

  const session = await res.json();
  console.log("Direct User To WhatsApp Deep Link:", session.deepLink);
  console.log("Or Display QR Code Data URL:", session.qrDataUrl);
  return session;
}

// 2. Poll for Verified Status
async function checkStatus(sessionId) {
  const res = await fetch(\`\${API_BASE}/api/v1/sessions/\${sessionId}/status\`, {
    headers: { "Authorization": \`Bearer \${API_KEY}\` }
  });
  const data = await res.json();
  if (data.status === "VERIFIED") {
    console.log("Verified Phone Number:", data.phoneNumber);
  }
  return data;
}`;

  const pythonCode = `# Python 3
import requests
import time

API_BASE = "http://localhost:3000"
API_KEY = "sk_live_your_project_key_here"
HEADERS = {"Authorization": f"Bearer {API_KEY}"}

# 1. Create Session
def create_session(user_id):
    resp = requests.post(
        f"{API_BASE}/api/v1/sessions/create",
        headers=HEADERS,
        json={"ttl": 300, "metadata": {"userId": user_id}}
    )
    data = resp.json()
    print("WhatsApp Link:", data["deepLink"])
    return data["sessionId"]

# 2. Poll Session Status
def poll_session(session_id):
    while True:
        resp = requests.get(f"{API_BASE}/api/v1/sessions/{session_id}/status", headers=HEADERS)
        data = resp.json()
        if data["status"] == "VERIFIED":
            print("Verified Phone:", data["phoneNumber"])
            return data["phoneNumber"]
        elif data["status"] in ["EXPIRED", "CANCELLED"]:
            raise Exception("Session expired")
        time.sleep(2)`;

  const phpCode = `<?php
// PHP cURL
$apiBase = 'http://localhost:3000';
$apiKey = 'sk_live_your_project_key_here';

// 1. Create Session
$ch = curl_init("$apiBase/api/v1/sessions/create");
curl_setopt_array($ch, [
    CURLOPT_RETURNTRANSFER => true,
    CURLOPT_POST => true,
    CURLOPT_HTTPHEADER => [
        "Authorization: Bearer $apiKey",
        "Content-Type: application/json"
    ],
    CURLOPT_POSTFIELDS => json_encode(['ttl' => 300, 'metadata' => ['userId' => 42]])
]);
$response = json_decode(curl_exec($ch), true);
curl_close($ch);

echo "Open Link: " . $response['deepLink'];
?>`;

  const webhookVerificationCode = `// Verifying Outbound Webhooks in your server (Node.js)
import crypto from 'crypto';

export function verifyWhatsAppWebhook(req, webhookSecret) {
  const signature = req.headers['x-webhook-signature'];
  const timestamp = req.headers['x-webhook-timestamp'];
  const rawBody = req.rawBody || JSON.stringify(req.body);

  const expectedSignature = crypto
    .createHmac('sha256', webhookSecret)
    .update(rawBody)
    .digest('hex');

  return crypto.timingSafeEqual(
    Buffer.from(signature || ''),
    Buffer.from(expectedSignature)
  );
}`;

  return (
    <div className="space-y-6">
      {/* Top Banner */}
      <div className="glass-panel p-6 rounded-2xl flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h2 className="text-xl font-bold text-white tracking-tight flex items-center gap-2">
            <BookOpen className="w-5 h-5 text-brand-400" />
            Developer Integration Guide & API Reference
          </h2>
          <p className="text-xs text-gray-400 mt-1">
            Connect any web or mobile application to WhatsApp inbound verification in minutes.
          </p>
        </div>

        <a
          href="/api-docs"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold bg-brand-500 hover:bg-brand-600 text-gray-950 transition shrink-0"
        >
          <ExternalLink className="w-4 h-4" />
          Interactive Swagger UI (/api-docs)
        </a>
      </div>

      {/* Code Snippets Box */}
      <div className="glass-panel rounded-2xl overflow-hidden border border-gray-800">
        {/* Language Tabs */}
        <div className="flex items-center justify-between bg-gray-950 px-4 py-3 border-b border-gray-800">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(['node', 'python', 'php', 'curl'] as const).map(lang => (
              <button
                key={lang}
                onClick={() => setActiveLang(lang)}
                className={`px-3 py-1 rounded-lg text-xs font-semibold uppercase tracking-wider transition ${
                  activeLang === lang
                    ? 'bg-brand-500/20 text-brand-400 border border-brand-500/30'
                    : 'text-gray-400 hover:text-gray-200'
                }`}
              >
                {lang === 'node' ? 'Node.js / TS' : lang}
              </button>
            ))}
          </div>

          <button
            onClick={() => {
              const code =
                activeLang === 'node'
                  ? nodeCode
                  : activeLang === 'python'
                  ? pythonCode
                  : activeLang === 'php'
                  ? phpCode
                  : curlCode;
              handleCopy(code, 'main');
            }}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-white px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 transition"
          >
            {copiedCode === 'main' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode === 'main' ? 'Copied' : 'Copy'}
          </button>
        </div>

        {/* Code Content */}
        <div className="p-4 bg-gray-950 text-xs font-mono text-gray-200 overflow-x-auto">
          <pre>
            {activeLang === 'node' && nodeCode}
            {activeLang === 'python' && pythonCode}
            {activeLang === 'php' && phpCode}
            {activeLang === 'curl' && curlCode}
          </pre>
        </div>
      </div>

      {/* Webhook Signature Verification Box */}
      <div className="glass-panel p-6 rounded-2xl space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 text-sm font-bold text-white">
            <Shield className="w-4 h-4 text-brand-400" />
            Verifying Webhook HMAC-SHA256 Signatures
          </div>
          <button
            onClick={() => handleCopy(webhookVerificationCode, 'webhook')}
            className="flex items-center gap-1 text-xs text-gray-400 hover:text-white px-2.5 py-1 rounded-lg bg-gray-900 border border-gray-800 transition"
          >
            {copiedCode === 'webhook' ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            {copiedCode === 'webhook' ? 'Copied' : 'Copy'}
          </button>
        </div>
        <p className="text-xs text-gray-400">
          When configuring a Webhook URL for your project, every outbound verification event includes an HMAC-SHA256 signature in the <code className="text-brand-400">X-Webhook-Signature</code> header.
        </p>

        <div className="bg-gray-950 p-4 rounded-xl border border-gray-800 text-xs font-mono text-gray-300 overflow-x-auto">
          <pre>{webhookVerificationCode}</pre>
        </div>
      </div>
    </div>
  );
};
