import React from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Input, Button } from "@/components/ui";
import { useGetMe } from "@workspace/api-client-react";
import { User, Mail, Building2, Phone } from "lucide-react";

export function Settings() {
  const { data: user, isLoading } = useGetMe();

  return (
    <AppLayout>
      <div className="space-y-6 max-w-2xl">
        <div>
          <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Settings</h1>
          <p className="text-muted-foreground mt-1">Manage your workspace profile.</p>
        </div>

        <Card className="p-8">
          <h3 className="text-xl font-semibold mb-6 border-b border-border pb-4">Profile Information</h3>
          
          {isLoading ? (
            <div className="animate-pulse space-y-6">
               <div className="h-10 bg-muted rounded-xl w-full" />
               <div className="h-10 bg-muted rounded-xl w-full" />
            </div>
          ) : (
            <div className="space-y-6">
              <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Full Name</label>
                  <Input readOnly value={user?.name} icon={<User className="w-4 h-4" />} className="bg-muted/30" />
                </div>
                <div className="space-y-2">
                  <label className="text-sm font-medium text-muted-foreground">Company Name</label>
                  <Input readOnly value={user?.company_name} icon={<Building2 className="w-4 h-4" />} className="bg-muted/30" />
                </div>
              </div>
              
              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Email Address</label>
                <Input readOnly value={user?.email} icon={<Mail className="w-4 h-4" />} className="bg-muted/30" />
              </div>

              <div className="space-y-2">
                <label className="text-sm font-medium text-muted-foreground">Phone Number</label>
                <Input readOnly value={user?.phone || ""} placeholder="Not provided" icon={<Phone className="w-4 h-4" />} className="bg-muted/30" />
              </div>

              <div className="space-y-2 pt-4 border-t border-border">
                <label className="text-sm font-medium text-muted-foreground">Role</label>
                <div>
                  <span className="inline-flex items-center rounded-full bg-primary/10 px-3 py-1 text-sm font-medium text-primary capitalize">
                    {user?.role} Workspace
                  </span>
                </div>
              </div>
              
              <div className="pt-6">
                <Button disabled className="opacity-50">Save Changes</Button>
                <p className="text-xs text-muted-foreground mt-2">Profile editing is managed by the system administrator.</p>
              </div>
            </div>
          )}
        </Card>
      </div>
    </AppLayout>
  );
}
