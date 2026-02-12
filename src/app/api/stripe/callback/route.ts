import { NextRequest, NextResponse } from "next/server";
import { getAuthenticatedUser, createServerSupabaseClient } from "@/lib/supabase/server";
import { getStripeClient } from "@/lib/stripe";

export async function GET(req: NextRequest) {
    const user = await getAuthenticatedUser();
    const searchParams = req.nextUrl.searchParams;
    const code = searchParams.get("code");
    const error = searchParams.get("error");

    if (error) {
        return NextResponse.redirect(new URL("/dashboard?error=access_denied", req.url));
    }

    if (!user || !code) {
        return NextResponse.redirect(new URL("/login", req.url));
    }

    const stripe = getStripeClient();

    try {
        const response = await stripe.oauth.token({
            grant_type: "authorization_code",
            code,
        });

        const connectedAccountId = response.stripe_user_id; // e.g. acct_12345
        const accessToken = response.access_token;
        const refreshToken = response.refresh_token; // May be undefined for some flows
        const scope = response.scope;
        const livemode = response.livemode; // Check if user connected in test mode

        if (!connectedAccountId || !accessToken) {
            throw new Error("Invalid response from Stripe OAuth");
        }

        const supabase = await createServerSupabaseClient();

        // Store the account details
        const { error: dbError } = await supabase.from("stripe_accounts").upsert({
            user_id: user.id,
            stripe_account_id: connectedAccountId,
            access_token: accessToken,
            refresh_token: refreshToken || null,
            scope: scope || "read_write",
            livemode: livemode,
            connected_at: new Date().toISOString(),
            updated_at: new Date().toISOString(),
        }, { onConflict: "stripe_account_id" });

        if (dbError) {
            console.error("Failed to save Stripe account:", dbError);
            return NextResponse.redirect(new URL("/dashboard?error=db_save_failed", req.url));
        }

        return NextResponse.redirect(new URL("/dashboard?success=connected", req.url));

    } catch (err) {
        console.error("Stripe OAuth error:", err);
        return NextResponse.redirect(new URL("/dashboard?error=oauth_failed", req.url));
    }
}
