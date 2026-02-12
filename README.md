# StripeGuard

**Zero-config Stripe payment recovery for SaaS.**
Automated retries, dunning emails, and revenue recovery analytics.

## Features

- **Automated Retries**: Intelligent retry logic (Day 1, 3, 7) with exponential backoff.
- **Smart Dunning**: Customizable 3-step email sequences via Resend.
- **Dashboard**: Real-time analytics on recovered revenue and failure rates.
- **Stripe Connect**: Zero-config setup for your users via OAuth.
- **Secure**: Built with Supabase RLS and Next.js 14 Server Actions.

## Tech Stack

- **Framework**: Next.js 14 (App Router)
- **Language**: TypeScript
- **Database**: Supabase (PostgreSQL)
- **Auth**: Supabase Auth (Magic Link) + Stripe Connect
- **Payments**: Stripe Webhooks & API
- **Emails**: Resend
- **UI**: Tailwind CSS + Shadcn UI (Terminal Theme)

## Getting Started

### 1. Environment Setup

Copy `.env.example` to `.env.local` and fill in your keys:

```bash
cp .env.example .env.local
```

You need keys from:
- [Supabase](https://supabase.com)
- [Stripe](https://dashboard.stripe.com/apikeys)
- [Resend](https://resend.com/api-keys)

### 2. Database Setup

Run the `schema.sql` file in your Supabase SQL Editor to create the tables, RLS policies, and triggers.

### 3. Install Dependencies

```bash
npm install
```

### 4. Run Development Server

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to see the app.

## Project Structure

- `src/app/api`: API routes (Webhooks, Cron, OAuth, Retries)
- `src/components`: UI components (Shadcn + Custom)
- `src/lib`: Utilities (Stripe, Supabase, Email, Constants)
- `schema.sql`: Database definition

## Deployment

Deploy to Vercel:

1. Push to GitHub.
2. Import project in Vercel.
3. Add Environment Variables from `.env.local`.
4. Deploy!

## Cron Jobs

To run the retry queue, set up a Cron Job (e.g., GitHub Actions, Vercel Cron) to hit:

`GET /api/cron/process-queue`

Include the header: `Authorization: Bearer <YOUR_CRON_SECRET>`
