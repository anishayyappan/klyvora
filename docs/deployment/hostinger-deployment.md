# klyvora — Hostinger Deployment Strategy

## 1. Supported Hostinger Environments

| Plan Type | Node.js Support | Database | Background Worker | Recommended Mode |
| :--- | :--- | :--- | :--- | :--- |
| Hostinger Business / Cloud Web Hosting | Node.js 20+ (App Manager) | MySQL / MariaDB | Hostinger Cron Job (every 1 min) | Next.js + Cron Worker (`/api/cron/process-jobs` or CLI) |
| Hostinger VPS (KVM) | Node.js 24 LTS + PM2 | PostgreSQL 16 or MySQL 8 | Persistent PM2 Worker (`npm run worker`) | Next.js + PM2 Worker |

## 2. Build & Start Commands

```bash
npm ci
npx prisma generate
npx prisma migrate deploy
npm run build
npm run start
```

## 3. Persistent Storage

- Configure `STORAGE_DIR` to point to a persistent directory outside the ephemeral build folder (e.g., `/home/<user>/klyvora-storage`).
- Do **not** use Amazon S3; all assets and CSV imports are stored on Hostinger persistent disk.

## 4. Process Recovery

- Because `queued_jobs` persists in the database with `locked_at` and `locked_by`, any worker crash or Hostinger app restart leaves unfinished jobs recoverable once their lock lease expires (default: 5 minutes).
