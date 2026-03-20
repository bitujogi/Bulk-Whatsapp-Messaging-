import React, { useState, useEffect } from "react";
import { AppLayout } from "@/components/AppLayout";
import { Card, Button, Input, Modal, Badge } from "@/components/ui";
import {
  useListWhatsappAccounts,
  useCreateWhatsappAccount,
  useDisconnectWhatsapp,
  useGetWhatsappQR,
  useGetWhatsappStatus
} from "@workspace/api-client-react";
import {
  Smartphone,
  Plus,
  RefreshCw,
  Trash2,
  ShieldCheck,
  AlertCircle
} from "lucide-react";
import { useQueryClient } from "@tanstack/react-query";
import { formatDate } from "@/lib/utils";

/* ================= QR COMPONENT ================= */
function QRPane({ accountId, onClose }: { accountId: number, onClose: () => void }) {
  const queryClient = useQueryClient();

  const { data: qrData, isLoading: qrLoading } = useGetWhatsappQR(accountId, {
    query: { refetchInterval: 5000 }
  });

  const { data: statusData } = useGetWhatsappStatus(accountId, {
    query: { refetchInterval: 3000 }
  });

  useEffect(() => {
    if (statusData?.status === "connected") {
      queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      onClose();
    }
  }, [statusData?.status]);

  return (
    <div className="text-center p-6 flex flex-col items-center">
      <Smartphone className="w-12 h-12 text-primary mb-4" />
      <h3 className="text-xl font-bold mb-2">Scan to Connect</h3>

      <div className="bg-white p-4 rounded-2xl min-w-[250px] min-h-[250px] flex items-center justify-center">
        {qrLoading ? (
          <RefreshCw className="w-8 h-8 animate-spin" />
        ) : qrData?.qr_code ? (
          <img
            src={qrData.qr_code.startsWith("data:")
              ? qrData.qr_code
              : `data:image/png;base64,${qrData.qr_code}`}
            className="w-64 h-64"
          />
        ) : (
          <AlertCircle className="w-8 h-8 text-red-500" />
        )}
      </div>
    </div>
  );
}

/* ================= MAIN COMPONENT ================= */
export function WhatsApp() {
  const queryClient = useQueryClient();
  const { data: accounts, isLoading } = useListWhatsappAccounts();

  const [isAddOpen, setIsAddOpen] = useState(false);
  const [sessionName, setSessionName] = useState("");
  const [activeQrAccount, setActiveQrAccount] = useState<number | null>(null);

  /* ================= CREATE ================= */
  const createMutation = useCreateWhatsappAccount({
    mutation: {
      onSuccess: (data) => {
        setIsAddOpen(false);
        setSessionName("");
        setActiveQrAccount(data.id);
        queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      }
    }
  });

  /* ================= DISCONNECT ================= */
  const disconnectMutation = useDisconnectWhatsapp({
    mutation: {
      onSuccess: () => {
        queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      }
    }
  });

  /* ================= DELETE FUNCTION (FIXED) ================= */
  const deleteAccount = async (id: number) => {
    try {
      console.log("DELETE CLICKED:", id);

      const res = await fetch(`http://127.0.0.1:3002/api/whatsapp/accounts/${id}`, {
        method: "DELETE",
        credentials: "include",
      });

      const data = await res.json();
      console.log("DELETE RESPONSE:", data);

      if (data.success) {
        alert("Deleted successfully");
        queryClient.invalidateQueries({ queryKey: ["/api/whatsapp/accounts"] });
      } else {
        alert("Delete failed");
      }
    } catch (err) {
      console.error(err);
    }
  };

  /* ================= UI ================= */
  return (
    <AppLayout>
      <div className="space-y-6">

        <Button onClick={() => setIsAddOpen(true)}>
          <Plus className="w-4 h-4 mr-2" /> Add Number
        </Button>

        {accounts?.map(acc => (
          <Card key={acc.id} className="p-6">
            
            <h3>{acc.session_name}</h3>

            <Badge>{acc.status}</Badge>

            <div className="flex gap-2 mt-4">

              {/* QR */}
              {acc.status !== "connected" && (
                <Button onClick={() => setActiveQrAccount(acc.id)}>
                  Show QR
                </Button>
              )}

              {/* DISCONNECT */}
              {acc.status === "connected" && (
                <Button
                  variant="outline"
                  onClick={() => disconnectMutation.mutate({ id: acc.id })}
                >
                  Disconnect
                </Button>
              )}

              {/* DELETE (FINAL FIX) */}
              <Button
                variant="danger"
                onClick={() => {
                  if (confirm("Delete permanently?")) {
                    deleteAccount(acc.id);
                  }
                }}
              >
                <Trash2 className="w-4 h-4 mr-1" />
                Delete
              </Button>

            </div>

          </Card>
        ))}

        {/* ADD MODAL */}
        <Modal isOpen={isAddOpen} onClose={() => setIsAddOpen(false)} title="Add">
          <form onSubmit={(e) => {
            e.preventDefault();
            createMutation.mutate({ data: { session_name: sessionName } });
          }}>
            <Input value={sessionName} onChange={e => setSessionName(e.target.value)} />
            <Button type="submit">Create</Button>
          </form>
        </Modal>

        {/* QR MODAL */}
        <Modal isOpen={!!activeQrAccount} onClose={() => setActiveQrAccount(null)}>
          {activeQrAccount && <QRPane accountId={activeQrAccount} onClose={() => setActiveQrAccount(null)} />}
        </Modal>

      </div>
    </AppLayout>
  );
}
