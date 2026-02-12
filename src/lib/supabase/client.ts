/**
 * Supabase Client Utilities
 *
 * Provides both browser-side and server-side Supabase client factories.
 * Uses @supabase/ssr for cookie-based auth in Next.js App Router.
 */

import { createBrowserClient } from "@supabase/ssr";

/**
 * Create a Supabase client for use in browser/client components.
 * Reads NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY from env.
 */
export function createClient() {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

    if (!supabaseUrl || !supabaseAnonKey) {
        throw new Error(
            "Missing Supabase environment variables: NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY are required."
        );
    }

    return createBrowserClient(supabaseUrl, supabaseAnonKey);
}
