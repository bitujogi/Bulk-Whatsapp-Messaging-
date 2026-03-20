import React, { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Textarea, Badge } from "@/components/ui";
import { useListContacts, useCreateContact, useDeleteContact, useImportContacts } from "@workspace/api-client-react";
import { Search, Plus, Upload, Trash2, MoreVertical, FileText } from "lucide-react";
import { formatDate } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function Contacts() {
  const queryClient = useQueryClient();
  const [search, setSearch] = useState("");
  const { data, isLoading } = useListContacts({ search });
  
  const [isAddOpen, setIsAddOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  
  const createContact = useCreateContact({ mutation: { onSuccess: () => { setIsAddOpen(false); queryClient.invalidateQueries({ queryKey: ["/api/contacts"] }); } }});
  const deleteContact = useDeleteContact({ mutation: { onSuccess: () => queryClient.invalidateQueries({ queryKey: ["/api/contacts"] }) }});
  const importContacts = useImportContacts({ mutation: { onSuccess: () => { setIsImportOpen(false); queryClient.invalidateQueries({ queryKey: ["/api/contacts"] }); } }});

  const [formData, setFormData] = useState({ name: "", phone: "", tags: "" });
  const [csvData, setCsvData] = useState("");

  return (
    <AppLayout>
      <div className="space-y-6">
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">Contacts</h1>
            <p className="text-muted-foreground mt-1">Manage your audience and segments.</p>
          </div>
          <div className="flex items-center gap-3 w-full sm:w-auto">
            <Button variant="outline" onClick={() => setIsImportOpen(true)}>
              <Upload className="w-4 h-4 mr-2" /> Import CSV
            </Button>
            <Button onClick={() => setIsAddOpen(true)}>
              <Plus className="w-4 h-4 mr-2" /> Add Contact
            </Button>
          </div>
        </div>

        <Card className="overflow-hidden border-border/60">
          <div className="p-4 border-b border-border bg-muted/20 flex gap-4 items-center">
            <div className="relative flex-1 max-w-md">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
              <input 
                placeholder="Search contacts..." 
                className="w-full h-10 pl-9 pr-4 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-primary focus:ring-1 focus:ring-primary transition-all"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
              />
            </div>
          </div>
          
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-border bg-muted/10 text-sm font-medium text-muted-foreground">
                  <th className="px-6 py-4">Name</th>
                  <th className="px-6 py-4">Phone Number</th>
                  <th className="px-6 py-4">Tags</th>
                  <th className="px-6 py-4">Added On</th>
                  <th className="px-6 py-4 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {isLoading ? (
                  <tr><td colSpan={5} className="px-6 py-8 text-center text-muted-foreground"><div className="animate-spin w-6 h-6 border-2 border-primary border-t-transparent rounded-full mx-auto" /></td></tr>
                ) : data?.contacts.length === 0 ? (
                  <tr><td colSpan={5} className="px-6 py-12 text-center text-muted-foreground">
                    <UsersIcon className="w-12 h-12 mx-auto text-muted-foreground/30 mb-3" />
                    No contacts found. Add some or import a CSV.
                  </td></tr>
                ) : (
                  data?.contacts.map(contact => (
                    <tr key={contact.id} className="hover:bg-muted/30 transition-colors group">
                      <td className="px-6 py-4 font-medium">{contact.name}</td>
                      <td className="px-6 py-4 font-mono text-sm">{contact.phone}</td>
                      <td className="px-6 py-4">
                        {contact.tags ? <Badge variant="outline">{contact.tags}</Badge> : <span className="text-muted-foreground text-sm">-</span>}
                      </td>
                      <td className="px-6 py-4 text-sm text-muted-foreground">{formatDate(contact.created_at)}</td>
                      <td className="px-6 py-4 text-right">
                        <button 
                          onClick={() => { if(confirm("Delete contact?")) deleteContact.mutate({ id: contact.id }) }}
                          className="p-2 text-muted-foreground hover:text-destructive hover:bg-destructive/10 rounded-md transition-colors opacity-0 group-hover:opacity-100"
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
          
          {data && data.total > data.limit && (
            <div className="p-4 border-t border-border flex justify-between items-center text-sm text-muted-foreground">
              <span>Showing {data.contacts.length} of {data.total}</span>
              <div className="flex gap-2">
                <Button variant="outline" size="sm" disabled>Previous</Button>
                <Button variant="outline" size="sm">Next</Button>
              </div>
            </div>
          )}
        </Card>

        {/* Add Contact Modal */}
        <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add New Contact">
          <form onSubmit={(e) => { e.preventDefault(); createContact.mutate({ data: formData }); }} className="space-y-4">
            <div className="space-y-1">
              <label className="text-sm font-medium">Name</label>
              <Input required value={formData.name} onChange={e => setFormData(p => ({...p, name: e.target.value}))} placeholder="John Doe" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Phone Number (with country code)</label>
              <Input required value={formData.phone} onChange={e => setFormData(p => ({...p, phone: e.target.value}))} placeholder="+1234567890" />
            </div>
            <div className="space-y-1">
              <label className="text-sm font-medium">Tags (Optional)</label>
              <Input value={formData.tags} onChange={e => setFormData(p => ({...p, tags: e.target.value}))} placeholder="VIP, Customer, Leads" />
            </div>
            <div className="pt-4 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setIsAddOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={createContact.isPending}>Save Contact</Button>
            </div>
          </form>
        </Modal>

        {/* Import CSV Modal */}
        <Modal isOpen={isImportOpen} onClose={() => setIsImportOpen(false)} title="Import Contacts (CSV)">
          <form onSubmit={(e) => { e.preventDefault(); importContacts.mutate({ data: { csv_data: csvData } }); }} className="space-y-4">
            <div className="bg-blue-500/10 text-blue-700 p-3 rounded-lg flex items-start gap-3 text-sm">
              <FileText className="w-5 h-5 shrink-0" />
              <p>Paste your CSV data below. Ensure it has two columns: <strong>name</strong> and <strong>phone</strong>.</p>
            </div>
            <Textarea 
              required 
              rows={8}
              value={csvData} 
              onChange={e => setCsvData(e.target.value)} 
              placeholder="John Doe,+1234567890&#10;Jane Smith,+0987654321" 
              className="font-mono text-sm"
            />
            <div className="pt-4 flex justify-end gap-3">
              <Button type="button" variant="outline" onClick={() => setIsImportOpen(false)}>Cancel</Button>
              <Button type="submit" isLoading={importContacts.isPending}>Import Now</Button>
            </div>
          </form>
        </Modal>
      </div>
    </AppLayout>
  );
}

function UsersIcon(props: any) {
  return <svg {...props} xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinelinejoin="round"><path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>;
}
