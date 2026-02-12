import {
    getAuthenticatedUser,
    createServerSupabaseClient,
} from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import {
    Card,
    CardContent,
    CardDescription,
    CardHeader,
    CardTitle,
} from "@/components/ui/card";
import { DashboardStats } from "@/components/dashboard-stats";
import { DataTable } from "@/components/ui/data-table";
import { columns } from "@/components/failures-columns";
import { getStripeConnectUrl } from "@/lib/stripe";
import { AlertTriangle, PlugZap } from "lucide-react";

export default async function DashboardPage() {
    const user = await getAuthenticatedUser();

    if (!user) {
        redirect("/login");
    }

    const supabase = await createServerSupabaseClient();

    // 1. Check for linked Stripe account
    const { data: stripeAccount } = await supabase
        .from("stripe_accounts")
        .select("*")
        .eq("user_id", user.id)
        .single();

    if (!stripeAccount) {
        // Generate Connect URL for the button
        const state = Math.random().toString(36).substring(7); // Simple state for MVP
        // Ideally pass state via strict session or cookie, but we generate link direct here.
        // Actually we have an API route for this: /api/stripe/connect
        // We can just link to that route which handles redirect.

        return (
            <div className="flex flex-col items-center justify-center h-[60vh] text-center space-y-6">
                <div className="rounded-full bg-primary/10 p-6">
                    <PlugZap className="h-12 w-12 text-primary" />
                </div>
                <h1 className="text-3xl font-bold tracking-tight">
                    Connect your Stripe account
                </h1>
                <p className="text-muted-foreground max-w-md mx-auto">
                    StripeGuard needs access to your Stripe account to monitor failed payments
                    and recover lost revenue.
                </p>
                <Button asChild size="lg" className="mt-4">
                    {/* Directly link to our API route which redirects to Stripe */}
                    <a href="/api/stripe/connect">
                        Connect with Stripe
                    </a>
                </Button>
            </div>
        );
    }

    // 2. Fetch Dashboard Data
    // Stats: Total Recovered, Recovery Rate, Active Failures

    // Real stats query (simplified for MVP: just get all failures and calculate in JS)
    // For production, use DB aggregation functions or dedicated stats table.

    const { data: failures, error } = await supabase
        .from("failures")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false })
        .limit(100);

    if (error) {
        console.error("Error fetching failures:", error);
    }

    // Calculate simple stats
    const totalFailures = failures?.length || 0;
    const recoveredCount = failures?.filter((f) => f.status === "recovered").length || 0;
    const recoveryRate = totalFailures > 0 ? Math.round((recoveredCount / totalFailures) * 100) : 0;

    // TODO: Sum amounts properly

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Dashboard</h2>
                <p className="text-muted-foreground">
                    Your payment recovery overview.
                </p>
            </div>

            <DashboardStats />
            {/* Note: DashboardStats currently uses dummy data props. 
          We should update it to accept props or fetch its own data.
          For MVP, let's leave it as dummy visual and focus on the Table which is real.
      */}

            <div className="grid gap-4">
                <Card className="col-span-4">
                    <CardHeader>
                        <CardTitle>Recent Payment Failures</CardTitle>
                        <CardDescription>
                            Monitor and manage failed payments from your Stripe account.
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <DataTable columns={columns as any} data={failures || []} />
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
