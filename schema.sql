-- ═══════════════════════════════════════════════════════════════
-- StripeGuard Database Schema
-- PostgreSQL / Supabase
--
-- Tables: users, stripe_accounts, failures, recoveries,
--         dunning_emails, card_update_logs, retry_logs
-- ═══════════════════════════════════════════════════════════════

-- Enable UUID generation
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- ─────────────── USERS ───────────────
-- Extends Supabase auth.users with app-specific profile data.
CREATE TABLE IF NOT EXISTS public.users (
  id            UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email         TEXT NOT NULL,
  full_name     TEXT,
  avatar_url    TEXT,
  plan          TEXT NOT NULL DEFAULT 'starter'
                  CHECK (plan IN ('starter', 'growth', 'scale')),
  stripe_customer_id TEXT,
  created_at    TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at    TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─────────────── STRIPE ACCOUNTS ───────────────
-- Stores Stripe Connect OAuth tokens for linked accounts.
CREATE TABLE IF NOT EXISTS public.stripe_accounts (
  id                UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id           UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stripe_account_id TEXT NOT NULL UNIQUE,
  access_token      TEXT NOT NULL,
  refresh_token     TEXT,
  scope             TEXT NOT NULL DEFAULT 'read_write',
  livemode          BOOLEAN NOT NULL DEFAULT false,
  connected_at      TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at        TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_stripe_accounts_user ON public.stripe_accounts(user_id);

-- ─────────────── FAILURES ───────────────
-- Every failed payment from Stripe webhook lands here.
CREATE TABLE IF NOT EXISTS public.failures (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  user_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stripe_account_id   TEXT NOT NULL,
  stripe_invoice_id   TEXT NOT NULL,
  stripe_customer_id  TEXT NOT NULL,
  customer_email      TEXT,
  customer_name       TEXT,
  amount              BIGINT NOT NULL,            -- in cents
  currency            TEXT NOT NULL DEFAULT 'usd',
  failure_code        TEXT,
  failure_message     TEXT,
  status              TEXT NOT NULL DEFAULT 'pending'
                        CHECK (status IN ('pending','retrying','recovered','failed','dunning')),
  retry_attempts      INTEGER NOT NULL DEFAULT 0,
  max_retries         INTEGER NOT NULL DEFAULT 3,
  next_retry_at       TIMESTAMPTZ,
  last_retry_at       TIMESTAMPTZ,
  created_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at          TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_failures_user          ON public.failures(user_id);
CREATE INDEX idx_failures_status        ON public.failures(status);
CREATE INDEX idx_failures_next_retry    ON public.failures(next_retry_at)
  WHERE next_retry_at IS NOT NULL AND status IN ('pending', 'retrying');
CREATE INDEX idx_failures_stripe_invoice ON public.failures(stripe_invoice_id);

-- ─────────────── RECOVERIES ───────────────
-- Tracks every successful payment recovery.
CREATE TABLE IF NOT EXISTS public.recoveries (
  id                    UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  failure_id            UUID NOT NULL REFERENCES public.failures(id) ON DELETE CASCADE,
  user_id               UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stripe_invoice_id     TEXT NOT NULL,
  amount_recovered      BIGINT NOT NULL,          -- in cents
  currency              TEXT NOT NULL DEFAULT 'usd',
  recovered_at          TIMESTAMPTZ NOT NULL DEFAULT now(),
  retry_attempt_number  INTEGER NOT NULL DEFAULT 1,
  method                TEXT NOT NULL DEFAULT 'auto_retry'
                          CHECK (method IN ('auto_retry','dunning','card_update','manual'))
);

CREATE INDEX idx_recoveries_user     ON public.recoveries(user_id);
CREATE INDEX idx_recoveries_failure  ON public.recoveries(failure_id);

-- ─────────────── DUNNING EMAILS ───────────────
-- Log of every dunning email sent.
CREATE TABLE IF NOT EXISTS public.dunning_emails (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  failure_id      UUID NOT NULL REFERENCES public.failures(id) ON DELETE CASCADE,
  user_id         UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  recipient_email TEXT NOT NULL,
  subject         TEXT NOT NULL,
  template_key    TEXT NOT NULL,
  sequence_step   INTEGER NOT NULL CHECK (sequence_step BETWEEN 1 AND 3),
  status          TEXT NOT NULL DEFAULT 'queued'
                    CHECK (status IN ('queued','sent','failed')),
  sent_at         TIMESTAMPTZ,
  error_message   TEXT,
  created_at      TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_dunning_failure ON public.dunning_emails(failure_id);

-- ─────────────── CARD UPDATE LOGS ───────────────
-- Simulates Stripe network token / auto card updater events.
CREATE TABLE IF NOT EXISTS public.card_update_logs (
  id                  UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  failure_id          UUID REFERENCES public.failures(id) ON DELETE SET NULL,
  user_id             UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  stripe_customer_id  TEXT NOT NULL,
  old_last_four       TEXT,
  new_last_four       TEXT,
  card_brand          TEXT,
  update_source       TEXT NOT NULL DEFAULT 'network_token',
  detected_at         TIMESTAMPTZ NOT NULL DEFAULT now()
);

-- ─────────────── RETRY LOGS ───────────────
-- Granular log of every retry attempt outcome.
CREATE TABLE IF NOT EXISTS public.retry_logs (
  id              UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  failure_id      UUID NOT NULL REFERENCES public.failures(id) ON DELETE CASCADE,
  attempt_number  INTEGER NOT NULL,
  status          TEXT NOT NULL DEFAULT 'pending'
                    CHECK (status IN ('success','failed','pending')),
  stripe_charge_id TEXT,
  error_code       TEXT,
  error_message    TEXT,
  attempted_at     TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX idx_retry_logs_failure ON public.retry_logs(failure_id);

-- ═══════════════════════════════════════════════════════════════
-- Row Level Security (RLS)
-- ═══════════════════════════════════════════════════════════════

ALTER TABLE public.users          ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stripe_accounts ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.failures       ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.recoveries     ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.dunning_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.card_update_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.retry_logs     ENABLE ROW LEVEL SECURITY;

-- Users can only see/edit their own data
CREATE POLICY users_self ON public.users
  FOR ALL USING (auth.uid() = id);

CREATE POLICY stripe_accounts_owner ON public.stripe_accounts
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY failures_owner ON public.failures
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY recoveries_owner ON public.recoveries
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY dunning_owner ON public.dunning_emails
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY card_updates_owner ON public.card_update_logs
  FOR ALL USING (auth.uid() = user_id);

CREATE POLICY retry_logs_owner ON public.retry_logs
  FOR ALL USING (auth.uid() = user_id);

-- ═══════════════════════════════════════════════════════════════
-- Trigger: auto-update `updated_at` on row changes
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION update_updated_at_column()
RETURNS TRIGGER AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER set_updated_at_users
  BEFORE UPDATE ON public.users
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_updated_at_stripe_accounts
  BEFORE UPDATE ON public.stripe_accounts
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

CREATE TRIGGER set_updated_at_failures
  BEFORE UPDATE ON public.failures
  FOR EACH ROW EXECUTE FUNCTION update_updated_at_column();

-- ═══════════════════════════════════════════════════════════════
-- Function: Auto-create user profile on signup
-- ═══════════════════════════════════════════════════════════════

CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.users (id, email, full_name, avatar_url)
  VALUES (
    NEW.id,
    NEW.email,
    NEW.raw_user_meta_data ->> 'full_name',
    NEW.raw_user_meta_data ->> 'avatar_url'
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

CREATE OR REPLACE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();
