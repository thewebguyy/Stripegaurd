import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { ArrowDown, ArrowUp, DollarSign, Activity, Percent, AlertCircle } from "lucide-react";

interface StatsCardProps {
    title: string;
    value: string;
    description: string;
    icon: React.ElementType;
    trend?: {
        value: number;
        direction: "up" | "down";
    };
    className?: string;
}

export function StatsCard({
    title,
    value,
    description,
    icon: Icon,
    trend,
    className,
}: StatsCardProps) {
    return (
        <Card className={className}>
            <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">{title}</CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
            </CardHeader>
            <CardContent>
                <div className="text-2xl font-bold">{value}</div>
                <p className="text-xs text-muted-foreground mt-1">
                    {description}
                    {trend && (
                        <span
                            className={`ml-2 inline-flex items-center ${trend.direction === "up" ? "text-green-500" : "text-red-500"
                                }`}
                        >
                            {trend.direction === "up" ? (
                                <ArrowUp className="h-3 w-3 mr-1" />
                            ) : (
                                <ArrowDown className="h-3 w-3 mr-1" />
                            )}
                            {trend.value}%
                        </span>
                    )}
                </p>
            </CardContent>
        </Card>
    );
}

export function DashboardStats() {
    // TODO: Fetch real data from API
    return (
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
            <StatsCard
                title="Total Recovered"
                value="$12,345"
                description="+15% from last month"
                icon={DollarSign}
                trend={{ value: 15, direction: "up" }}
            />
            <StatsCard
                title="Recovery Rate"
                value="42%"
                description="Auto-retries success"
                icon={Percent}
                trend={{ value: 4, direction: "up" }}
            />
            <StatsCard
                title="Active Failures"
                value="23"
                description="Currently retrying"
                icon={Activity}
            />
            <StatsCard
                title="At Risk"
                value="$3,200"
                description="Could churn in 7 days"
                icon={AlertCircle}
                trend={{ value: 2, direction: "down" }}
            />
        </div>
    );
}
