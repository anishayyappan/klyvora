# klyvora — Cron & Durable Worker Setup

klyvora uses a database-backed `queued_jobs` table instead of in-memory queues or Redis, ensuring zero lost jobs on Hostinger restarts.

## Option A: Hostinger VPS (PM2 Persistent Worker)
```bash
pm2 start "npm run worker" --name klyvora-worker
```

## Option B: Hostinger Shared / Cloud Hosting (Cron Batch Execution)
Configure a Hostinger Cron Job every 1 minute to invoke either the CLI batch runner or the authenticated HTTP cron endpoint:
```bash
curl -s -X POST https://your-domain.com/api/cron/process-jobs \
  -H "Authorization: Bearer $CRON_SECRET"
```
