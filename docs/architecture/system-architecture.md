# klyvora — System Architecture

> **klyvora** — *Automate Engagement. Accelerate Growth.*
> Multi-tenant ecommerce email marketing automation SaaS platform.

## 1. Architectural Overview

klyvora is built as a modular, multi-tenant full-stack TypeScript application designed for **Hostinger Node.js hosting** with **external email delivery** (Amazon SES API, Amazon SES SMTP, and Generic SMTP).

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        Hostinger Node.js Hosting                        │
│                                                                         │
│  ┌──────────────────────┐    ┌───────────────────────────────────────┐  │
│  │  Next.js App Router  │    │        REST & Webhook APIs            │  │
│  │  - Dashboard & UI    │───▶│  - Auth & Workspace Isolation (RBAC)  │  │
│  │  - Visual Email      │    │  - Audience, Segments, Campaigns      │  │
│  │    Builder           │    │  - Automation Engine & Event Ingest   │  │
│  │  - Automation Canvas │    │  - WooCommerce / Shopify Webhooks     │  │
│  └──────────────────────┘    └──────────────────┬────────────────────┘  │
│                                                 │                       │
│  ┌──────────────────────┐    ┌──────────────────▼────────────────────┐  │
│  │  Durable Worker /    │◀──▶│       Prisma ORM + Database           │  │
│  │  Cron Batch Runner   │    │  (MySQL / PostgreSQL on Hostinger;    │  │
│  │  - Campaign Dispatch │    │   SQLite for local dev & CI tests)    │  │
│  │  - Automation Steps  │    └──────────────────┬────────────────────┘  │
│  │  - Store Sync        │                       │                       │
│  └──────────┬───────────┘                       │                       │
│             │                                   │                       │
│  ┌──────────▼───────────────────────────────────▼────────────────────┐  │
│  │              Hostinger Persistent Local Storage                   │  │
│  │        (/storage/uploads, email assets, import CSVs)              │  │
│  └───────────────────────────────────────────────────────────────────┘  │
└───────────────────────────────────┬─────────────────────────────────────┘
                                    │ Outbound HTTPS / SMTP (TLS)
                                    ▼
┌─────────────────────────────────────────────────────────────────────────┐
│                   External Email Delivery Providers                     │
│   ┌───────────────────┐  ┌──────────────────┐  ┌─────────────────────┐  │
│   │  Amazon SES API   │  │ Amazon SES SMTP  │  │    Generic SMTP     │  │
│   │  (@aws-sdk/sesv2) │  │   (Nodemailer)   │  │    (Nodemailer)     │  │
│   └─────────┬─────────┘  └────────┬─────────┘  └──────────┬──────────┘  │
│             └─────────────────────┴────────────────────────┘            │
│                                   │ Feedback (SNS / Webhooks)           │
│                                   ▼                                     │
│             /api/webhooks/email-provider/[provider]                     │
└─────────────────────────────────────────────────────────────────────────┘
```

## 2. Hosting & Infrastructure Decisions

### Hostinger Node.js Constraints & Mitigations
1. **No Amazon S3**: All uploaded assets (brand logos, email builder images, CSV imports) are stored on Hostinger's persistent local filesystem (`STORAGE_DIR`, defaulting to `./storage`) and served via authenticated/public asset routes.
2. **Database Portability**: Hostinger shared/cloud Node.js plans typically provide **MySQL/MariaDB**, while VPS plans support **PostgreSQL**. Using **Prisma ORM** abstracts queries cleanly. Local development and automated tests use SQLite (`file:./dev.db`) so tests run with zero external dependencies, while production switches the Prisma datasource to `mysql` or `postgresql`.
3. **Background Jobs Without Redis/In-Memory Queues**: Shared Node.js plans may restart processes or restrict long-running daemons. Therefore, klyvora uses a **durable database-backed job queue (`queued_jobs`)** with atomic row locking (`locked_at`, `locked_by`), idempotency keys, exponential backoff, and dead-letter states. Execution supports:
   - **Dedicated Worker Mode** (`npm run worker`) on VPS/Cloud plans.
   - **Cron Batch Mode** (`npm run worker:once` or authenticated `/api/cron/process-jobs`) for shared Hostinger plans.
4. **Email Delivery Separation**: Never uses Hostinger's local `sendmail` for bulk marketing. All emails route through the `EmailProvider` abstraction layer.

## 3. Core Architectural Layers

1. **Presentation Layer (`src/app`, `src/components`)**:
   - Next.js App Router with Server & Client Components.
   - Brand-aligned design system: Primary Navy `#00337C`, Growth Gold `#FFC400`, Slate neutrals `#F8FAFC`/`#0F172A`.
2. **API & Security Layer (`src/app/api`, `src/lib/auth`, `src/lib/rbac`)**:
   - Zod schema validation on all inputs.
   - Signed HTTP-only session cookies (HMAC-SHA256 / JWT) with `scrypt` password hashing.
   - Server-side workspace isolation (`workspaceId` enforced on every query).
   - Role-based access control: `OWNER`, `ADMIN`, `MARKETER`, `ANALYST`, `AGENCY_USER`, `PLATFORM_ADMIN`.
3. **Domain Services (`src/services`)**:
   - `audience/`: Contact normalization, duplicate detection, CSV import/export, consent & suppression enforcement.
   - `segmentation/`: Dynamic AST-based rule evaluator (AND/OR nested groups).
   - `campaigns/`: State machine (`DRAFT` → `SCHEDULED` → `QUEUED` → `SENDING` → `COMPLETED`), pre-send eligibility re-check.
   - `email-builder/`: Structured JSON block model → table-based responsive HTML + plain-text compiler + XSS sanitizer.
   - `email-providers/`: `EmailProvider` interface + `SesApiProvider`, `SesSmtpProvider`, `GenericSmtpProvider`.
   - `automation/`: Node-based journey engine with persistent `automation_executions`, delays, branching, and purchase exit conditions.
   - `ecommerce/`: Store adapter interface (`WooCommerceAdapter`, `ShopifyAdapter`, `GenericWebhookAdapter`) + attribution engine.
4. **Worker Layer (`src/worker`)**:
   - Polls `queued_jobs` for `CAMPAIGN_SEND`, `AUTOMATION_STEP`, `STORE_SYNC`, `WEBHOOK_DELIVERY`.
