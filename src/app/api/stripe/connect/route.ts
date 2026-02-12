import { NextRequest, NextResponse } from "next/server";
import { getStripeConnectUrl } from "@/lib/stripe";
import { getAuthenticatedUser } from "@/lib/supabase/server";

export async function GET(req: NextRequest) {
    const user = await getAuthenticatedUser();

    if (!user) {
        return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    // Generate a random state string for CSRF protection
    // In a production app, store this in a cookie or DB to verify on callback
    const state = Math.random().toString(36).substring(7);

    const url = getStripeConnectUrl(state);

    return NextResponse.redirect(url);
}
