import React, { useState, useEffect, useRef } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Input, Button, Modal } from "@/components/ui";
import {
  useListConversations,
  useGetConversation,
  useSendChatMessage,
  useListWhatsappAccounts,
  useListContacts,
} from "@workspace/api-client-react";
import { Send, User, Search, MessageCircle, Plus, AlertCircle } from "lucide-react";
import { cn, formatDate } from "@/lib/utils";
import { useQueryClient } from "@tanstack/react-query";

export function Chat() {
  const queryClient = useQueryClient();
  const { data: conversations } = useListConversations({ query: { refetchInterval: 4000 } });
  const { data: accounts } = useListWhatsappAccounts();
  const { data: contacts } = useListContacts();

  const [activePhone, setActivePhone] = useState<string | null>(null);
  const [messageText, setMessageText] = useState("");
  const [searchQuery, setSearchQuery] = useState("");
  const [sendError, setSendError] = useState<string | null>(null);
  const [isNewChatOpen, setIsNewChatOpen] = useState(false);
  const [contactSearch, setContactSearch] = useState("");

  const { data: messages, refetch: refetchMessages } = useGetConversation(
    activePhone || "",
    undefined,
    { query: { enabled: !!activePhone, refetchInterval: 3000 } }
  );

  const sendMutation = useSendChatMessage({
    mutation: {
      onSuccess: () => {
        setMessageText("");
        setSendError(null);
        refetchMessages();
        queryClient.invalidateQueries({ queryKey: ["/api/chat/conversations"] });
      },
      onError: (err: any) => {
        const msg = err?.response?.data?.message || err?.message || "Failed to send message";
        setSendError(msg);
      },
    },
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const connectedAccount = accounts?.find((a) => a.status === "connected");

  const handleSend = (e: React.FormEvent) => {
    e.preventDefault();
    setSendError(null);
    if (!messageText.trim() || !activePhone) return;
    if (!connectedAccount) {
      setSendError("No connected WhatsApp account. Please connect one in WhatsApp Accounts.");
      return;
    }
    sendMutation.mutate({
      data: {
        phone: activePhone,
        message: messageText.trim(),
        whatsapp_account_id: connectedAccount.id,
      },
    });
  };

  const startConversation = (phone: string) => {
    setActivePhone(phone);
    setIsNewChatOpen(false);
    setContactSearch("");
  };

  const filteredConversations = conversations?.filter((c) => {
    const q = searchQuery.toLowerCase();
    return (
      !q ||
      c.phone?.toLowerCase().includes(q) ||
      c.contact_name?.toLowerCase().includes(q) ||
      c.last_message?.toLowerCase().includes(q)
    );
  });

  const filteredContacts = (contacts as any)?.contacts?.filter((c: any) => {
    const q = contactSearch.toLowerCase();
    return !q || c.name?.toLowerCase().includes(q) || c.phone?.toLowerCase().includes(q);
  }) ?? [];

  const activeConv = conversations?.find((c) => c.phone === activePhone);

  return (
    <AppLayout>
      <div className="h-[calc(100vh-8rem)] flex gap-6">
        {/* Conversations List */}
        <Card className="w-80 flex-shrink-0 flex flex-col overflow-hidden border-border/60">
          <div className="p-3 border-b border-border bg-muted/20 space-y-2">
            <div className="flex items-center gap-2">
              <div className="relative flex-1">
                <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
                <input
                  placeholder="Search chats..."
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  className="w-full h-9 pl-9 pr-4 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-primary"
                />
              </div>
              <button
                onClick={() => setIsNewChatOpen(true)}
                title="New Chat"
                className="w-9 h-9 rounded-lg bg-primary text-white flex items-center justify-center hover:bg-primary/90 transition-colors flex-shrink-0"
              >
                <Plus className="w-4 h-4" />
              </button>
            </div>
            {!connectedAccount && (
              <p className="text-xs text-amber-500 flex items-center gap-1">
                <AlertCircle className="w-3 h-3" /> Connect a WhatsApp account to send messages
              </p>
            )}
          </div>

          <div className="flex-1 overflow-y-auto">
            {filteredConversations?.length === 0 ? (
              <div className="p-6 text-center text-muted-foreground text-sm">
                <MessageCircle className="w-8 h-8 mx-auto mb-2 opacity-30" />
                {searchQuery ? "No matching chats" : "No conversations yet"}
              </div>
            ) : (
              filteredConversations?.map((conv) => (
                <button
                  key={conv.phone}
                  onClick={() => setActivePhone(conv.phone)}
                  className={cn(
                    "w-full text-left p-4 border-b border-border hover:bg-muted/30 transition-colors flex gap-3",
                    activePhone === conv.phone &&
                      "bg-primary/5 hover:bg-primary/10 border-l-4 border-l-primary"
                  )}
                >
                  <div className="w-12 h-12 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <User className="w-6 h-6 text-muted-foreground" />
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex justify-between items-baseline mb-1">
                      <h4 className="font-semibold text-sm truncate">
                        {conv.contact_name || conv.phone}
                      </h4>
                      {conv.last_message_at && (
                        <span className="text-xs text-muted-foreground ml-1 shrink-0">
                          {new Date(conv.last_message_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground truncate">{conv.last_message}</p>
                  </div>
                  {(conv.unread_count ?? 0) > 0 && (
                    <div className="w-5 h-5 rounded-full bg-primary flex items-center justify-center text-[10px] font-bold text-white shrink-0 self-center">
                      {conv.unread_count}
                    </div>
                  )}
                </button>
              ))
            )}
          </div>
        </Card>

        {/* Chat Area */}
        <Card className="flex-1 flex flex-col overflow-hidden border-border/60 relative">
          {activePhone ? (
            <>
              {/* Chat Header */}
              <div className="h-16 border-b border-border bg-card/95 backdrop-blur-md px-6 flex items-center gap-4 z-10">
                <div className="w-10 h-10 rounded-full bg-muted flex items-center justify-center">
                  <User className="w-5 h-5 text-muted-foreground" />
                </div>
                <div>
                  <h3 className="font-semibold">
                    {activeConv?.contact_name || activePhone}
                  </h3>
                  <p className="text-xs text-muted-foreground font-mono">{activePhone}</p>
                </div>
              </div>

              {/* Messages */}
              <div className="flex-1 overflow-y-auto p-6 space-y-3 bg-muted/10">
                {messages?.length === 0 && (
                  <div className="text-center text-muted-foreground text-sm py-8">
                    No messages yet. Send the first one!
                  </div>
                )}
                {messages?.map((msg) => {
                  const isOutbound = msg.direction === "outbound";
                  return (
                    <div
                      key={msg.id}
                      className={cn("flex", isOutbound ? "justify-end" : "justify-start")}
                    >
                      <div
                        className={cn(
                          "max-w-[70%] rounded-2xl px-4 py-2.5 shadow-sm",
                          isOutbound
                            ? "bg-primary text-primary-foreground rounded-tr-sm"
                            : "bg-card text-foreground border border-border rounded-tl-sm"
                        )}
                      >
                        <p className="text-sm whitespace-pre-wrap leading-relaxed">{msg.message}</p>
                        <div
                          className={cn(
                            "text-[10px] mt-1 text-right",
                            isOutbound ? "text-primary-foreground/70" : "text-muted-foreground"
                          )}
                        >
                          {new Date(msg.created_at).toLocaleTimeString([], {
                            hour: "2-digit",
                            minute: "2-digit",
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
                <div ref={messagesEndRef} />
              </div>

              {/* Error Banner */}
              {sendError && (
                <div className="px-4 py-2 bg-destructive/10 border-t border-destructive/20 flex items-center gap-2 text-sm text-destructive">
                  <AlertCircle className="w-4 h-4 shrink-0" />
                  <span className="flex-1">{sendError}</span>
                  <button onClick={() => setSendError(null)} className="text-destructive/60 hover:text-destructive">✕</button>
                </div>
              )}

              {/* Input Area */}
              <div className="p-4 bg-card/95 backdrop-blur-md border-t border-border z-10">
                <form onSubmit={handleSend} className="flex gap-2 items-end">
                  <Input
                    placeholder={connectedAccount ? "Type a message..." : "Connect WhatsApp to send messages"}
                    className="flex-1 rounded-full h-12 bg-muted/50 border-transparent focus-visible:border-primary"
                    value={messageText}
                    onChange={(e) => setMessageText(e.target.value)}
                    disabled={!connectedAccount}
                  />
                  <button
                    type="submit"
                    disabled={!messageText.trim() || sendMutation.isPending || !connectedAccount}
                    className="w-12 h-12 rounded-full bg-primary text-primary-foreground flex items-center justify-center hover:bg-primary/90 transition-colors disabled:opacity-50 shadow-sm shrink-0"
                  >
                    <Send className="w-5 h-5 ml-0.5" />
                  </button>
                </form>
              </div>
            </>
          ) : (
            <div className="flex-1 flex items-center justify-center bg-muted/10">
              <div className="text-center bg-card/80 p-8 rounded-2xl backdrop-blur-sm border border-border/50 shadow-sm">
                <MessageCircle className="w-16 h-16 text-muted-foreground/30 mx-auto mb-4" />
                <h3 className="text-xl font-display font-semibold text-foreground">WaSaaS Chat</h3>
                <p className="text-muted-foreground mt-2 text-sm max-w-xs">
                  Select a conversation or click the <strong>+</strong> button to start a new chat.
                </p>
              </div>
            </div>
          )}
        </Card>
      </div>

      {/* New Chat Modal */}
      <Modal isOpen={isNewChatOpen} onClose={() => setIsNewChatOpen(false)} title="New Conversation">
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
            <input
              autoFocus
              placeholder="Search contacts by name or phone..."
              value={contactSearch}
              onChange={(e) => setContactSearch(e.target.value)}
              className="w-full h-10 pl-9 pr-4 rounded-lg border border-border bg-background text-sm focus:outline-none focus:border-primary"
            />
          </div>
          <div className="max-h-72 overflow-y-auto space-y-1">
            {filteredContacts?.length === 0 ? (
              <p className="text-sm text-muted-foreground text-center py-4">No contacts found</p>
            ) : (
              filteredContacts?.map((c) => (
                <button
                  key={c.id}
                  onClick={() => startConversation(c.phone)}
                  className="w-full text-left px-4 py-3 rounded-lg hover:bg-muted/50 transition-colors flex items-center gap-3"
                >
                  <div className="w-9 h-9 rounded-full bg-muted flex items-center justify-center shrink-0">
                    <User className="w-4 h-4 text-muted-foreground" />
                  </div>
                  <div>
                    <p className="font-medium text-sm">{c.name}</p>
                    <p className="text-xs text-muted-foreground font-mono">{c.phone}</p>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>
      </Modal>
    </AppLayout>
  );
}
