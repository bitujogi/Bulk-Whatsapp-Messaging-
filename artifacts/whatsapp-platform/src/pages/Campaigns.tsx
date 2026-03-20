import React, { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Badge } from "@/components/ui";
import { useListCampaigns, useCreateCampaign, useDeleteCampaign, useStartCampaign, useListTemplates, useListWhatsappAccounts, useListContacts } from "@workspace/api-client-react";
import { Send, Plus, Trash2, Calendar, PlayCircle } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function Campaigns() {
  const queryClient = useQueryClient();
  const { data: campaigns, isLoading } = useListCampaigns();
  
  const [isOpen, setIsOpen] = useState(false);
  const [formData, setFormData] = useState({ campaign_name: "", template_id: 0, whatsapp_account_id: 0, contact_ids: [] as number[], schedule_time: "" });

  const createMutation = useCreateCampaign({ mutation: { onSuccess: () => { setIsOpen(false); queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] }); } }});
  const deleteMutation = useDeleteCampaign({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] }) }});
  const startMutation = useStartCampaign({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/campaigns"] }) }});

  const { data: templates } = useListTemplates();
  const { data: accounts } = useListWhatsappAccounts();
  const { data: contactsData } = useListContacts({ limit: 1000 }); // simplified for UI

  const getStatusBadge = (status: string) => {
    switch(status) {
      case 'running': return <Badge variant="warning" className="animate-pulse">Running</Badge>;
      case 'completed': return <Badge variant="success">Completed</Badge>;
      case 'failed': return <Badge variant="danger">Failed</Badge>;
      case 'draft': return <Badge variant="outline">Draft</Badge>;
      default: return <Badge variant="default">{status}</Badge>;
    }
  };

  const handleCreate = (e: React.FormEvent) => {
    e.preventDefault();
    if(formData.contact_ids.length === 0) return alert("Select at least one contact");
    createMutation.mutate({ 
      data: {
        ...formData,
        schedule_time: formData.schedule_time || null
      }
    });
  };

  const toggleContact = (id: number) => {
    setFormData(prev => ({
      ...prev,
      contact_ids: prev.contact_ids.includes(id) 
        ? prev.contact_ids.filter(x => x !== id)
        : [...prev.contact_ids, id]
    }));
  };

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Campaigns</h1>
            <p className="text-muted-foreground mt-1">Send bulk messages to your contacts.</p>
          </div>
          <Button onClick={() => setIsOpen(true)}>
            <Plus className="w-4 h-4 mr-2" /> New Campaign
          </Button>
        </div>

        <Card className="overflow-hidden border-border/60">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/10 text-sm font-medium text-muted-foreground">
                  <th className="px-6 py-4">Campaign Name</th>
                  <th className="px-6 py-4">Status</th>
                  <th className="px-6 py-4">Progress</th>
                  <th className="px-6 py-4">Created</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto" /></td></tr>
                ) : campaigns?.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">No campaigns found. Create one!</td></tr>
                ) : (
                  campaigns?.map(camp => (
                    <tr key={camp.id} className="hover:bg-muted/30 transition-colors group">
                      <td className="px-6 py-4 font-medium">
                        {camp.campaign_name}
                        <div className="text-xs text-muted-foreground font-normal mt-1 flex items-center gap-1">
                          <Send className="w-3 h-3" /> {camp.template?.name || "Unknown Template"}
                        </div>
                      </td>
                      <td className="px-6 py-4">{getStatusBadge(camp.status)}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2 text-sm">
                          <span className="text-emerald-500 font-medium">{camp.sent_count} sent</span>
                          <span className="text-muted-foreground">/</span>
                          <span className="text-muted-foreground font-medium">{camp.total_contacts} total</span>
                        </div>
                        <div className="w-32 h-1.5 bg-muted rounded-full mt-2 overflow-hidden">
                          <div className="h-full bg-primary" style={{width: `${(camp.sent_count / (camp.total_contacts || 1)) * 100}%`}} />
                        </div>
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">{formatDate(camp.created_at)}</td>
                      <td className="px-6 py-4 text-right flex justify-end gap-2">
                        {camp.status === 'draft' && (
                          <Button variant="secondary" size="sm" onClick={() => startMutation.mutate({ id: camp.id })} isLoading={startMutation.isPending}>
                            <PlayCircle className="w-4 h-4 mr-1" /> Start
                          </Button>
                        )}
                        <button 
                          onClick={() => { if(confirm("Delete campaign?")) deleteMutation.mutate({ id: camp.id }) }}
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </Card>

        <Modal isOpen={isOpen} onClose={() => setIsOpen(false)} title="Create Campaign">
          <form onSubmit={handleCreate} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Campaign Name</label>
              <Input required value={formData.campaign_name} onChange={e => setFormData(p => ({...p, campaign_name: e.target.value}))} />
            </div>
            
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-1">
                <label className="text-sm font-medium">Select Template</label>
                <select required className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={formData.template_id || ""} onChange={e => setFormData(p => ({...p, template_id: Number(e.target.value)}))}
                >
                  <option value="" disabled>Choose...</option>
                  {templates?.map(t => <option key={t.id} value={t.id}>{t.name}</option>)}
                </select>
              </div>
              <div className="space-y-1">
                <label className="text-sm font-medium">WhatsApp Account</label>
                <select required className="flex h-10 w-full rounded-xl border border-input bg-background px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                  value={formData.whatsapp_account_id || ""} onChange={e => setFormData(p => ({...p, whatsapp_account_id: Number(e.target.value)}))}
                >
                  <option value="" disabled>Choose...</option>
                  {accounts?.filter(a => a.status === 'connected').map(a => <option key={a.id} value={a.id}>{a.session_name}</option>)}
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <label className="text-sm font-medium">Schedule (Optional)</label>
              <Input type="datetime-local" value={formData.schedule_time} onChange={e => setFormData(p => ({...p, schedule_time: e.target.value}))} />
            </div>

            <div className="space-y-2">
              <label className="text-sm font-medium flex justify-between">
                <span>Select Contacts ({formData.contact_ids.length} selected)</span>
                <button type="button" className="text-primary text-xs hover:underline" onClick={() => setFormData(p => ({...p, contact_ids: contactsData?.contacts.map(c=>c.id) || []}))}>Select All</button>
              </label>
              <div className="border border-input rounded-xl h-48 overflow-y-auto p-2 bg-muted/10">
                {contactsData?.contacts.map(c => (
                  <label key={c.id} className="flex items-center gap-3 p-2 hover:bg-muted/50 rounded-lg cursor-pointer">
                    <input type="checkbox" checked={formData.contact_ids.includes(c.id)} onChange={() => toggleContact(c.id)} className="rounded text-primary focus:ring-primary" />
                    <div>
                      <p className="text-sm font-medium">{c.name}</p>
                      <p className="text-xs text-muted-foreground font-mono">{c.phone}</p>
                    </div>
                  </label>
                ))}
              </div>
            </div>

            <div className="pt-4 flex justify-end gap-3 border-t border-border mt-6">
              <Button type="button" variant="outline" onClick={() => setIsOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={createMutation.isPending}>Create Campaign</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}
