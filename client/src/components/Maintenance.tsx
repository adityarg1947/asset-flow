import React, { useEffect, useState } from "react";
import {
  Wrench,
  Plus,
  Clock,
  CheckCircle,
  AlertCircle,
  AlertTriangle,
  User,
  DollarSign,
  Briefcase,
} from "lucide-react";
import { Asset, Maintenance, MaintenanceStatus, UserRole } from "../types";

interface MaintenanceProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  assets: Asset[];
}

export default function MaintenanceView({ apiFetch, userRole, assets }: MaintenanceProps) {
  const [tickets, setTickets] = useState<Maintenance[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [showModal, setShowModal] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [priority, setPriority] = useState<"Low" | "Medium" | "High" | "Urgent">("Medium");
  const [description, setDescription] = useState("");
  const [scheduledDate, setScheduledDate] = useState("");
  const [modalError, setModalError] = useState("");

  const loadTickets = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/api/maintenance");
      setTickets(data);
      setError("");
    } catch (err: any) {
      setError(err.message || "Failed to load corporate maintenance queues.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadTickets();
  }, []);

  const handleCreateTicket = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset || !description) {
      setModalError("Asset and problem description are required.");
      return;
    }

    try {
      setModalError("");
      await apiFetch("/api/maintenance", {
        method: "POST",
        body: {
          assetId: selectedAsset,
          priority,
          description,
          scheduledDate,
        },
      });

      await loadTickets();
      setShowModal(false);
      // Reset
      setSelectedAsset("");
      setPriority("Medium");
      setDescription("");
      setScheduledDate("");
    } catch (err: any) {
      setModalError(err.message || "Failed to issue maintenance ticket.");
    }
  };

  const handleProcessTicket = async (id: string, status: MaintenanceStatus, extra: any = {}) => {
    try {
      await apiFetch(`/api/maintenance/${id}/status`, {
        method: "PATCH",
        body: { status, ...extra },
      });
      await loadTickets();
      alert(`Maintenance ticket successfully transitioned to: ${status}`);
    } catch (err: any) {
      alert(err.message || "Status transition declined.");
    }
  };

  const handleAssignTechnician = (id: string) => {
    const name = window.prompt("Enter field technician or vendor firm name to assign:");
    if (!name) return;
    handleProcessTicket(id, MaintenanceStatus.TECHNICIAN_ASSIGNED, { technicianName: name });
  };

  const handleResolveTicket = (id: string) => {
    const costStr = window.prompt("Verify resolution charge / material cost ($):", "0");
    if (costStr === null) return;
    const cost = Number(costStr) || 0;
    handleProcessTicket(id, MaintenanceStatus.RESOLVED, { cost });
  };

  const getPriorityBadge = (p: string) => {
    const maps: Record<string, string> = {
      Low: "bg-slate-100 text-slate-700 border-slate-200",
      Medium: "bg-blue-50 text-blue-700 border-blue-200",
      High: "bg-amber-50 text-amber-700 border-amber-200",
      Urgent: "bg-red-50 text-red-700 border-red-200 animate-pulse",
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${maps[p] || "bg-slate-100"}`}>
        {p.toUpperCase()}
      </span>
    );
  };

  const getStatusBadge = (status: MaintenanceStatus) => {
    const maps: Record<MaintenanceStatus, string> = {
      [MaintenanceStatus.PENDING]: "bg-amber-50 text-amber-700 border-amber-200",
      [MaintenanceStatus.APPROVED]: "bg-blue-50 text-blue-700 border-blue-200",
      [MaintenanceStatus.REJECTED]: "bg-red-50 text-red-700 border-red-200",
      [MaintenanceStatus.TECHNICIAN_ASSIGNED]: "bg-indigo-50 text-indigo-700 border-indigo-200",
      [MaintenanceStatus.IN_PROGRESS]: "bg-amber-100 text-amber-800 border-amber-300 animate-pulse",
      [MaintenanceStatus.RESOLVED]: "bg-emerald-50 text-emerald-700 border-emerald-200",
    };
    return (
      <span className={`px-2.5 py-1 rounded-full text-[10px] font-mono border ${maps[status] || "bg-slate-100"}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Maintenance & Diagnostics Queues</h3>
          <p className="text-xs text-slate-500">Track device repair cycles, diagnostics scheduling, and vendor logistics</p>
        </div>
        {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
          <button
            onClick={() => setShowModal(true)}
            className="px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
          >
            <Plus size={16} className="mr-2" />
            File Ticket
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-8 font-mono text-xs text-slate-400">QUERYING MAINTENANCE QUEUE...</div>
      ) : tickets.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
          No maintenance tickets logged. All systems are operating at peak efficiency.
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {tickets.map((t) => (
            <div key={t.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4 flex flex-col justify-between">
              <div className="space-y-3">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-[9px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full uppercase">
                      {t.ticketNumber}
                    </span>
                    <h4 className="font-bold text-slate-900 text-sm mt-1">{t.assetName}</h4>
                    <span className="text-[10px] text-slate-400 font-mono">Tag: {t.assetTag}</span>
                  </div>
                  <div className="flex flex-col items-end gap-1">
                    {getStatusBadge(t.status)}
                    {getPriorityBadge(t.priority)}
                  </div>
                </div>

                <p className="text-xs text-slate-600 bg-slate-50 p-3 rounded-lg border border-slate-100 leading-relaxed">
                  {t.description}
                </p>

                {/* Assignments Panel */}
                <div className="grid grid-cols-2 gap-3 text-[11px] font-mono border-t border-slate-100 pt-3 text-slate-600">
                  <div className="flex items-center">
                    <User size={13} className="mr-1.5 text-slate-400" />
                    <span>TECH: <strong className="text-slate-800">{t.technicianName || "Unassigned"}</strong></span>
                  </div>
                  <div className="flex items-center">
                    <DollarSign size={13} className="mr-1.5 text-slate-400" />
                    <span>COST: <strong className="text-slate-900">${t.cost?.toLocaleString() || "0"}</strong></span>
                  </div>
                </div>
              </div>

              {/* Maintenance Workflows Actions */}
              {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
                <div className="border-t border-slate-100 pt-3 flex justify-end gap-1.5">
                  {t.status === MaintenanceStatus.PENDING && (
                    <>
                      <button
                        onClick={() => handleProcessTicket(t.id, MaintenanceStatus.APPROVED)}
                        className="px-2.5 py-1 text-[10px] font-mono bg-blue-50 text-blue-700 border border-blue-200 rounded-md hover:bg-blue-600 hover:text-white transition-all"
                      >
                        APPROVE
                      </button>
                      <button
                        onClick={() => handleProcessTicket(t.id, MaintenanceStatus.REJECTED)}
                        className="px-2.5 py-1 text-[10px] font-mono bg-red-50 text-red-700 border border-red-200 rounded-md hover:bg-red-600 hover:text-white transition-all"
                      >
                        REJECT
                      </button>
                    </>
                  )}
                  {t.status === MaintenanceStatus.APPROVED && (
                    <button
                      onClick={() => handleAssignTechnician(t.id)}
                      className="px-2.5 py-1 text-[10px] font-mono bg-indigo-50 text-indigo-700 border border-indigo-200 rounded-md hover:bg-indigo-600 hover:text-white transition-all flex items-center"
                    >
                      <Briefcase size={10} className="mr-1" /> ASSIGN TECH
                    </button>
                  )}
                  {t.status === MaintenanceStatus.TECHNICIAN_ASSIGNED && (
                    <button
                      onClick={() => handleProcessTicket(t.id, MaintenanceStatus.IN_PROGRESS)}
                      className="px-2.5 py-1 text-[10px] font-mono bg-amber-50 text-amber-700 border border-amber-200 rounded-md hover:bg-amber-600 hover:text-white transition-all"
                    >
                      START WORK
                    </button>
                  )}
                  {t.status === MaintenanceStatus.IN_PROGRESS && (
                    <button
                      onClick={() => handleResolveTicket(t.id)}
                      className="px-2.5 py-1 text-[10px] font-mono bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-md hover:bg-emerald-600 hover:text-white transition-all flex items-center"
                    >
                      <CheckCircle size={10} className="mr-1" /> RESOLVE & TEST
                    </button>
                  )}
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      {/* CREATE TICKET DIALOG */}
      {showModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-scale-in">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">File Maintenance Ticket</h4>
              <button onClick={() => setShowModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleCreateTicket} className="mt-4 space-y-4">
              {modalError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {modalError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Select Asset *</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Asset (Tag - Name)</option>
                  {assets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.tag} - {a.name} ({a.status})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Severity / Priority</label>
                <select
                  value={priority}
                  onChange={(e) => setPriority(e.target.value as any)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                >
                  <option value="Low">Low - routine service</option>
                  <option value="Medium">Medium - wear and tear</option>
                  <option value="High">High - operational defect</option>
                  <option value="Urgent">Urgent - broken workflow blocker</option>
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Target Scheduled Date</label>
                <input
                  type="date"
                  value={scheduledDate}
                  onChange={(e) => setScheduledDate(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Problem Description *</label>
                <textarea
                  rows={3}
                  placeholder="Describe details of failure or required diagnostics..."
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                SUBMIT PROBLEM TICKET
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
