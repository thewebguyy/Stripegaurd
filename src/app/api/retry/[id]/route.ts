import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, createServerSupabaseClient } from "@/lib/supabase/server";
import { sendDunningEmail } from "@/lib/email";
import { FAILURE_STATUS } from "@/lib/constants";

export async function POST(
    req: NextRequest,
    { params }: { params: { id: string } }
) {
    const user = await getAuthenticatedUser();
    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const failureId = params.id;
    const supabase = await createServerSupabaseClient();

    // Fetch failure record
    const { data: failure, error } = await supabase
        .from("failures")
        .select("*")
        .eq("id", failureId)
        .eq("user_id", user.id) // Ensure ownership
        .single();

    if (error || !failure) {
        return NextResponse.json({ error: "Failure not found" }, { status: 404 });
    }

    if (failure.status === FAILURE_STATUS.RECOVERED) {
        return NextResponse.json({ error: "Payment already recovered" }, { status: 400 });
    }

    // Trigger Dunning Email (Manual Retry)
    const result = await sendDunningEmail({
        recipientEmail: failure.customer_email || "",
        recipientName: failure.customer_name || "Customer",
        companyName: user.user_metadata?.full_name || "StripeGuard User", // Should be organization name
        amount: failure.amount,
        currency: failure.currency,
        sequenceStep: Math.min(failure.retry_attempts + 1, 3), // Clamp to max template
        // In real app, generate a specific payment update link from Stripe
        updatePaymentUrl: "https://billing.stripe.com/p/login/test",
    });

    if (!result.success) {
        return NextResponse.json({ error: "Failed to send email" }, { status: 500 });
    }

    // Log the manual retry
    await supabase.from("retry_logs").insert({
        failure_id: failure.id,
        attempt_number: failure.retry_attempts + 1,
        status: "success", // Email sent successfully
        attempted_at: new Date().toISOString(),
    });

    // Update failure status/counts
    await supabase.from("failures").update({
        retry_attempts: failure.retry_attempts + 1,
        last_retry_at: new Date().toISOString(),
        // Keep status as retrying or move to dunning
        status: FAILURE_STATUS.RETRYING
    }).eq('id', failureId);

    return NextResponse.json({ success: true, message: "Manual retry triggered" });
}
