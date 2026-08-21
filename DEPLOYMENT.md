# Production Deployment Guide: WhatsApp Inbound Auth Microservice

This guide provides step-by-step instructions for deploying the microservice on Linux VPS instances (e.g., Oracle Cloud Free Tier, DigitalOcean, Hetzner) using **Coolify** or **Docker Compose**.

---

## 📋 System Requirements

- **CPU:** 1 vCPU (x86_64 or ARM64 / Ampere A1)
- **RAM:** 512MB RAM minimum (Service typically runs under 150MB–250MB RSS)
- **Storage:** 5GB disk space for container image, logs, and SQLite database
- **OS:** Ubuntu 22.04 LTS / Debian 12 / AlmaLinux 9 / Alpine Linux
- **Docker & Docker Compose:** Installed and running

---

## Option A: Deploying with Coolify (Recommended Self-Hosted PaaS)

Coolify is an open-source, self-hosted alternative to Heroku/Netlify/Render.

### Step 1: Add New Resource in Coolify
1. Open your Coolify Dashboard.
2. Navigate to your **Project** > **Environment**.
3. Click **+ New Resource** > **Public / Private Git Repository**.
4. Paste your Git repository URL: `https://github.com/your-org/whatsapp-auth.git` (or select from your connected GitHub account).

### Step 2: Configure Build & Environment
1. Set **Build Pack** to `Dockerfile`.
2. Set **Port Exposes** to `3000`.
3. In the **Environment Variables** tab, add:
   ```env
   NODE_ENV=production
   PORT=3000
   DATA_DIR=/app/data
   ADMIN_PASSWORD=your_super_secure_admin_password_123
   BASE_URL=https://auth.yourdomain.com
   ```

### Step 3: Configure Persistent Storage
Under **Persistent Storage / Volumes**, add a volume mapping:
- **Source:** `whatsapp_auth_data` (or `/var/lib/docker/volumes/whatsapp_auth_data/_data`)
- **Destination:** `/app/data`

> [!IMPORTANT]
> The `/app/data` volume is critical. It ensures your SQLite database and paired WhatsApp Web credentials survive container rebuilds and updates.

### Step 4: Deploy & Enable SSL
1. In the **Domains** field, enter your custom domain (e.g. `auth.yourdomain.com`).
2. Coolify will automatically provision a Let's Encrypt SSL certificate via Traefik.
3. Click **Deploy**.

---

## Option B: Deploying with Direct Docker Compose on VPS

### Step 1: Install Docker & Docker Compose on Ubuntu
```bash
# Update and install Docker
curl -fsSL https://get.docker.com -o get-docker.sh
sudo sh get-docker.sh
sudo usermod -aG docker $USER
```

### Step 2: Clone and Setup Workspace
```bash
mkdir -p /opt/whatsapp-auth
cd /opt/whatsapp-auth

# Clone your repository
git clone https://github.com/your-org/whatsapp-auth.git .

# Create persistent data directory with proper permissions
mkdir -p data
```

### Step 3: Configure Environment Variables
Create `.env`:
```bash
cat << 'EOF' > .env
PORT=3000
NODE_ENV=production
DATA_DIR=/app/data
BASE_URL=https://auth.yourdomain.com
ADMIN_PASSWORD=change_this_to_a_random_secure_password_987654

RATE_LIMIT_WINDOW_MS=60000
RATE_LIMIT_MAX_REQUESTS=100
CORS_ORIGIN=*

DEFAULT_SESSION_TTL_SECONDS=300
AUTO_REPLY_ENABLED_DEFAULT=true
LOG_LEVEL=info
EOF
```

### Step 4: Launch Container
```bash
docker compose up -d --build
```

### Step 5: Verify Deployment
```bash
# Check container logs
docker compose logs -f

# Check health endpoint
curl -i http://localhost:3000/api/v1/health
```

---

## 🔒 Reverse Proxy & SSL Setup (Nginx / Caddy)

### Nginx Configuration
Place this in `/etc/nginx/sites-available/auth.yourdomain.com`:

```nginx
server {
    listen 80;
    server_name auth.yourdomain.com;
    return 301 https://$host$request_uri;
}

server {
    listen 443 ssl http2;
    server_name auth.yourdomain.com;

    ssl_certificate /etc/letsencrypt/live/auth.yourdomain.com/fullchain.pem;
    ssl_certificate_key /etc/letsencrypt/live/auth.yourdomain.com/privkey.pem;

    # SSE & WebSocket buffer optimization
    proxy_buffering off;
    proxy_cache off;
    proxy_read_timeout 86400s;
    proxy_send_timeout 86400s;

    location / {
        proxy_pass http://127.0.0.1:3000;
        proxy_http_version 1.1;
        proxy_set_header Upgrade $http_upgrade;
        proxy_set_header Connection "upgrade";
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
```

### Caddyfile (Zero-Config SSL)
```caddy
auth.yourdomain.com {
    reverse_proxy 127.0.0.1:3000 {
        # Streaming optimizations
        flush_interval -1
    }
}
```

---

## 💾 Backups & Disaster Recovery

All persistent data resides in `./data`:
1. `db.sqlite`: Stores tenant projects, hashed API keys, sessions, and activity logs.
2. `db.sqlite-wal` & `db.sqlite-shm`: SQLite WAL runtime files.
3. `baileys_auth/`: WhatsApp encryption keys, device tokens, and session credentials.

### Automated Backup Script
```bash
#!/bin/bash
BACKUP_DIR="/opt/backups/whatsapp-auth"
mkdir -p "$BACKUP_DIR"
DATE=$(date +%Y%m%d_%H%M%S)

# Use SQLite online backup API or copy with lock safety
sqlite3 /opt/whatsapp-auth/data/db.sqlite ".backup '$BACKUP_DIR/db_$DATE.sqlite'"
tar -czf "$BACKUP_DIR/baileys_auth_$DATE.tar.gz" -C /opt/whatsapp-auth/data baileys_auth

# Delete backups older than 14 days
find "$BACKUP_DIR" -type f -mtime +14 -delete
```

---

## ⚙️ Environment Variables Reference

| Variable | Default | Description |
|---|---|---|
| `PORT` | `3000` | HTTP Server port |
| `NODE_ENV` | `production` | Environment mode (`production` / `development`) |
| `DATA_DIR` | `./data` | Directory for SQLite database and WhatsApp auth files |
| `BASE_URL` | `http://localhost:3000` | Public base URL of the microservice |
| `ADMIN_PASSWORD` | *(Required)* | Secret password required to access the Admin Panel |
| `RATE_LIMIT_WINDOW_MS` | `60000` | Rate limiting window in milliseconds (1 min) |
| `RATE_LIMIT_MAX_REQUESTS` | `100` | Max requests per IP/Key per window |
| `CORS_ORIGIN` | `*` | Allowed CORS origins (e.g. `https://app.com,https://staging.com`) |
| `DEFAULT_SESSION_TTL_SECONDS` | `300` | Default session lifespan (5 minutes) |
| `LOG_LEVEL` | `info` | Logging verbosity (`debug`, `info`, `warn`, `error`) |
