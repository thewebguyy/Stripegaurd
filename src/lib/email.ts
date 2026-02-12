/**
 * Resend Email Client
 *
 * Handles all outbound email through the Resend API.
 * Used primarily for dunning email sequences.
 */

import { Resend } from "resend";

let resendInstance: Resend | null = null;

/**
 * Get or create the Resend client singleton.
 */
function getResendClient(): Resend {
    if (resendInstance) {
        return resendInstance;
    }

    const apiKey = process.env.RESEND_API_KEY;

    if (!apiKey) {
        throw new Error(
            "Missing RESEND_API_KEY environment variable. Required for sending dunning emails."
        );
    }

    resendInstance = new Resend(apiKey);
    return resendInstance;
}

/**
 * Dunning email template data
 */
interface DunningEmailData {
    recipientEmail: string;
    recipientName: string;
    companyName: string;
    amount: number;
    currency: string;
    invoiceUrl?: string;
    updatePaymentUrl?: string;
    sequenceStep: number;
}

/**
 * Dunning email templates for the 3-step sequence.
 */
const DUNNING_TEMPLATES = {
    1: {
        subject: "⚠️ Action needed: Your payment of {{amount}} failed",
        body: `Hi {{name}},

We noticed that your recent payment of {{amount}} {{currency}} for {{company}} couldn't be processed.

This can happen for a number of reasons—an expired card, insufficient funds, or a temporary bank issue.

**No worries!** We'll automatically retry this payment in a couple of days. In the meantime, you can update your payment method to ensure uninterrupted service:

{{updatePaymentUrl}}

If you have any questions, just reply to this email.

Best,
The {{company}} Team`,
    },
    2: {
        subject: "🔄 Payment retry #2: Please update your card for {{company}}",
        body: `Hi {{name}},

This is a friendly reminder that your payment of {{amount}} {{currency}} is still outstanding. We've attempted to process it but weren't successful.

**To avoid any service interruption**, please update your payment information:

{{updatePaymentUrl}}

We'll make one final retry attempt in 4 days if the issue isn't resolved.

Thanks for being a valued customer!

Best,
The {{company}} Team`,
    },
    3: {
        subject: "🚨 Final notice: Your {{company}} subscription is at risk",
        body: `Hi {{name}},

We've been unable to process your payment of {{amount}} {{currency}} after multiple attempts. This is our final attempt to collect payment before your subscription is affected.

**Please take action now** to keep your account active:

{{updatePaymentUrl}}

If you're experiencing financial difficulties or have questions about your account, please don't hesitate to reach out. We're here to help!

Best,
The {{company}} Team`,
    },
} as const;

/**
 * Send a dunning email at the specified sequence step.
 *
 * @param data - Email template data
 * @returns Resend response with email ID
 */
export async function sendDunningEmail(data: DunningEmailData) {
    const resend = getResendClient();
    const fromEmail = process.env.RESEND_FROM_EMAIL || "billing@stripeguard.dev";
    const template =
        DUNNING_TEMPLATES[data.sequenceStep as keyof typeof DUNNING_TEMPLATES];

    if (!template) {
        throw new Error(
            `Invalid dunning sequence step: ${data.sequenceStep}. Must be 1, 2, or 3.`
        );
    }

    const formattedAmount = new Intl.NumberFormat("en-US", {
        style: "currency",
        currency: data.currency.toUpperCase(),
    }).format(data.amount / 100);

    const subject = template.subject
        .replace("{{amount}}", formattedAmount)
        .replace("{{company}}", data.companyName);

    const body = template.body
        .replace(/\{\{name\}\}/g, data.recipientName || "there")
        .replace(/\{\{amount\}\}/g, formattedAmount)
        .replace(/\{\{currency\}\}/g, data.currency.toUpperCase())
        .replace(/\{\{company\}\}/g, data.companyName)
        .replace(
            /\{\{updatePaymentUrl\}\}/g,
            data.updatePaymentUrl || "https://billing.stripe.com"
        );

    try {
        const response = await resend.emails.send({
            from: `${data.companyName} via StripeGuard <${fromEmail}>`,
            to: [data.recipientEmail],
            subject,
            text: body,
        });

        return {
            success: true,
            emailId: response.data?.id,
        };
    } catch (err) {
        const message =
            err instanceof Error ? err.message : "Unknown email sending error";
        console.error(`[StripeGuard] Failed to send dunning email: ${message}`);
        return {
            success: false,
            error: message,
        };
    }
}
