import React, { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Badge } from "@/components/ui";
import { useListMessageLogs } from "@workspace/api-client-react";
import { formatDate } from "@/lib/utils";
import { ListMessageLogsStatus } from "@workspace/api-client-react/src/generated/api.schemas";

export function Logs() {
  const [statusFilter, setStatusFilter] = useState<ListMessageLogsStatus | "all">("all");
  const { data, isLoading } = useListMessageLogs(
    statusFilter !== "all" ? { status: statusFilter } : {}
  );

  return (
    <AppLayout>
      <div className="space-y-6">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Message Logs</h1>
          <p className="text-muted-foreground mt-1">Audit trail of all messages sent through the platform.</p>
        </div>

        <Card className="overflow-hidden border-border/60">
          <div className="p-4 border-b border-border bg-muted/20 flex gap-2">
            <button onClick={() => setStatusFilter("all")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${statusFilter === 'all' ? 'bg-sidebar text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>All</button>
            <button onClick={() => setStatusFilter("sent")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${statusFilter === 'sent' ? 'bg-primary text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>Sent</button>
            <button onClick={() => setStatusFilter("failed")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${statusFilter === 'failed' ? 'bg-destructive text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>Failed</button>
            <button onClick={() => setStatusFilter("pending")} className={`px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${statusFilter === 'pending' ? 'bg-amber-500 text-white' : 'bg-muted text-muted-foreground hover:bg-muted/80'}`}>Pending</button>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/5 text-sm font-medium text-muted-foreground">
                  <th className="px-6 py-4">Recipient</th>
                  <th className="px-6 py-4 w-1/2">Message Content</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Timestamp</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={4} className="px-6 py-8 text-center text-muted-foreground">Loading...</td></tr>
                ) : data?.logs.length === 0 ? (
                  <tr><td colSpan={4} className="px-6 py-12 text-center text-muted-foreground">No logs found.</td></tr>
                ) : (
                  data?.logs.map(log => (
                    <tr key={log.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-sm">{log.phone}</td>
                      <td className="px-6 py-4">
                        <div className="text-sm line-clamp-2 text-foreground/80">{log.message}</div>
                        {log.error_message && <div className="text-xs text-destructive mt-1 font-medium">{log.error_message}</div>}
                      </td>
                      <td className="px-6 py-4">
                        <Badge variant={log.status === 'sent' ? 'success' : log.status === 'failed' ? 'danger' : 'warning'} className="capitalize">
                          {log.status}
                        </Badge>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">{formatDate(log.sent_at || log.created_at)}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>
      </div>
    </AppLayout>
  );
}
