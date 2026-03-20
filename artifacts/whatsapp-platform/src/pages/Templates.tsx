import React, { useState } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Textarea, Badge } from "@/components/ui";
import {
  useListTemplates,
  useCreateTemplate,
  useUpdateTemplate,
  useDeleteTemplate,
} from "@workspace/api-client-react";
import {
  Plus,
  Trash2,
  Edit3,
  MessageSquare,
  PlusCircle,
  Link as LinkIcon,
  Phone,
  X,
  AlertTriangle,
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import {
  CreateTemplateButtonRequest,
  CreateTemplateButtonRequestButtonType,
} from "@workspace/api-client-react/src/generated/api.schemas";

type ButtonEntry = { button_text: string; button_type: CreateTemplateButtonRequestButtonType; button_url?: string };

const EMPTY_FORM = { name: "", message: "", buttons: [] as ButtonEntry[] };

export function Templates() {
  const queryClient = useQueryClient();
  const { data: templates, isLoading } = useListTemplates();

  // ── Form state ────────────────────────────────────────────────────────────
  const [modalMode, setModalMode] = useState<"create" | "edit" | null>(null);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [name, setName] = useState("");
  const [message, setMessage] = useState("");
  const [buttons, setButtons] = useState<ButtonEntry[]>([]);

  // ── Delete confirm state ──────────────────────────────────────────────────
  const [deleteTargetId, setDeleteTargetId] = useState<number | null>(null);

  // ── Mutations ─────────────────────────────────────────────────────────────
  const invalidate = () => queryClient.invalidateQueries({ queryKey: ["/api/templates"] });

  const createMutation = useCreateTemplate({
    mutation: {
      onSuccess: () => { closeModal(); invalidate(); },
    },
  });

  const updateMutation = useUpdateTemplate({
    mutation: {
      onSuccess: () => { closeModal(); invalidate(); },
    },
  });

const deleteTemplate = async (id: number) => {
  console.log("DELETE CLICKED:", id); // 👈 ADD THIS

  try {
    const res = await fetch(`http://127.0.0.1:3002/api/templates/${id}`, {
      method: "DELETE",
      credentials: "include",
    });

    const data = await res.json();

    if (data.success) {
      setDeleteTargetId(null);
      invalidate();
    } else {
      alert("Delete failed");
    }
  } catch (err) {
    console.error(err);
  }
};
  // ── Helpers ───────────────────────────────────────────────────────────────
  function openCreate() {
    setName(""); setMessage(""); setButtons([]);
    setEditingId(null);
    setModalMode("create");
  }

  function openEdit(tpl: any) {
    setName(tpl.name);
    setMessage(tpl.message);
    setButtons(
      (tpl.buttons ?? []).map((b: any) => ({
        button_text: b.button_text,
        button_type: b.button_type as CreateTemplateButtonRequestButtonType,
        button_url: b.button_url ?? "",
      }))
    );
    setEditingId(tpl.id);
    setModalMode("edit");
  }

  function closeModal() {
    setModalMode(null);
    setEditingId(null);
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const payload = { name, message, buttons };
    if (modalMode === "create") {
      createMutation.mutate({ data: payload });
    } else if (modalMode === "edit" && editingId !== null) {
      updateMutation.mutate({ id: editingId, data: payload });
    }
  }

  function updateButton(i: number, patch: Partial<ButtonEntry>) {
    setButtons((prev) => prev.map((b, idx) => (idx === i ? { ...b, ...patch } : b)));
  }

  const isSaving = createMutation.isPending || updateMutation.isPending;

  const deleteTarget = templates?.find((t: any) => t.id === deleteTargetId);

  return (
    <AppLayout>
      <div className="space-y-6">
        {/* Header */}
        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4">
          <div>
            <h1 className="text-3xl font-display font-bold text-foreground tracking-tight">
              Message Templates
            </h1>
            <p className="text-muted-foreground mt-1">Design rich interactive messages with buttons.</p>
          </div>
          <Button onClick={openCreate}>
            <Plus className="w-4 h-4 mr-2" /> Create Template
          </Button>
        </div>

        {/* Template Cards */}
        {isLoading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 animate-pulse">
            {[1, 2, 3].map((i) => <div key={i} className="h-64 bg-muted rounded-2xl" />)}
          </div>
        ) : (templates as any[])?.length === 0 ? (
          <Card className="p-12 text-center border-dashed border-2">
            <MessageSquare className="w-12 h-12 text-muted-foreground/30 mx-auto mb-4" />
            <h3 className="text-lg font-semibold">No templates yet</h3>
            <p className="text-muted-foreground mt-1 mb-6">
              Create your first template to start sending rich messages.
            </p>
            <Button onClick={openCreate}>Create Template</Button>
          </Card>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {(templates as any[])?.map((tpl) => (
              <Card
                key={tpl.id}
                className="flex flex-col h-full hover:shadow-lg transition-all hover:border-primary/30 overflow-hidden"
              >
                {/* Card top bar */}
                <div className="h-1.5 w-full bg-primary/70" />

                <div className="p-5 flex-1 flex flex-col gap-4">
                  {/* Title row */}
                  <div className="flex justify-between items-start gap-2">
                    <h3 className="font-semibold text-base leading-tight line-clamp-2 flex-1">
                      {tpl.name}
                    </h3>
                    <div className="flex gap-1 shrink-0">
                      {/* Edit button */}
                      <button
                        onClick={() => openEdit(tpl)}
                        title="Edit template"
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-primary hover:bg-primary/10 transition-colors"
                      >
                        <Edit3 className="w-4 h-4" />
                      </button>
                      {/* Delete button */}
                      <button
                        onClick={() => setDeleteTargetId(tpl.id)}
                        title="Delete template"
                        className="w-8 h-8 flex items-center justify-center rounded-lg text-muted-foreground hover:text-destructive hover:bg-destructive/10 transition-colors"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Message preview */}
                  <div className="bg-muted/30 rounded-xl p-4 flex-1 text-sm whitespace-pre-wrap text-foreground/80 leading-relaxed max-h-40 overflow-y-auto">
                    {tpl.message}
                  </div>

                  {/* Buttons preview */}
                  {tpl.buttons?.length > 0 && (
                    <div className="space-y-1.5">
                      {tpl.buttons.map((btn: any, i: number) => (
                        <div
                          key={i}
                          className="bg-background border border-primary/20 rounded-lg px-3 py-2 text-center text-sm font-medium text-primary flex items-center justify-center gap-2"
                        >
                          {btn.button_type === "url" ? (
                            <LinkIcon className="w-3.5 h-3.5" />
                          ) : btn.button_type === "phone" ? (
                            <Phone className="w-3.5 h-3.5" />
                          ) : (
                            <MessageSquare className="w-3.5 h-3.5" />
                          )}
                          {btn.button_text}
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Footer */}
                  <div className="flex items-center justify-between pt-1 border-t border-border/50">
                    <Badge variant="secondary" className="text-xs">
                      {tpl.buttons?.length ?? 0} button{tpl.buttons?.length !== 1 ? "s" : ""}
                    </Badge>
                    <span className="text-xs text-muted-foreground">
                      {new Date(tpl.created_at).toLocaleDateString()}
                    </span>
                  </div>
                </div>
              </Card>
            ))}
          </div>
        )}
      </div>

      {/* ── Create / Edit Modal ──────────────────────────────────────────────── */}
      <Modal
        isOpen={modalMode !== null}
        onClose={closeModal}
        title={modalMode === "edit" ? "Edit Template" : "Create Template"}
      >
        <form onSubmit={handleSubmit} className="space-y-5">
          {/* Name */}
          <div className="space-y-1">
            <label className="text-sm font-medium">Template Name</label>
            <Input
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="e.g. Welcome Message"
            />
          </div>

          {/* Message body */}
          <div className="space-y-1">
            <label className="text-sm font-medium flex justify-between items-center">
              <span>Message Body</span>
              <span className="text-xs text-muted-foreground font-normal">
                Supports &#123;name&#125;, &#123;phone&#125;, &#123;company&#125;
              </span>
            </label>
            <Textarea
              required
              value={message}
              onChange={(e) => setMessage(e.target.value)}
              placeholder={"Hi {name}, welcome to {company}!\n\nWe're glad to have you on board."}
              rows={6}
            />
          </div>

          {/* Buttons section */}
          <div className="space-y-3">
            <div className="flex justify-between items-center">
              <label className="text-sm font-medium">Interactive Buttons</label>
              <Button
                type="button"
                variant="outline"
                size="sm"
                onClick={() =>
                  setButtons([...buttons, { button_text: "", button_type: "url", button_url: "" }])
                }
                disabled={buttons.length >= 3}
              >
                <PlusCircle className="w-4 h-4 mr-1" /> Add Button
              </Button>
            </div>

            {buttons.length === 0 && (
              <p className="text-xs text-muted-foreground py-1">
                No buttons added — optional, max 3.
              </p>
            )}

            {buttons.map((btn, i) => (
              <div
                key={i}
                className="flex gap-2 items-start bg-muted/20 p-3 rounded-xl border border-border/50"
              >
                <div className="flex-1 space-y-2">
                  <div className="grid grid-cols-2 gap-2">
                    <Input
                      placeholder="Button Label"
                      required
                      value={btn.button_text}
                      onChange={(e) => updateButton(i, { button_text: e.target.value })}
                    />
                    <select
                      className="h-10 w-full rounded-xl border border-input bg-background px-3 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      value={btn.button_type}
                      onChange={(e) =>
                        updateButton(i, {
                          button_type: e.target.value as CreateTemplateButtonRequestButtonType,
                          button_url: "",
                        })
                      }
                    >
                      <option value="url">URL Link</option>
                      <option value="phone">Phone Number</option>
                      <option value="quick_reply">Quick Reply</option>
                    </select>
                  </div>
                  {btn.button_type !== "quick_reply" && (
                    <Input
                      placeholder={btn.button_type === "url" ? "https://..." : "+1234567890"}
                      required
                      value={btn.button_url ?? ""}
                      onChange={(e) => updateButton(i, { button_url: e.target.value })}
                    />
                  )}
                </div>
                <button
                  type="button"
                  onClick={() => setButtons(buttons.filter((_, idx) => idx !== i))}
                  className="p-2 text-muted-foreground hover:text-destructive mt-0.5 rounded-lg hover:bg-destructive/10 transition-colors"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>

          {/* Footer actions */}
          <div className="pt-4 flex justify-end gap-3 border-t border-border">
            <Button type="button" variant="outline" onClick={closeModal}>
              Cancel
            </Button>
            <Button type="submit" isLoading={isSaving}>
              {modalMode === "edit" ? "Save Changes" : "Create Template"}
            </Button>
          </div>
        </form>
      </Modal>

      {/* ── Delete Confirmation Modal ────────────────────────────────────────── */}
      <Modal
        isOpen={deleteTargetId !== null}
        onClose={() => setDeleteTargetId(null)}
        title="Delete Template"
      >
        <div className="space-y-5">
          <div className="flex gap-4 items-start">
            <div className="w-10 h-10 rounded-full bg-destructive/10 flex items-center justify-center shrink-0">
              <AlertTriangle className="w-5 h-5 text-destructive" />
            </div>
            <div>
              <p className="font-medium text-foreground">
                Delete &quot;{deleteTarget?.name}&quot;?
              </p>
              <p className="text-sm text-muted-foreground mt-1">
                This template will be permanently removed. Campaigns that used it will keep their
                existing message logs.
              </p>
            </div>
          </div>
          <div className="flex justify-end gap-3 pt-2">
            <Button variant="outline" onClick={() => setDeleteTargetId(null)}>
              Cancel
            </Button>
<Button
  variant="danger"
  onClick={() => {
    if (deleteTargetId !== null) deleteTemplate(deleteTargetId);
  }}
>
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
