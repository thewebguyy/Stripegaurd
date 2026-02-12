import { getAuthenticatedUser } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { ShieldCheck, LogOut, LayoutDashboard, Settings, CreditCard } from "lucide-react";
import { createServerSupabaseClient } from "@/lib/supabase/server";

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    const user = await getAuthenticatedUser();

    if (!user) {
        redirect("/login");
    }

    const handleSignOut = async () => {
        "use server";
        const supabase = await createServerSupabaseClient();
        await supabase.auth.signOut();
        redirect("/login");
    };

    return (
        <div className="min-h-screen bg-background text-foreground flex flex-col">
            <header className="border-b bg-card sticky top-0 z-50">
                <div className="container mx-auto px-4 h-16 flex items-center justify-between">
                    <Link href="/dashboard" className="flex items-center space-x-2">
                        <ShieldCheck className="h-6 w-6 text-primary" />
                        <span className="font-bold text-lg tracking-tight">StripeGuard</span>
                    </Link>

                    <nav className="flex items-center space-x-4">
                        <Link
                            href="/dashboard"
                            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center"
                        >
                            <LayoutDashboard className="h-4 w-4 mr-2" />
                            Overview
                        </Link>
                        <Link
                            href="/dashboard/settings"
                            className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors flex items-center"
                        >
                            <Settings className="h-4 w-4 mr-2" />
                            Settings
                        </Link>
                        <form action={handleSignOut}>
                            <Button variant="ghost" size="sm" className="text-muted-foreground hover:text-destructive">
                                <LogOut className="h-4 w-4 mr-2" />
                                Sign out
                            </Button>
                        </form>
                    </nav>
                </div>
            </header>
            <main className="flex-1 container mx-auto px-4 py-8">
                {children}
            </main>
        </div>
    );
}
