/**
 * StripeGuard Application Constants
 *
 * Centralized configuration values used throughout the application.
 * All values that might change between environments are sourced from
 * environment variables with sensible defaults.
 */

/** Retry schedule: days after initial failure to attempt retries */
export const RETRY_SCHEDULE_DAYS = [1, 3, 7] as const;

/** Maximum number of retry attempts per failed payment */
export const MAX_RETRY_ATTEMPTS = 3;

/** Dunning email sequence days (aligned with retry schedule) */
export const DUNNING_SCHEDULE_DAYS = [1, 3, 7] as const;

/** Payment failure status values */
export const FAILURE_STATUS = {
    PENDING: "pending",
    RETRYING: "retrying",
    RECOVERED: "recovered",
    FAILED: "failed",
    DUNNING: "dunning",
} as const;

/** Dunning email status values */
export const DUNNING_STATUS = {
    QUEUED: "queued",
    SENT: "sent",
    FAILED: "failed",
} as const;

/** Stripe Connect OAuth scopes */
export const STRIPE_CONNECT_SCOPE = "read_write" as const;

/** Billing plan tiers */
export const BILLING_PLANS = {
    STARTER: {
        name: "Starter",
        price: 29,
        retriesIncluded: 1000,
        features: [
            "Up to 1,000 retries/mo",
            "Basic dunning emails",
            "Recovery dashboard",
            "Email support",
        ],
    },
    GROWTH: {
        name: "Growth",
        price: 99,
        retriesIncluded: 10000,
        features: [
            "Up to 10,000 retries/mo",
            "Custom dunning sequences",
            "Advanced analytics",
            "Priority support",
            "Card updater logs",
        ],
    },
    SCALE: {
        name: "Scale",
        price: 249,
        retriesIncluded: -1, // unlimited
        features: [
            "Unlimited retries",
            "White-label dunning",
            "API access",
            "Dedicated support",
            "Custom integrations",
        ],
    },
} as const;

/** Application metadata */
export const APP_CONFIG = {
    name: "StripeGuard",
    description:
        "Recover lost subscription revenue with automated failed payment retries and smart dunning.",
    url: process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000",
    supportEmail: "support@stripeguard.dev",
} as const;

/** Pagination defaults */
export const PAGINATION = {
    DEFAULT_PAGE_SIZE: 20,
    MAX_PAGE_SIZE: 100,
} as const;
