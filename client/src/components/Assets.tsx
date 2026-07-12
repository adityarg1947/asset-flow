import React, { useEffect, useState, useRef } from "react";
import {
  Search,
  Filter,
  Plus,
  QrCode,
  FileText,
  Upload,
  Trash2,
  Edit2,
  History,
  AlertCircle,
  Eye,
  Check,
  Printer,
  ArrowUpDown,
  ChevronLeft,
  ChevronRight,
  Download,
} from "lucide-react";
import { Asset, AssetStatus, Category, Department, UserRole } from "../types";

interface AssetsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  categories: Category[];
  departments: Department[];
}

export default function Assets({ apiFetch, userRole, categories, departments }: AssetsProps) {
  const [assets, setAssets] = useState<Asset[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [searchTerm, setSearchTerm] = useState("");
  const [selectedStatus, setSelectedStatus] = useState<string>("ALL");
  const [selectedCategory, setSelectedCategory] = useState<string>("ALL");
  const [selectedDepartment, setSelectedDepartment] = useState<string>("ALL");

  // Sorting & Pagination States
  const [sortField, setSortField] = useState<string>("tag");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("asc");
  const [currentPage, setCurrentPage] = useState<number>(1);
  const [pageSize, setPageSize] = useState<number>(15);

  // Registration modal/form state
  const [showRegModal, setShowRegModal] = useState(false);
  const [regName, setRegName] = useState("");
  const [regCategory, setRegCategory] = useState("");
  const [regDepartment, setRegDepartment] = useState("");
  const [regSerial, setRegSerial] = useState("");
  const [regCost, setRegCost] = useState("");
  const [regWarranty, setRegWarranty] = useState("");
  const [formError, setFormError] = useState("");

  // Detail Drawer state
  const [selectedAsset, setSelectedAsset] = useState<Asset | null>(null);
  const [showDetailDrawer, setShowDetailDrawer] = useState(false);
  const [uploadingFile, setUploadingFile] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const loadAssets = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/api/assets");
      setAssets(data);
    } catch (err: any) {
      setError(err.message || "Failed to retrieve corporate assets.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAssets();
  }, []);

  const handleRegisterAsset = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!regName || !regCategory || !regDepartment) {
      setFormError("Asset Name, Category, and Department are required.");
      return;
    }

    try {
      setFormError("");
      const newAsset = await apiFetch("/api/assets", {
        method: "POST",
        body: {
          name: regName,
          categoryId: regCategory,
          departmentId: regDepartment,
          serialNumber: regSerial,
          purchaseCost: Number(regCost) || 0,
          warrantyExpires: regWarranty,
        },
      });

      // Reload all assets to keep list matching database seeder tag format
      await loadAssets();
      setShowRegModal(false);
      // Reset form
      setRegName("");
      setRegCategory("");
      setRegDepartment("");
      setRegSerial("");
      setRegCost("");
      setRegWarranty("");
    } catch (err: any) {
      setFormError(err.message || "Failed to register asset.");
    }
  };

  const handleDeleteAsset = async (id: string) => {
    if (!window.confirm("Are you absolutely sure you want to retire and remove this asset?")) {
      return;
    }

    try {
      await apiFetch(`/api/assets/${id}`, { method: "DELETE" });
      setAssets(assets.filter((a) => a.id !== id));
      if (selectedAsset?.id === id) {
        setShowDetailDrawer(false);
      }
    } catch (err: any) {
      alert(err.message || "Deletion failed.");
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !selectedAsset) return;

    const formData = new FormData();
    formData.append("file", file);

    try {
      setUploadingFile(true);
      const token = localStorage.getItem("assetflow_token");
      const res = await fetch(`/api/assets/${selectedAsset.id}/upload`, {
        method: "POST",
        headers: {
          Authorization: `Bearer ${token}`,
        },
        body: formData,
      });

      if (!res.ok) {
        const body = await res.json();
        throw new Error(body.message || "Upload failed");
      }

      const data = await res.json();
      // Reload asset detail to sync documentUrls
      const refreshed = await apiFetch(`/api/assets/${selectedAsset.id}`);
      setSelectedAsset(refreshed);
      // Also update in main state list
      setAssets(assets.map((a) => (a.id === refreshed.id ? refreshed : a)));
      alert("Document uploaded and attached successfully!");
    } catch (err: any) {
      alert(err.message || "Failed to upload document.");
    } finally {
      setUploadingFile(false);
    }
  };

  // Sort logic
  const handleSort = (field: string) => {
    if (sortField === field) {
      setSortOrder(sortOrder === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortOrder("asc");
    }
  };

  // Filter logic
  const filteredAssets = assets.filter((asset) => {
    const matchesSearch =
      asset.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.tag.toLowerCase().includes(searchTerm.toLowerCase()) ||
      asset.serialNumber.toLowerCase().includes(searchTerm.toLowerCase());

    const matchesStatus = selectedStatus === "ALL" || asset.status === selectedStatus;
    const matchesCategory = selectedCategory === "ALL" || asset.categoryId === selectedCategory;
    const matchesDepartment = selectedDepartment === "ALL" || asset.departmentId === selectedDepartment;

    return matchesSearch && matchesStatus && matchesCategory && matchesDepartment;
  });

  const sortedAssets = [...filteredAssets].sort((a: any, b: any) => {
    let aVal = a[sortField] || "";
    let bVal = b[sortField] || "";
    
    // Sort names of relational fields
    if (sortField === "category") {
      aVal = a.categoryName || "";
      bVal = b.categoryName || "";
    } else if (sortField === "department") {
      aVal = a.departmentName || "";
      bVal = b.departmentName || "";
    } else if (sortField === "holder") {
      aVal = a.holderName || "";
      bVal = b.holderName || "";
    }
    
    if (typeof aVal === "string") {
      return sortOrder === "asc"
        ? aVal.localeCompare(bVal)
        : bVal.localeCompare(aVal);
    }
    return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
  });

  const totalPages = Math.ceil(sortedAssets.length / pageSize);
  const paginatedAssets = sortedAssets.slice(
    (currentPage - 1) * pageSize,
    currentPage * pageSize
  );

  // Reset page when filters change
  useEffect(() => {
    setCurrentPage(1);
  }, [searchTerm, selectedStatus, selectedCategory, selectedDepartment, pageSize]);

  const getStatusBadge = (status: AssetStatus) => {
    const maps: Record<AssetStatus, string> = {
      [AssetStatus.AVAILABLE]: "bg-emerald-50 text-emerald-700 border-emerald-200",
      [AssetStatus.ALLOCATED]: "bg-blue-50 text-blue-700 border-blue-200",
      [AssetStatus.RESERVED]: "bg-amber-50 text-amber-700 border-amber-200",
      [AssetStatus.UNDER_MAINTENANCE]: "bg-red-50 text-red-700 border-red-200 animate-pulse",
      [AssetStatus.LOST]: "bg-slate-100 text-slate-700 border-slate-300",
      [AssetStatus.RETIRED]: "bg-slate-200 text-slate-500 border-slate-300",
      [AssetStatus.DISPOSED]: "bg-slate-300 text-slate-600 border-slate-400",
    };
    return (
      <span className={`px-2.5 py-1 text-[10px] font-mono rounded-full border ${maps[status] || "bg-slate-100"}`}>
        {status.toUpperCase()}
      </span>
    );
  };

  const exportCSV = () => {
    window.open("/api/reports/csv?token=" + localStorage.getItem("assetflow_token"), "_blank");
  };

  const exportPDF = () => {
    window.open("/api/reports/pdf?token=" + localStorage.getItem("assetflow_token"), "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Header and Add Trigger */}
      <div className="flex justify-between items-center print:hidden">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Asset Directory</h3>
          <p className="text-xs text-slate-500">Maintain corporate hardware, items, licenses, and tracking tags</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={exportCSV}
            className="px-3 py-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
            title="Export CSV Manifest"
          >
            <Download size={14} className="mr-1.5" /> CSV
          </button>
          <button
            onClick={exportPDF}
            className="px-3 py-2 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
            title="Export PDF Report"
          >
            <Printer size={14} className="mr-1.5" /> PDF
          </button>
          {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
            <button
              onClick={() => setShowRegModal(true)}
              className="px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs transition-colors"
            >
              <Plus size={16} className="mr-2" />
              Register Asset
            </button>
          )}
        </div>
      </div>

      {/* Control Panel: Filters, Search */}
      <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4 md:space-y-0 md:flex md:items-center md:gap-3 print:hidden">
        {/* Search */}
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={16} />
          <input
            type="text"
            placeholder="Search by name, tracking tag, serial number..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            className="w-full pl-9 pr-4 py-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
          />
        </div>

        {/* Filters Group */}
        <div className="flex flex-wrap gap-2.5">
          {/* Status filter */}
          <div className="flex items-center space-x-1 border border-slate-200 rounded-lg px-2.5 bg-slate-50">
            <Filter size={12} className="text-slate-400" />
            <select
              value={selectedStatus}
              onChange={(e) => setSelectedStatus(e.target.value)}
              className="py-1.5 text-xs bg-transparent border-0 outline-hidden font-medium text-slate-600 focus:ring-0"
            >
              <option value="ALL">All Statuses</option>
              {Object.values(AssetStatus).map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>

          {/* Category filter */}
          <div className="flex items-center space-x-1 border border-slate-200 rounded-lg px-2.5 bg-slate-50">
            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="py-1.5 text-xs bg-transparent border-0 outline-hidden font-medium text-slate-600 focus:ring-0"
            >
              <option value="ALL">All Categories</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.id}>
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Department filter */}
          <div className="flex items-center space-x-1 border border-slate-200 rounded-lg px-2.5 bg-slate-50">
            <select
              value={selectedDepartment}
              onChange={(e) => setSelectedDepartment(e.target.value)}
              className="py-1.5 text-xs bg-transparent border-0 outline-hidden font-medium text-slate-600 focus:ring-0"
            >
              <option value="ALL">All Departments</option>
              {departments.map((d) => (
                <option key={d.id} value={d.id}>
                  {d.name}
                </option>
              ))}
            </select>
          </div>
        </div>
      </div>

      {/* Assets Grid/List Table */}
      {loading ? (
        <div className="text-center py-12 font-mono text-xs text-slate-400">PULLING DEVICE CATALOGS...</div>
      ) : sortedAssets.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 rounded-xl border border-dashed border-slate-200 text-slate-400 text-xs font-mono">
          <div className="text-slate-400 mb-2">✕ NO ASSETS DISCOVERED</div>
          <div>No corporate resources match active filtration parameters.</div>
        </div>
      ) : (
        <div className="space-y-4 animate-scale-in">
          <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider select-none">
                    <th onClick={() => handleSort("tag")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Tag <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th onClick={() => handleSort("name")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Asset Name <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th onClick={() => handleSort("category")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Category <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th onClick={() => handleSort("department")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Department <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th onClick={() => handleSort("holder")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Active Holder <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th onClick={() => handleSort("status")} className="py-3 px-4 cursor-pointer hover:bg-slate-100 transition-colors">
                      <div className="flex items-center">Lifecycle Status <ArrowUpDown size={12} className="ml-1 text-slate-400" /></div>
                    </th>
                    <th className="py-3 px-4 text-right print:hidden">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs text-slate-700">
                  {paginatedAssets.map((asset) => (
                    <tr key={asset.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-3 px-4 font-mono font-semibold text-primary">{asset.tag}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{asset.name}</div>
                        <div className="text-[10px] text-slate-400 font-mono">S/N: {asset.serialNumber}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600">{asset.categoryName}</td>
                      <td className="py-3 px-4 text-slate-600">{asset.departmentName}</td>
                      <td className="py-3 px-4 font-medium text-slate-800">
                        {asset.holderName || <span className="text-slate-400 italic font-normal">Vault Storage</span>}
                      </td>
                      <td className="py-3 px-4">{getStatusBadge(asset.status)}</td>
                      <td className="py-3 px-4 text-right print:hidden">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => {
                              setSelectedAsset(asset);
                              setShowDetailDrawer(true);
                            }}
                            className="p-1.5 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-md transition-colors"
                            title="View Details & Documents"
                          >
                            <Eye size={14} />
                          </button>
                          {userRole === UserRole.ADMIN && (
                            <button
                              onClick={() => handleDeleteAsset(asset.id)}
                              className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                              title="Retire Asset"
                            >
                              <Trash2 size={14} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="flex justify-between items-center p-4 bg-white rounded-xl border border-slate-200 shadow-2xs text-xs print:hidden">
              <span className="text-slate-500 font-mono">
                Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, sortedAssets.length)} of {sortedAssets.length} assets
              </span>
              <div className="flex items-center space-x-2">
                <button
                  onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                  disabled={currentPage === 1}
                  className="p-1.5 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                >
                  <ChevronLeft size={16} />
                </button>
                <div className="flex items-center space-x-1">
                  {Array.from({ length: totalPages }, (_, idx) => idx + 1).map(p => (
                    <button
                      key={p}
                      onClick={() => setCurrentPage(p)}
                      className={`px-3 py-1.5 rounded-lg border font-semibold ${
                        currentPage === p
                          ? "bg-primary text-white border-primary"
                          : "border-slate-200 bg-white text-slate-600 hover:bg-slate-50"
                      }`}
                    >
                      {p}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                  disabled={currentPage === totalPages}
                  className="p-1.5 border border-slate-200 rounded-lg bg-slate-50 hover:bg-slate-100 disabled:opacity-50 transition-colors"
                >
                  <ChevronRight size={16} />
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* DETAIL AND FILE UPLOAD DRAWER */}
      {showDetailDrawer && selectedAsset && (
        <div className="fixed inset-0 bg-slate-900/40 backdrop-blur-xs flex justify-end z-50">
          <div className="w-full max-w-lg bg-white h-full shadow-2xl flex flex-col p-6 overflow-y-auto custom-scrollbar animate-slide-in">
            <div className="flex justify-between items-start border-b border-slate-100 pb-4">
              <div>
                <span className="text-[10px] font-mono bg-blue-50 text-primary border border-blue-200 px-2.5 py-0.5 rounded-full uppercase tracking-wider">
                  {selectedAsset.tag}
                </span>
                <h4 className="text-base font-bold text-slate-900 mt-2">{selectedAsset.name}</h4>
              </div>
              <button
                onClick={() => setShowDetailDrawer(false)}
                className="p-1.5 text-slate-400 hover:text-slate-700 hover:bg-slate-100 rounded-md"
              >
                ✕
              </button>
            </div>

            {/* Asset Detail Metadata */}
            <div className="mt-5 space-y-4">
              <div className="grid grid-cols-2 gap-4 text-xs">
                <div>
                  <span className="text-slate-400 block font-mono uppercase text-[9px]">S/N (Serial Number)</span>
                  <span className="font-mono text-slate-800 font-semibold">{selectedAsset.serialNumber || "None"}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-mono uppercase text-[9px]">Asset Condition</span>
                  <span className="font-medium text-slate-800">{getStatusBadge(selectedAsset.status)}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-mono uppercase text-[9px]">Purchase Cost</span>
                  <span className="font-mono text-slate-900 font-bold">${selectedAsset.purchaseCost?.toLocaleString()}</span>
                </div>
                <div>
                  <span className="text-slate-400 block font-mono uppercase text-[9px]">Warranty Limit</span>
                  <span className="font-mono text-slate-800 font-medium">{selectedAsset.warrantyExpires || "N/A"}</span>
                </div>
              </div>

              {/* QR Tag Generation */}
              <div className="p-4 bg-slate-50 border border-slate-200 rounded-lg flex items-center space-x-3">
                <QrCode size={48} className="text-slate-700" />
                <div className="text-[10px] font-mono">
                  <div className="font-semibold text-slate-900">VERIFIED SYSTEM TAG IDENTIFIER</div>
                  <div className="text-slate-500 mt-0.5">Scannable barcode for corporate audit verifications. Use for quick dispatch audits.</div>
                </div>
              </div>

              {/* Documents Attachments Section */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h5 className="text-xs font-bold text-slate-800 flex items-center">
                  <FileText size={14} className="mr-1.5 text-slate-400" />
                  Documentation Attachments ({selectedAsset.documentUrls?.length || 0})
                </h5>

                {selectedAsset.documentUrls && selectedAsset.documentUrls.length > 0 ? (
                  <div className="space-y-1.5">
                    {selectedAsset.documentUrls.map((doc, idx) => (
                      <a
                        key={idx}
                        href={doc}
                        target="_blank"
                        rel="noreferrer"
                        className="flex items-center justify-between p-2.5 bg-slate-50 hover:bg-slate-100 rounded-lg border border-slate-200 transition-colors text-xs text-slate-600 font-mono"
                      >
                        <span className="truncate max-w-[280px]">Attachment-{idx + 1} - click to view</span>
                        <Eye size={12} className="text-slate-400" />
                      </a>
                    ))}
                  </div>
                ) : (
                  <p className="text-[10px] text-slate-400 font-mono italic">No documentation files uploaded yet.</p>
                )}

                {/* Secure File Upload Trigger */}
                <div className="mt-3">
                  <input
                    type="file"
                    ref={fileInputRef}
                    onChange={handleFileUpload}
                    className="hidden"
                    accept=".pdf,.png,.jpg,.jpeg,.docx,.xlsx"
                  />
                  <button
                    disabled={uploadingFile}
                    onClick={() => fileInputRef.current?.click()}
                    className="w-full flex items-center justify-center p-3 border-2 border-dashed border-slate-200 hover:border-primary rounded-lg text-xs font-mono text-slate-500 hover:text-primary transition-colors cursor-pointer"
                  >
                    <Upload size={14} className="mr-2" />
                    {uploadingFile ? "UPLOADING DOCUMENT..." : "ATTACH COMPLIANCE MANUAL / PHOTO"}
                  </button>
                </div>
              </div>

              {/* History Timeline */}
              <div className="border-t border-slate-100 pt-4 space-y-3">
                <h5 className="text-xs font-bold text-slate-800 flex items-center">
                  <History size={14} className="mr-1.5 text-slate-400" />
                  History Logs & Actions Chain
                </h5>
                <div className="relative border-l border-slate-200 pl-4 ml-1.5 space-y-4">
                  {selectedAsset.history && selectedAsset.history.length > 0 ? (
                    selectedAsset.history.map((hist: any, i: number) => (
                      <div key={i} className="relative text-xs">
                        <span className="absolute -left-[21px] top-1 w-2 h-2 rounded-full bg-primary ring-4 ring-white" />
                        <div className="font-semibold text-slate-800">{hist.action}</div>
                        <div className="text-[10px] text-slate-400 font-mono mt-0.5">
                          {new Date(hist.date).toLocaleString()} — by {hist.performedBy}
                        </div>
                        <p className="text-slate-600 mt-1">{hist.notes}</p>
                      </div>
                    ))
                  ) : (
                    <div className="text-[10px] text-slate-400 font-mono italic">No actions logged yet.</div>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* REGISTRATION FORM DIALOG */}
      {showRegModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl animate-scale-in">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Add Corporate Asset</h4>
              <button
                onClick={() => setShowRegModal(false)}
                className="text-slate-400 hover:text-slate-600 text-sm"
              >
                ✕
              </button>
            </div>

            <form onSubmit={handleRegisterAsset} className="mt-4 space-y-4">
              {formError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {formError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Asset Name / Title *</label>
                <input
                  type="text"
                  placeholder="e.g. Dell Latitude 7440 Intel Core i7"
                  value={regName}
                  onChange={(e) => setRegName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Category *</label>
                  <select
                    value={regCategory}
                    onChange={(e) => setRegCategory(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  >
                    <option value="">Select Category</option>
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Department *</label>
                  <select
                    value={regDepartment}
                    onChange={(e) => setRegDepartment(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  >
                    <option value="">Select Dept</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>
                        {d.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Serial Number</label>
                <input
                  type="text"
                  placeholder="Leave empty for auto generated serial"
                  value={regSerial}
                  onChange={(e) => setRegSerial(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Purchase Cost ($)</label>
                  <input
                    type="number"
                    placeholder="e.g. 1299"
                    value={regCost}
                    onChange={(e) => setRegCost(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Warranty Expires</label>
                  <input
                    type="date"
                    value={regWarranty}
                    onChange={(e) => setRegWarranty(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2"
              >
                REGISTER NEW ASSET
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
