import React, { useEffect, useState } from "react";
import {
  ClipboardCheck,
  Plus,
  CheckCircle,
  XCircle,
  AlertTriangle,
  User,
  Clock,
  Briefcase,
  AlertCircle,
} from "lucide-react";
import { AuditCycle, AuditStatus, User as CorporateUser, UserRole, VerificationStatus } from "../types";

interface AuditsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
}

export default function Audits({ apiFetch, userRole }: AuditsProps) {
  const [audits, setAudits] = useState<AuditCycle[]>([]);
  const [employees, setEmployees] = useState<CorporateUser[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [selectedAudit, setSelectedAudit] = useState<AuditCycle | null>(null);
  const [showLaunchModal, setShowLaunchModal] = useState(false);
  const [launchTitle, setLaunchTitle] = useState("");
  const [launchAuditor, setLaunchAuditor] = useState("");
  const [launchError, setLaunchError] = useState("");

  const [verificationItem, setVerificationItem] = useState<string>("");
  const [notes, setNotes] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const [auditsData, usersData] = await Promise.all([
        apiFetch("/api/audits"),
        apiFetch("/api/auth/users"),
      ]);
      setAudits(auditsData);
      setEmployees(usersData);
      if (selectedAudit) {
        const freshSelected = auditsData.find((a: any) => a.id === selectedAudit.id);
        if (freshSelected) {
          setSelectedAudit(freshSelected);
        }
      }
      setError("");
    } catch (err: any) {
      setError(err.message || "Failed to load audit catalogs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleLaunchAudit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!launchTitle || !launchAuditor) {
      setLaunchError("Title and auditor are required.");
      return;
    }

    try {
      setLaunchError("");
      const newAudit = await apiFetch("/api/audits", {
        method: "POST",
        body: {
          title: launchTitle,
          assignedAuditorId: launchAuditor,
        },
      });

      await loadData();
      setShowLaunchModal(false);
      setLaunchTitle("");
      setLaunchAuditor("");
      alert("New compliance audit cycle initialized.");
    } catch (err: any) {
      setLaunchError(err.message || "Failed to initialize audit.");
    }
  };

  const handleVerifyItem = async (assetId: string, status: VerificationStatus) => {
    const itemNotes = window.prompt(`Verify asset status as ${status.toUpperCase()}. Input inspection details/notes:`, "Inspected and confirmed.");
    if (itemNotes === null) return;

    try {
      await apiFetch(`/api/audits/${selectedAudit!.id}/checklist`, {
        method: "PATCH",
        body: {
          assetId,
          verificationStatus: status,
          notes: itemNotes,
        },
      });

      await loadData();
      alert("Item status registered successfully. Lifecycles synchronized.");
    } catch (err: any) {
      alert(err.message || "Item verification failed.");
    }
  };

  const handleFinalizeAudit = async (id: string) => {
    if (!window.confirm("Close this audit cycle? This action cannot be reversed.")) {
      return;
    }

    try {
      await apiFetch(`/api/audits/${id}/complete`, { method: "PATCH" });
      await loadData();
      setSelectedAudit(null);
      alert("Audit cycle closed and compiled into the global audit logs.");
    } catch (err: any) {
      alert(err.message || "Failed to complete audit.");
    }
  };

  const getVerificationStatusLabel = (status: VerificationStatus) => {
    const maps: Record<VerificationStatus, string> = {
      [VerificationStatus.VERIFIED]: "bg-emerald-50 text-emerald-700 border-emerald-200",
      [VerificationStatus.DAMAGED]: "bg-amber-50 text-amber-700 border-amber-200",
      [VerificationStatus.MISSING]: "bg-red-50 text-red-700 border-red-200 animate-pulse",
    };
    return (
      <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${maps[status] || "bg-slate-100"}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  return (
    <div className="space-y-6">
      {/* Upper Panel */}
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Audit & Compliance Sheets</h3>
          <p className="text-xs text-slate-500">Track company inventory discrepancies, verify holdings, and close audit cycles</p>
        </div>
        {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && !selectedAudit && (
          <button
            onClick={() => setShowLaunchModal(true)}
            className="px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
          >
            <Plus size={16} className="mr-2" />
            Launch Audit Cycle
          </button>
        )}
        {selectedAudit && (
          <button
            onClick={() => setSelectedAudit(null)}
            className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-semibold rounded-lg"
          >
            ✕ Close Worksheet View
          </button>
        )}
      </div>

      {loading ? (
        <div className="text-center py-8 font-mono text-xs text-slate-400">SYNCING COMPLIANCE SHEETS...</div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl font-mono text-xs">
          {error}
        </div>
      ) : !selectedAudit ? (
        /* MAIN AUDITS DIRECTORY VIEW */
        audits.length === 0 ? (
          <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
            No compliance audits issued. All assets are currently in sync.
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {audits.map((a) => (
              <div key={a.id} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4 flex flex-col justify-between">
                <div className="space-y-2">
                  <div className="flex justify-between items-start">
                    <div>
                      <span className="font-mono text-[9px] font-bold bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full uppercase">
                        {a.auditNumber}
                      </span>
                      <h4 className="font-bold text-slate-900 text-sm mt-1">{a.title}</h4>
                    </div>
                    <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                      a.status === AuditStatus.IN_PROGRESS
                        ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                        : "bg-emerald-50 text-emerald-700 border-emerald-200"
                    }`}>
                      {a.status.toUpperCase()}
                    </span>
                  </div>

                  <div className="text-xs text-slate-500 space-y-1">
                    <div className="flex items-center">
                      <User size={13} className="mr-1.5" />
                      <span>Auditor: <strong>{a.assignedAuditorName}</strong></span>
                    </div>
                    <div className="flex items-center">
                      <Clock size={13} className="mr-1.5" />
                      <span>Opened: {new Date(a.createdAt).toLocaleDateString()}</span>
                    </div>
                  </div>

                  <div className="p-2.5 bg-red-50 text-red-700 border border-red-100 rounded-lg text-[11px] font-mono flex items-center justify-between">
                    <span>DISCREPANCIES TRIGGERED:</span>
                    <strong className="text-red-900 font-bold">{a.discrepanciesCount || 0} ITEMS</strong>
                  </div>
                </div>

                <button
                  onClick={() => setSelectedAudit(a)}
                  className="w-full py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg font-mono uppercase tracking-wider transition-colors"
                >
                  ENTER INSPECTION WORKSHEET
                </button>
              </div>
            ))}
          </div>
        )
      ) : (
        /* ACTIVE AUDIT WORKSHEET INSPECTION PANEL */
        <div className="space-y-4 animate-slide-in">
          <div className="p-4 bg-slate-900 text-white rounded-xl flex justify-between items-center">
            <div>
              <span className="text-[10px] font-mono bg-white/20 text-white px-2 py-0.5 rounded-full">
                {selectedAudit.auditNumber}
              </span>
              <h4 className="text-base font-bold mt-1">{selectedAudit.title}</h4>
              <p className="text-xs text-slate-400 mt-0.5">Assigned Auditor: {selectedAudit.assignedAuditorName}</p>
            </div>
            {selectedAudit.status === AuditStatus.IN_PROGRESS && (userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
              <button
                onClick={() => handleFinalizeAudit(selectedAudit.id)}
                className="px-4 py-2 bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-semibold rounded-lg"
              >
                COMPILE & CLOSE AUDIT CYCLE
              </button>
            )}
          </div>

          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                  <th className="py-2.5 px-4">Tag</th>
                  <th className="py-2.5 px-4">Asset Name</th>
                  <th className="py-2.5 px-4">Current Department</th>
                  <th className="py-2.5 px-4">Expected Holder</th>
                  <th className="py-2.5 px-4">Worksheet Status</th>
                  <th className="py-2.5 px-4 text-right">Log Audit Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 text-xs">
                {selectedAudit.checklist && selectedAudit.checklist.length > 0 ? (
                  selectedAudit.checklist.map((item, index) => (
                    <tr key={index} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-primary">{item.assetTag}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-950">{item.assetName}</div>
                        <p className="text-[10px] text-slate-400 mt-0.5 italic">Notes: {item.notes || "No discrepancy"}</p>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{item.expectedDepartmentName}</td>
                      <td className="py-3 px-4 font-medium text-slate-700">{item.expectedHolderName}</td>
                      <td className="py-3 px-4">{getVerificationStatusLabel(item.verificationStatus)}</td>
                      <td className="py-3 px-4 text-right">
                        {selectedAudit.status === AuditStatus.IN_PROGRESS ? (
                          <div className="flex justify-end gap-1 font-mono">
                            <button
                              onClick={() => handleVerifyItem(item.assetId, VerificationStatus.VERIFIED)}
                              className="px-2 py-1 text-[10px] bg-emerald-50 text-emerald-700 hover:bg-emerald-600 hover:text-white rounded border border-emerald-200 transition-all"
                            >
                              VERIFY
                            </button>
                            <button
                              onClick={() => handleVerifyItem(item.assetId, VerificationStatus.DAMAGED)}
                              className="px-2 py-1 text-[10px] bg-amber-50 text-amber-700 hover:bg-amber-600 hover:text-white rounded border border-amber-200 transition-all"
                            >
                              DAMAGE
                            </button>
                            <button
                              onClick={() => handleVerifyItem(item.assetId, VerificationStatus.MISSING)}
                              className="px-2 py-1 text-[10px] bg-red-50 text-red-700 hover:bg-red-600 hover:text-white rounded border border-red-200 transition-all"
                            >
                              MISSING
                            </button>
                          </div>
                        ) : (
                          <span className="text-[10px] text-slate-400 italic">Inspected</span>
                        )}
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={6} className="text-center py-6 font-mono text-xs text-slate-400">
                      Empty Worksheet checklist. No registered items found in database.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* LAUNCH AUDIT CYCLE DIALOG */}
      {showLaunchModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Launch Audit Cycle</h4>
              <button onClick={() => setShowLaunchModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleLaunchAudit} className="mt-4 space-y-4">
              {launchError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {launchError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Audit Cycle Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Q3 Hardware Diagnostics Audit"
                  value={launchTitle}
                  onChange={(e) => setLaunchTitle(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Lead Auditor *</label>
                <select
                  value={launchAuditor}
                  onChange={(e) => setLaunchAuditor(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Auditor</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                INITIALIZE COMPLIANCE AUDIT
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
