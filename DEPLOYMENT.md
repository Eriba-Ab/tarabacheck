# VPS Deployment Guide (Docker Compose + Caddy HTTPS + Automated Backups)

This stack runs **Taraba Progress Desk** as three lightweight services on an isolated Docker bridge network:

1. **`caddy`** (`caddy:2-alpine`) — Terminates TLS (automatic Let's Encrypt certificates), serves HTTP/2 + HTTP/3, and proxies traffic to `app:3000`.
2. **`app`** (`taraba-progress-desk:latest`) — Non-root `node:24-alpine` container serving the built React SPA and Express API with embedded `node:sqlite` (WAL mode) stored in the `taraba_data` volume.
3. **`backup`** (`taraba-progress-desk:latest`) — Runs `node dist/backup.mjs` to take online, WAL-safe, integrity-checked, gzipped SQLite snapshots (`tarabacheck-<timestamp>.sqlite.gz`) into the `taraba_backups` volume every 24 hours and prunes snapshots older than 14 days.

---

## 1. Prerequisites on Your VPS

1. **DNS:** Point an `A` (and optional `AAAA`) record for your domain (e.g., `desk.yourdomain.com`) to your VPS public IP.
2. **Firewall:** Allow inbound `22/tcp` (SSH), `80/tcp` (HTTP / ACME redirect), `443/tcp` (HTTPS), and `443/udp` (HTTP/3). Do **not** expose port `3000` publicly.
   ```bash
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw allow 443/udp
   sudo ufw enable
   ```
3. **Docker:** Install Docker Engine and the Docker Compose plugin (`docker compose version`).

---

## 2. Configure `.env`

Copy `.env.example` to `.env` on the server:

```bash
cp .env.example .env
```

Generate a strong session secret:

```bash
openssl rand -hex 32
```

Edit `.env` and set at minimum:

```env
DOMAIN="desk.yourdomain.com"
APP_URL="https://desk.yourdomain.com"
ALLOWED_ORIGIN="https://desk.yourdomain.com"
COOKIE_SECURE="true"

# Required in production (fail-closed if empty)
DESK_ACCESS_PASSWORD="your-strong-desk-password"
# Or multi-user credentials:
# DESK_USERS="admin:pass1,editor:pass2"
SESSION_SECRET="<paste-openssl-rand-hex-32-output>"

# AI Provider (set Gemini, Groq+Tavily, or both for auto-failover)
AI_PROVIDER="auto"
AI_PROVIDER_ORDER="gemini,groq-tavily"
GEMINI_API_KEY="your-gemini-key"
GEMINI_MODEL="gemini-2.5-flash"
# GROQ_API_KEY="your-groq-key"
# TAVILY_API_KEY="your-tavily-key"

# Backups
BACKUP_INTERVAL_HOURS="24"
BACKUP_RETENTION_DAYS="14"
```

---

## 3. Launch the Stack

```bash
docker compose up -d --build
```

Verify container health and logs:

```bash
docker compose ps
docker compose logs -f app caddy backup
```

Check the health endpoint through Caddy once DNS has propagated:

```bash
curl -fsS https://desk.yourdomain.com/api/health
```

---

## 4. Backup Operations & Restore

### Trigger an Immediate Manual Backup

```bash
docker compose exec backup node dist/backup.mjs --once
```

### List Stored Backups

```bash
docker compose exec backup ls -lh /backups
```

### Copy Backups Off-VPS

Run from your local workstation or a backup server via SSH/SCP, or copy to a host folder on the VPS before syncing to object storage:

```bash
mkdir -p ./host-backups
docker compose cp backup:/backups/. ./host-backups/
```

### Restore From a `.sqlite.gz` Snapshot

1. Stop the `app` and `backup` containers so no writers hold locks on `/app/data/tarabacheck.sqlite`:
   ```bash
   docker compose stop app backup
   ```
2. Decompress the snapshot and copy it into `taraba_data` (clearing any stale `-wal` / `-shm` files):
   ```bash
   gzip -dc ./host-backups/tarabacheck-YYYY-MM-DDTHH-MM-SS-SSSZ.sqlite.gz > ./restore.sqlite
   docker compose run --rm --no-deps -v "$(pwd)/restore.sqlite:/tmp/restore.sqlite:ro" app sh -c \
     "rm -f /app/data/tarabacheck.sqlite* && cp /tmp/restore.sqlite /app/data/tarabacheck.sqlite"
   rm -f ./restore.sqlite
   ```
3. Start the stack again:
   ```bash
   docker compose up -d
   ```

---

## 5. Upgrading Without Data Loss

```bash
git pull
docker compose up -d --build
```

Named volumes (`taraba_data`, `taraba_backups`, `caddy_data`, `caddy_config`) persist across rebuilds and container replacements.
