import { NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { createClient } from "@supabase/supabase-js";
import { verifyWebhookSignature } from "@/lib/stripe";
import {
    RETRY_SCHEDULE_DAYS,
    MAX_RETRY_ATTEMPTS,
    FAILURE_STATUS,
} from "@/lib/constants";
import Stripe from "stripe";
import { addDays } from "date-fns";

// Initialize Supabase Admin Client (Service Role)
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function POST(req: NextRequest) {
    const body = await req.text();
    const headersList = await headers(); // Await the headers() call
    const signature = headersList.get("stripe-signature");

    if (!signature) {
        return NextResponse.json(
            { error: "Missing stripe-signature header" },
            { status: 400 }
        );
    }

    let event: Stripe.Event;

    try {
        event = verifyWebhookSignature(body, signature);
    } catch (err) {
        console.error("Webhook signature verification failed:", err);
        return NextResponse.json(
            { error: "Invalid signature" },
            { status: 400 }
        );
    }

    try {
        switch (event.type) {
            case "invoice.payment_failed":
                await handlePaymentFailed(event.data.object as Stripe.Invoice);
                break;
            case "invoice.payment_succeeded":
                await handlePaymentSucceeded(event.data.object as Stripe.Invoice);
                break;
            // Add other events like charge.succeeded if needed for non-invoice flows
            default:
                console.log(`Unhandled event type: ${event.type}`);
        }
    } catch (error) {
        console.error(`Error handling event ${event.type}:`, error);
        return NextResponse.json(
            { error: "Internal server error handling webhook" },
            { status: 500 }
        );
    }

    return NextResponse.json({ received: true });
}

/**
 * Handle invoice.payment_failed
 * 1. Log the failure in the database.
 * 2. Calculate next retry date.
 * 3. Schedule retry/dunning if applicable.
 */
async function handlePaymentFailed(invoice: Stripe.Invoice) {
    if (!invoice.customer || !invoice.amount_due) return;

    const customerId =
        typeof invoice.customer === "string"
            ? invoice.customer
            : invoice.customer.id;

    const customerEmail = invoice.customer_email || invoice.customer_name;

    // Find the user associated with this Stripe account
    // In a real Connect scenario, the webhook comes from the connected account,
    // so we need to map the event's account ID to our user.
    // BUT: Connect webhooks are usually sent to the platform with an account ID.
    // For MVP, we assume the user provided their keys or we look up by customer ID if single-tenant simulation.
    // Let's assume standard Connect: event includes `account` property if it's from a connected account.
    // For this MVP, let's assume we are acting as the platform and we find the user via metadata or lookups.

    // SIMULATION SHORTCUT: We will try to find a user who owns this customer or default to a demo user if not found.
    // Real implementation: Look up `stripe_accounts` table by `stripe_account_id` (from event.account).

    // Check if this failure is already tracked (retry loop)
    const { data: existingFailure } = await supabaseAdmin
        .from("failures")
        .select("*")
        .eq("stripe_invoice_id", invoice.id)
        .single();

    let retryAttempts = existingFailure ? existingFailure.retry_attempts + 1 : 0;

    // Determine status
    let status = FAILURE_STATUS.PENDING;
    if (retryAttempts >= MAX_RETRY_ATTEMPTS) {
        status = FAILURE_STATUS.FAILED;
    } else {
        status = FAILURE_STATUS.RETRYING;
    }

    // Calculate next retry
    let nextRetryAt = null;
    if (status !== FAILURE_STATUS.FAILED) {
        const delayDays = RETRY_SCHEDULE_DAYS[retryAttempts] || 1;
        nextRetryAt = addDays(new Date(), delayDays).toISOString();
    }

    // Upsert Failure Record
    // We need a user_id. For the MVP validation, if we can't find a user, we might fail.
    // Let's fallback to search by customer_id if provided.

    let userId = null;
    // Try to find user by matching stripe_customer_id in users table
    const { data: user } = await supabaseAdmin
        .from("users")
        .select("id")
        .eq("stripe_customer_id", customerId)
        .single();

    if (user) {
        userId = user.id;
    } else {
        // If no user found, we might log it to a "orphan" system or just return.
        // For MVP, if we don't have a user, we can't bill them/show dashboard.
        console.warn(`No user found for Stripe customer: ${customerId}`);
        return;
    }

    const { error } = await supabaseAdmin.from("failures").upsert(
        {
            user_id: userId,
            stripe_account_id: "", // In a real app, this comes from event.account
            stripe_invoice_id: invoice.id,
            stripe_customer_id: customerId,
            customer_email: customerEmail,
            customer_name: invoice.customer_name,
            amount: invoice.amount_due,
            currency: invoice.currency,
            failure_code: invoice.last_payment_error?.code || "unknown",
            failure_message: invoice.last_payment_error?.message,
            status: status,
            retry_attempts: retryAttempts,
            max_retries: MAX_RETRY_ATTEMPTS,
            next_retry_at: nextRetryAt,
            last_retry_at: new Date().toISOString(),
        },
        { onConflict: "stripe_invoice_id" }
    );

    if (error) {
        console.error("Failed to log failure:", error);
        throw error;
    }
}

/**
 * Handle invoice.payment_succeeded
 * Mark any open failure as recovered.
 */
async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
    const { data: failure } = await supabaseAdmin
        .from("failures")
        .select("*")
        .eq("stripe_invoice_id", invoice.id)
        .single();

    if (!failure) return; // No previous failure to recover

    if (failure.status === FAILURE_STATUS.RECOVERED) return;

    // Create Recovery Record
    await supabaseAdmin.from("recoveries").insert({
        failure_id: failure.id,
        user_id: failure.user_id,
        stripe_invoice_id: invoice.id,
        amount_recovered: invoice.amount_paid,
        currency: invoice.currency,
        method: "auto_retry", // Simplified assumption
        retry_attempt_number: failure.retry_attempts + 1,
    });

    // Update Failure Status
    await supabaseAdmin
        .from("failures")
        .update({
            status: FAILURE_STATUS.RECOVERED,
            updated_at: new Date().toISOString(),
        })
        .eq("id", failure.id);
}
