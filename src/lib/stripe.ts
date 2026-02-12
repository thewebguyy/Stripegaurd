/**
 * Stripe Client Utilities
 *
 * Provides initialized Stripe instance and webhook signature verification.
 * All Stripe-related operations should use this module.
 */

import Stripe from "stripe";

let stripeInstance: Stripe | null = null;

/**
 * Get or create the Stripe client singleton.
 * Uses STRIPE_SECRET_KEY from environment.
 */
export function getStripeClient(): Stripe {
    if (stripeInstance) {
        return stripeInstance;
    }

    const secretKey = process.env.STRIPE_SECRET_KEY;

    if (!secretKey) {
        throw new Error(
            "Missing STRIPE_SECRET_KEY environment variable. Please set it in your .env.local file."
        );
    }

    stripeInstance = new Stripe(secretKey, {
        apiVersion: "2024-12-18.acacia",
        typescript: true,
        appInfo: {
            name: "StripeGuard",
            version: "1.0.0",
            url: "https://stripeguard.dev",
        },
    });

    return stripeInstance;
}

/**
 * Verify Stripe webhook signature.
 *
 * @param payload - Raw request body string
 * @param signature - Stripe-Signature header value
 * @returns Verified Stripe event
 * @throws Error if signature verification fails
 */
export function verifyWebhookSignature(
    payload: string,
    signature: string
): Stripe.Event {
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
        throw new Error(
            "Missing STRIPE_WEBHOOK_SECRET environment variable. Required for webhook signature verification."
        );
    }

    const stripe = getStripeClient();

    try {
        return stripe.webhooks.constructEvent(payload, signature, webhookSecret);
    } catch (err) {
        const message =
            err instanceof Error ? err.message : "Unknown verification error";
        throw new Error(`Webhook signature verification failed: ${message}`);
    }
}

/**
 * Create Stripe Connect OAuth URL for account linking.
 *
 * @param state - CSRF protection state parameter
 * @returns Full Stripe OAuth authorization URL
 */
export function getStripeConnectUrl(state: string): string {
    const clientId = process.env.STRIPE_CLIENT_ID;
    const redirectUri = `${process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000"}/api/stripe/callback`;

    if (!clientId) {
        throw new Error(
            "Missing STRIPE_CLIENT_ID environment variable. Required for Stripe Connect."
        );
    }

    const params = new URLSearchParams({
        response_type: "code",
        client_id: clientId,
        scope: "read_write",
        redirect_uri: redirectUri,
        state,
    });

    return `https://connect.stripe.com/oauth/authorize?${params.toString()}`;
}
