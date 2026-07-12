import React, { useEffect, useState } from "react";
import {
  Shuffle,
  Check,
  X,
  Plus,
  Send,
  Calendar,
  UserCheck,
  AlertCircle,
  HelpCircle,
  CheckSquare,
} from "lucide-react";
import { Allocation, Asset, AssetStatus, Department, TransferRequest, TransferStatus, User, UserRole } from "../types";

interface AllocationsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  departments: Department[];
}

export default function Allocations({ apiFetch, userRole, departments }: AllocationsProps) {
  const [allocations, setAllocations] = useState<Allocation[]>([]);
  const [transfers, setTransfers] = useState<TransferRequest[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [employees, setEmployees] = useState<User[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [activeSubTab, setActiveSubTab] = useState<"allocs" | "transfers">("allocs");

  // Allocation Modal State
  const [showAllocModal, setShowAllocModal] = useState(false);
  const [selectedAsset, setSelectedAsset] = useState("");
  const [selectedEmp, setSelectedEmp] = useState("");
  const [returnDate, setReturnDate] = useState("");
  const [condition, setCondition] = useState("");
  const [allocError, setAllocError] = useState("");

  // Transfer Modal State
  const [showTransferModal, setShowTransferModal] = useState(false);
  const [transferAsset, setTransferAsset] = useState("");
  const [transferDestDept, setTransferDestDept] = useState("");
  const [transferReason, setTransferReason] = useState("");
  const [transferError, setTransferError] = useState("");

  const loadData = async () => {
    try {
      setLoading(true);
      const [allocsData, transfersData, assetsData, usersData] = await Promise.all([
        apiFetch("/api/allocations"),
        apiFetch("/api/transfers"),
        apiFetch("/api/assets"),
        apiFetch("/api/auth/users"),
      ]);

      setAllocations(allocsData);
      setTransfers(transfersData);
      setAssets(assetsData);
      setEmployees(usersData);
      setError("");
    } catch (err: any) {
      setError(err.message || "Failed to sync allocation system databases.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadData();
  }, []);

  const handleAllocate = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!selectedAsset || !selectedEmp || !returnDate) {
      setAllocError("Asset, employee, and return date are required.");
      return;
    }

    try {
      setAllocError("");
      const newAlloc = await apiFetch("/api/allocations", {
        method: "POST",
        body: {
          assetId: selectedAsset,
          assignedToId: selectedEmp,
          expectedReturnDate: returnDate,
          conditionCheck: condition,
        },
      });

      // Reload
      await loadData();
      setShowAllocModal(false);
      setSelectedAsset("");
      setSelectedEmp("");
      setReturnDate("");
      setCondition("");
    } catch (err: any) {
      setAllocError(err.message || "Allocation failed. Check for status conflicts.");
    }
  };

  const handleReturnAsset = async (id: string) => {
    const conditionCheck = window.prompt("Verify return condition of the asset (e.g., Excellent, Good, Damaged):");
    if (conditionCheck === null) return; // User cancelled

    try {
      await apiFetch(`/api/allocations/${id}/return`, {
        method: "POST",
        body: { conditionCheck },
      });
      await loadData();
      alert("Asset returned and marked as Available.");
    } catch (err: any) {
      alert(err.message || "Failed to log return.");
    }
  };

  const handleRequestTransfer = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!transferAsset || !transferDestDept || !transferReason) {
      setTransferError("Asset, destination department, and reason are required.");
      return;
    }

    try {
      setTransferError("");
      const req = await apiFetch("/api/transfers", {
        method: "POST",
        body: {
          assetId: transferAsset,
          toDepartmentId: transferDestDept,
          reason: transferReason,
        },
      });

      await loadData();
      setShowTransferModal(false);
      setTransferAsset("");
      setTransferDestDept("");
      setTransferReason("");
      alert("Relocation transfer request submitted for approvals.");
    } catch (err: any) {
      setTransferError(err.message || "Relocation log failed.");
    }
  };

  const handleProcessTransfer = async (id: string, status: TransferStatus) => {
    try {
      await apiFetch(`/api/transfers/${id}/status`, {
        method: "PATCH",
        body: { status },
      });
      await loadData();
      alert(`Transfer request ${status.toLowerCase()} successfully.`);
    } catch (err: any) {
      alert(err.message || "Failed to process transfer.");
    }
  };

  const availableAssets = assets.filter((a) => a.status === AssetStatus.AVAILABLE);

  return (
    <div className="space-y-6">
      {/* Subtab navigation */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab("allocs")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "allocs"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <UserCheck size={15} className="mr-2" />
          Active Allocations ({allocations.length})
        </button>
        <button
          onClick={() => setActiveSubTab("transfers")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "transfers"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Shuffle size={15} className="mr-2" />
          Transfer Relocations ({transfers.length})
        </button>
      </div>

      {loading ? (
        <div className="text-center py-8 font-mono text-xs text-slate-400">LOADING ALLOCATION CONTROLS...</div>
      ) : (
        <>
          {/* A. ALLOCATIONS WORKFLOW TAB */}
          {activeSubTab === "allocs" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Enterprise Allocation Manifest</h4>
                  <p className="text-xs text-slate-500">Track company assets active in physical use under employees</p>
                </div>
                {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
                  <button
                    onClick={() => setShowAllocModal(true)}
                    className="px-3 py-1.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
                  >
                    <Plus size={14} className="mr-1.5" />
                    Dispatch Asset Allocation
                  </button>
                )}
              </div>

              {allocations.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
                  No active allocations registered in the logs.
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-4">Tag</th>
                        <th className="py-2.5 px-4">Asset Name</th>
                        <th className="py-2.5 px-4">Assigned To</th>
                        <th className="py-2.5 px-4">Expected Return</th>
                        <th className="py-2.5 px-4">Relocated Status</th>
                        <th className="py-2.5 px-4 text-right">Actions</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {allocations.map((alloc) => (
                        <tr key={alloc.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3 px-4 font-mono font-semibold text-primary">{alloc.assetTag}</td>
                          <td className="py-3 px-4 font-semibold text-slate-900">{alloc.assetName}</td>
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-800">{alloc.assignedToName}</div>
                            <div className="text-[10px] text-slate-400 font-mono">by: {alloc.assignedByName}</div>
                          </td>
                          <td className="py-3 px-4 font-mono font-medium text-slate-700">{alloc.expectedReturnDate}</td>
                          <td className="py-3 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                              alloc.status === "Active"
                                ? "bg-blue-50 text-blue-700 border-blue-200"
                                : "bg-slate-100 text-slate-500 border-slate-200"
                            }`}>
                              {alloc.status.toUpperCase()}
                            </span>
                          </td>
                          <td className="py-3 px-4 text-right">
                            {alloc.status === "Active" && (userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) ? (
                              <button
                                onClick={() => handleReturnAsset(alloc.id)}
                                className="px-2.5 py-1 text-[10px] font-mono bg-emerald-50 hover:bg-emerald-600 text-emerald-700 hover:text-white rounded-md border border-emerald-200 transition-colors"
                              >
                                VERIFY RETURN
                              </button>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono italic">Finalized</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}

          {/* B. TRANSFERS TAB */}
          {activeSubTab === "transfers" && (
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  <h4 className="text-sm font-bold text-slate-900">Asset Relocations & Transfers</h4>
                  <p className="text-xs text-slate-500">Request or authorize shifting asset departments</p>
                </div>
                <button
                  onClick={() => setShowTransferModal(true)}
                  className="px-3 py-1.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
                >
                  <Send size={14} className="mr-1.5" />
                  Request Department Transfer
                </button>
              </div>

              {transfers.length === 0 ? (
                <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
                  No departmental relocation transfer requests filed.
                </div>
              ) : (
                <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                  <table className="w-full text-left border-collapse">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                        <th className="py-2.5 px-4">Tag</th>
                        <th className="py-2.5 px-4">Asset Title</th>
                        <th className="py-2.5 px-4">Route</th>
                        <th className="py-2.5 px-4">Reason Given</th>
                        <th className="py-2.5 px-4">Approval status</th>
                        <th className="py-2.5 px-4 text-right">Review</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 text-xs">
                      {transfers.map((req) => (
                        <tr key={req.id} className="hover:bg-slate-50/50 transition-colors">
                          <td className="py-3.5 px-4 font-mono font-semibold text-primary">{req.assetTag}</td>
                          <td className="py-3.5 px-4">
                            <div className="font-semibold text-slate-900">{req.assetName}</div>
                            <div className="text-[10px] text-slate-400">by: {req.requestedByName}</div>
                          </td>
                          <td className="py-3.5 px-4">
                            <div className="text-[10px] font-mono text-slate-500">FROM: {req.fromDepartmentName}</div>
                            <div className="text-[10px] font-mono text-slate-800 font-semibold">TO: {req.toDepartmentName}</div>
                          </td>
                          <td className="py-3.5 px-4 text-slate-600 max-w-[160px] truncate">{req.reason}</td>
                          <td className="py-3.5 px-4">
                            <span className={`px-2 py-0.5 rounded-full text-[10px] font-mono border ${
                              req.status === TransferStatus.PENDING
                                ? "bg-amber-50 text-amber-700 border-amber-200 animate-pulse"
                                : req.status === TransferStatus.APPROVED
                                ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                                : "bg-red-50 text-red-700 border-red-200"
                            }`}>
                              {req.status}
                            </span>
                          </td>
                          <td className="py-3.5 px-4 text-right">
                            {req.status === TransferStatus.PENDING && (userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) ? (
                              <div className="flex justify-end gap-1.5">
                                <button
                                  onClick={() => handleProcessTransfer(req.id, TransferStatus.APPROVED)}
                                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md border border-emerald-200 transition-colors"
                                  title="Approve relocation"
                                >
                                  <Check size={14} />
                                </button>
                                <button
                                  onClick={() => handleProcessTransfer(req.id, TransferStatus.REJECTED)}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded-md border border-red-200 transition-colors"
                                  title="Reject relocation"
                                >
                                  <X size={14} />
                                </button>
                              </div>
                            ) : (
                              <span className="text-[10px] text-slate-400 font-mono italic">Closed</span>
                            )}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          )}
        </>
      )}

      {/* DISPATCH ALLOCATION FORM MODAL */}
      {showAllocModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 animate-fade-in">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Dispatch Asset Allocation</h4>
              <button onClick={() => setShowAllocModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleAllocate} className="mt-4 space-y-4">
              {allocError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {allocError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Select Available Asset *</label>
                <select
                  value={selectedAsset}
                  onChange={(e) => setSelectedAsset(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Asset (Tag - Name)</option>
                  {availableAssets.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.tag} - {a.name}
                    </option>
                  ))}
                </select>
                <p className="text-[9px] text-slate-400 mt-0.5">Only items marked AVAILABLE are listed.</p>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Dispatch Employee *</label>
                <select
                  value={selectedEmp}
                  onChange={(e) => setSelectedEmp(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Corporate User</option>
                  {employees.map((emp) => (
                    <option key={emp.id} value={emp.id}>
                      {emp.name} ({emp.role})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Expected Return Date *</label>
                <input
                  type="date"
                  value={returnDate}
                  onChange={(e) => setReturnDate(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Condition Verified Check</label>
                <input
                  type="text"
                  placeholder="e.g. Excellent / No visible scratches"
                  value={condition}
                  onChange={(e) => setCondition(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                DISPATCH ASSET NOW
              </button>
            </form>
          </div>
        </div>
      )}

      {/* REQUEST RELOCATION FORM MODAL */}
      {showTransferModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Request Department Transfer</h4>
              <button onClick={() => setShowTransferModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleRequestTransfer} className="mt-4 space-y-4">
              {transferError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {transferError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Select Corporate Asset *</label>
                <select
                  value={transferAsset}
                  onChange={(e) => setTransferAsset(e.target.value)}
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
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Destination Department *</label>
                <select
                  value={transferDestDept}
                  onChange={(e) => setTransferDestDept(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                >
                  <option value="">Select Destination Department</option>
                  {departments.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.name} ({d.code})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Business Reason for Transfer *</label>
                <textarea
                  rows={3}
                  placeholder="Why is this asset relocation necessary?"
                  value={transferReason}
                  onChange={(e) => setTransferReason(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm"
              >
                SUBMIT TRANSFER DISPATCH
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
