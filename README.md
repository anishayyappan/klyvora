# klyvora

**Automate Engagement. Accelerate Growth.**

klyvora is a multi-tenant ecommerce email marketing automation SaaS platform built with Next.js, TypeScript, Tailwind CSS, and Prisma, designed for **Hostinger Node.js hosting** and **Amazon SES / SMTP** email delivery.

## Quick Start (Local Development)

1. Copy `.env.example` to `.env`:
   ```bash
   cp .env.example .env
   ```
2. Install dependencies and push the database schema:
   ```bash
   npm install
   npx prisma generate
   npx prisma db push
   npm run db:seed
   ```
3. Run the test suite:
   ```bash
   npm test
   ```
4. Start the web app and durable background worker:
   ```bash
   npm run dev
   npm run worker
   ```

## Documentation

- [System Architecture](docs/architecture/system-architecture.md)
- [Database Schema & ERD](docs/architecture/database-schema.md)
- [Hostinger Deployment Guide](docs/deployment/hostinger-deployment.md)
- [Cron & Worker Setup](docs/deployment/cron-and-worker-setup.md)
- [Feature Status](docs/product/feature-status.md)
