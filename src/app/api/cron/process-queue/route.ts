import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { FAILURE_STATUS } from "@/lib/constants";

// Use Service Role for background jobs (bypass RLS)
const supabaseAdmin = createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.SUPABASE_SERVICE_ROLE_KEY!
);

export async function GET(req: NextRequest) {
    // 1. Verify Authorization
    const authHeader = req.headers.get("authorization");
    if (authHeader !== `Bearer ${process.env.CRON_SECRET}`) {
        return new NextResponse("Unauthorized", { status: 401 });
    }

    // 2. Find Pending Retries due now
    const { data: failures, error } = await supabaseAdmin
        .from("failures")
        .select("*")
        .eq("status", FAILURE_STATUS.RETRYING)
        .lte("next_retry_at", new Date().toISOString())
        .limit(50); // Batch size

    if (error) {
        console.error("Cron Error:", error);
        return NextResponse.json({ error: error.message }, { status: 500 });
    }

    const processed = [];

    for (const failure of failures) {
        try {
            // 3. Process each failure:
            // - Send Dunning Email (if user has enabled it)
            // - Or simulate card update check
            // - Or trigger stripe invoice retry via API

            console.log(`Processing failure ${failure.id}...`);

            // For MVP simulation: mark as processed and schedule next or fail
            // In real MVP: Call sendDunningEmail() here.

            // Update next retry time or fail if max reached
            const nextAttempt = failure.retry_attempts + 1;
            let newStatus = FAILURE_STATUS.RETRYING;
            let nextRetry = null;

            if (nextAttempt >= failure.max_retries) {
                newStatus = FAILURE_STATUS.FAILED;
            } else {
                // Simple linear backoff for MVP or use RETRY_SCHEDULE_DAYS
                // const days = RETRY_SCHEDULE_DAYS[nextAttempt] || 7;
                // nextRetry = addDays(new Date(), days);
                // We'll skip complex date math here for brevity, assume +3 days
                const d = new Date();
                d.setDate(d.getDate() + 3);
                nextRetry = d.toISOString();
            }

            await supabaseAdmin
                .from("failures")
                .update({
                    retry_attempts: nextAttempt,
                    status: newStatus,
                    last_retry_at: new Date().toISOString(),
                    next_retry_at: nextRetry,
                })
                .eq("id", failure.id);

            processed.push(failure.id);
        } catch (err) {
            console.error(`Failed to process ${failure.id}`, err);
        }
    }

    return NextResponse.json({
        success: true,
        processedCount: processed.length,
        processedIds: processed,
    });
}
