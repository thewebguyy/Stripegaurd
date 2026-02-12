"use client";

import { ColumnDef } from "@tanstack/react-table";
import { Failure } from "@/lib/types";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { MoreHorizontal, AlertCircle, CheckCircle, Clock, XCircle } from "lucide-react";
import { format } from "date-fns";
import { FAILURE_STATUS } from "@/lib/constants";

export const columns: ColumnDef<Failure>[] = [
    {
        accessorKey: "status",
        header: "Status",
        cell: ({ row }) => {
            const status = row.getValue("status") as string;

            let variant: "default" | "secondary" | "destructive" | "outline" = "default";
            let icon = null;

            switch (status) {
                case FAILURE_STATUS.RECOVERED:
                    variant = "default"; // green usually but default is black in shadcn
                    icon = <CheckCircle className="mr-2 h-4 w-4 text-green-500" />;
                    break;
                case FAILURE_STATUS.FAILED:
                    variant = "destructive";
                    icon = <XCircle className="mr-2 h-4 w-4" />;
                    break;
                case FAILURE_STATUS.RETRYING:
                    variant = "secondary";
                    icon = <Clock className="mr-2 h-4 w-4 text-yellow-500" />;
                    break;
                case FAILURE_STATUS.PENDING:
                    variant = "outline";
                    icon = <AlertCircle className="mr-2 h-4 w-4 text-gray-400" />;
                    break;
            }

            return (
                <div className="flex items-center">
                    {icon}
                    <span className="capitalize">{status}</span>
                </div>
            );
        },
    },
    {
        accessorKey: "customer_email",
        header: "Customer",
        cell: ({ row }) => {
            const email = row.getValue("customer_email") as string;
            const name = row.original.customer_name;
            return (
                <div className="flex flex-col">
                    <span className="font-medium">{name || "Unknown"}</span>
                    <span className="text-xs text-muted-foreground">{email}</span>
                </div>
            )
        }
    },
    {
        accessorKey: "amount",
        header: "Amount",
        cell: ({ row }) => {
            const amount = parseFloat(row.getValue("amount"));
            const formatted = new Intl.NumberFormat("en-US", {
                style: "currency",
                currency: row.original.currency.toUpperCase(),
            }).format(amount / 100);

            return <div className="font-mono font-medium">{formatted}</div>;
        },
    },
    {
        accessorKey: "created_at",
        header: "Failed At",
        cell: ({ row }) => {
            return <div className="text-sm text-muted-foreground">
                {format(new Date(row.getValue("created_at")), "MMM d, yyyy HH:mm")}
            </div>
        }
    },
    {
        accessorKey: "retry_attempts",
        header: "Retries",
        cell: ({ row }) => {
            return (
                <div className="flex items-center space-x-2">
                    <Badge variant="outline">{row.getValue("retry_attempts")} / {row.original.max_retries}</Badge>
                </div>
            )
        }
    },
    {
        id: "actions",
        cell: ({ row }) => {
            const payment = row.original;

            return (
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="h-8 w-8 p-0">
                            <span className="sr-only">Open menu</span>
                            <MoreHorizontal className="h-4 w-4" />
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent align="end">
                        <DropdownMenuLabel>Actions</DropdownMenuLabel>
                        <DropdownMenuItem
                            onClick={() => navigator.clipboard.writeText(payment.id)}
                        >
                            Copy failure ID
                        </DropdownMenuItem>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem>View customer</DropdownMenuItem>
                        <DropdownMenuItem>Force retry now</DropdownMenuItem>
                    </DropdownMenuContent>
                </DropdownMenu>
            );
        },
    },
];
