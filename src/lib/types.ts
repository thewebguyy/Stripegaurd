/**
 * StripeGuard Type Definitions
 *
 * Centralized types for database models, API request/response shapes,
 * and component props used throughout the application.
 */

/* ─────────────── Database Models ─────────────── */

export interface User {
    id: string;
    email: string;
    full_name: string | null;
    avatar_url: string | null;
    plan: "starter" | "growth" | "scale";
    stripe_customer_id: string | null;
    created_at: string;
    updated_at: string;
}

export interface StripeAccount {
    id: string;
    user_id: string;
    stripe_account_id: string;
    access_token: string;
    refresh_token: string | null;
    scope: string;
    livemode: boolean;
    connected_at: string;
    updated_at: string;
}

export interface Failure {
    id: string;
    user_id: string;
    stripe_account_id: string;
    stripe_invoice_id: string;
    stripe_customer_id: string;
    customer_email: string | null;
    customer_name: string | null;
    amount: number;
    currency: string;
    failure_code: string | null;
    failure_message: string | null;
    status: FailureStatus;
    retry_attempts: number;
    max_retries: number;
    next_retry_at: string | null;
    last_retry_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface Recovery {
    id: string;
    failure_id: string;
    user_id: string;
    stripe_invoice_id: string;
    amount_recovered: number;
    currency: string;
    recovered_at: string;
    retry_attempt_number: number;
    method: "auto_retry" | "dunning" | "card_update" | "manual";
}

export interface DunningEmail {
    id: string;
    failure_id: string;
    user_id: string;
    recipient_email: string;
    subject: string;
    template_key: string;
    sequence_step: number;
    status: "queued" | "sent" | "failed";
    sent_at: string | null;
    error_message: string | null;
    created_at: string;
}

export interface CardUpdateLog {
    id: string;
    failure_id: string;
    user_id: string;
    stripe_customer_id: string;
    old_last_four: string | null;
    new_last_four: string | null;
    card_brand: string | null;
    update_source: string;
    detected_at: string;
}

export interface RetryLog {
    id: string;
    failure_id: string;
    attempt_number: number;
    status: "success" | "failed" | "pending";
    stripe_charge_id: string | null;
    error_code: string | null;
    error_message: string | null;
    attempted_at: string;
}

/* ─────────────── Status Enums ─────────────── */

export type FailureStatus =
    | "pending"
    | "retrying"
    | "recovered"
    | "failed"
    | "dunning";

export type DunningEmailStatus = "queued" | "sent" | "failed";

/* ─────────────── API Request/Response Types ─────────────── */

export interface ApiResponse<T = unknown> {
    success: boolean;
    data?: T;
    error?: string;
    message?: string;
}

export interface PaginatedResponse<T> {
    items: T[];
    total: number;
    page: number;
    pageSize: number;
    totalPages: number;
}

export interface FailuresQueryParams {
    page?: number;
    pageSize?: number;
    status?: FailureStatus;
    search?: string;
    sortBy?: "created_at" | "amount" | "status" | "retry_attempts";
    sortOrder?: "asc" | "desc";
}

export interface StripeConnectRequest {
    code: string;
    state: string;
}

export interface RetryRequest {
    failure_id: string;
}

/* ─────────────── Dashboard / Analytics Types ─────────────── */

export interface DashboardStats {
    totalFailures: number;
    totalRecovered: number;
    recoveryRate: number;
    amountAtRisk: number;
    amountRecovered: number;
    activeRetries: number;
    dunningEmailsSent: number;
    avgRecoveryTime: number;
}

export interface TimeSeriesDataPoint {
    date: string;
    failures: number;
    recoveries: number;
    amount_failed: number;
    amount_recovered: number;
}

export interface RecoveryMethodBreakdown {
    method: string;
    count: number;
    amount: number;
    percentage: number;
}

/* ─────────────── Dunning Email Templates ─────────────── */

export interface DunningTemplate {
    key: string;
    name: string;
    subject: string;
    body: string;
    sequence_step: number;
    delay_days: number;
}

/* ─────────────── Component Props ─────────────── */

export interface StatsCardProps {
    title: string;
    value: string | number;
    subtitle?: string;
    icon?: React.ReactNode;
    trend?: {
        value: number;
        direction: "up" | "down";
    };
    variant?: "default" | "success" | "danger" | "warning";
}

export interface FailureRowProps {
    failure: Failure;
    onRetry?: (id: string) => void;
}
