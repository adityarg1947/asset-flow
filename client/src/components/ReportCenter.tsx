import React, { useState, useEffect } from "react";
import {
  FileText,
  Printer,
  Download,
  Search,
  Filter,
  Package,
  Users,
  Building2,
  UserCheck,
  Wrench,
  ClipboardCheck,
  Calendar,
  ChevronLeft,
  ChevronRight
} from "lucide-react";
import { UserRole } from "../types";

interface ReportCenterProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
}

type ReportType =
  | "assets"
  | "employees"
  | "departments"
  | "allocations"
  | "maintenance"
  | "bookings"
  | "audits";

export default function ReportCenter({ apiFetch, userRole }: ReportCenterProps) {
  const [activeReport, setActiveReport] = useState<ReportType>("assets");
  const [data, setData] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [searchTerm, setSearchTerm] = useState("");
  const [currentPage, setCurrentPage] = useState(1);
  const [pageSize, setPageSize] = useState(15);

  const loadReportData = async () => {
    try {
      setLoading(true);
      setCurrentPage(1);
      setSearchTerm("");
      
      let url = "/api/assets";
      if (activeReport === "employees") url = "/api/auth/users";
      else if (activeReport === "departments") url = "/api/departments";
      else if (activeReport === "allocations") url = "/api/allocations";
      else if (activeReport === "maintenance") url = "/api/maintenance";
      else if (activeReport === "bookings") url = "/api/bookings";
      else if (activeReport === "audits") url = "/api/audits";

      const res = await apiFetch(url);
      setData(Array.isArray(res) ? res : []);
    } catch (err) {
      console.error("Failed to load report data:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadReportData();
  }, [activeReport]);

  const filteredData = data.filter((item) => {
    if (!searchTerm) return true;
    const q = searchTerm.toLowerCase();
    
    if (activeReport === "assets") {
      return (
        item.name?.toLowerCase().includes(q) ||
        item.tag?.toLowerCase().includes(q) ||
        item.serialNumber?.toLowerCase().includes(q)
      );
    }
    if (activeReport === "employees") {
      return (
        item.name?.toLowerCase().includes(q) ||
        item.email?.toLowerCase().includes(q) ||
        item.employeeId?.toLowerCase().includes(q)
      );
    }
    if (activeReport === "departments") {
      return item.name?.toLowerCase().includes(q) || item.code?.toLowerCase().includes(q);
    }
    if (activeReport === "allocations") {
      return (
        item.assetName?.toLowerCase().includes(q) ||
        item.assetTag?.toLowerCase().includes(q) ||
        item.assignedToName?.toLowerCase().includes(q)
      );
    }
    if (activeReport === "maintenance") {
      return (
        item.ticketNumber?.toLowerCase().includes(q) ||
        item.assetName?.toLowerCase().includes(q) ||
        item.assetTag?.toLowerCase().includes(q)
      );
    }
    if (activeReport === "bookings") {
      return (
        item.assetName?.toLowerCase().includes(q) ||
        item.assetTag?.toLowerCase().includes(q) ||
        item.bookedByName?.toLowerCase().includes(q)
      );
    }
    if (activeReport === "audits") {
      return item.title?.toLowerCase().includes(q) || item.auditNumber?.toLowerCase().includes(q);
    }
    return true;
  });

  const totalPages = Math.ceil(filteredData.length / pageSize);
  const paginatedData = filteredData.slice((currentPage - 1) * pageSize, currentPage * pageSize);

  const handlePrint = () => {
    window.print();
  };

  const handleCSVExport = () => {
    window.open("/api/reports/csv?token=" + localStorage.getItem("assetflow_token"), "_blank");
  };

  const handlePDFExport = () => {
    window.open("/api/reports/pdf?token=" + localStorage.getItem("assetflow_token"), "_blank");
  };

  return (
    <div className="space-y-6">
      {/* Upper Info */}
      <div className="flex justify-between items-center print:hidden">
        <div>
          <h3 className="text-lg font-bold text-slate-900">ERP Report Center</h3>
          <p className="text-xs text-slate-500">Compile inventory manifests, audit sheets, and resolution log metrics</p>
        </div>
        <div className="flex gap-2">
          <button
            onClick={handlePrint}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
          >
            <Printer size={13} className="mr-1.5" /> Print
          </button>
          <button
            onClick={handleCSVExport}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
          >
            <Download size={13} className="mr-1.5" /> CSV Export
          </button>
          <button
            onClick={handlePDFExport}
            className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
          >
            <FileText size={13} className="mr-1.5" /> PDF Export
          </button>
        </div>
      </div>

      {/* Subtab selection sidebar style */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        {/* Left selector menu */}
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-1.5 print:hidden">
          <span className="text-[9px] font-mono text-slate-400 uppercase tracking-widest block mb-2 px-2">Select Report Sheet</span>
          
          <button
            onClick={() => setActiveReport("assets")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "assets" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Package size={14} className="mr-2" /> Asset Inventory
          </button>
          
          <button
            onClick={() => setActiveReport("employees")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "employees" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Users size={14} className="mr-2" /> Employee Allocations
          </button>

          <button
            onClick={() => setActiveReport("departments")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "departments" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Building2 size={14} className="mr-2" /> Departments Breakdown
          </button>

          <button
            onClick={() => setActiveReport("allocations")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "allocations" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <UserCheck size={14} className="mr-2" /> Shifting & Allocation
          </button>

          <button
            onClick={() => setActiveReport("maintenance")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "maintenance" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Wrench size={14} className="mr-2" /> Maintenance Tickets
          </button>

          <button
            onClick={() => setActiveReport("bookings")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "bookings" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <Calendar size={14} className="mr-2" /> Resource Bookings
          </button>

          <button
            onClick={() => setActiveReport("audits")}
            className={`w-full text-left px-3 py-2 text-xs font-semibold rounded-lg flex items-center transition-all ${
              activeReport === "audits" ? "bg-primary text-white" : "text-slate-600 hover:bg-slate-50"
            }`}
          >
            <ClipboardCheck size={14} className="mr-2" /> Compliance Auditing
          </button>
        </div>

        {/* Right data sheet */}
        <div className="md:col-span-3 space-y-4">
          {/* Filters and search toolbar */}
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center print:hidden">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Search report manifest entries..."
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
              />
            </div>
          </div>

          {/* Printable Report Header */}
          <div className="hidden print:block text-center border-b pb-4 mb-4">
            <h1 className="text-xl font-bold uppercase tracking-wide">AssetFlow ERP Report Sheet</h1>
            <p className="text-xs text-slate-500 mt-1">Generated for: {activeReport.toUpperCase()} — Date: {new Date().toLocaleString()}</p>
          </div>

          {loading ? (
            <div className="text-center py-12 font-mono text-xs text-slate-400">RETRIEVING REPORT TRANSACTIONS...</div>
          ) : filteredData.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs font-mono">
              No matching records found in this operational segment.
            </div>
          ) : (
            <div className="space-y-4 animate-scale-in">
              <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
                <div className="overflow-x-auto">
                  <table className="w-full text-left border-collapse text-xs text-slate-700">
                    <thead>
                      <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                        {activeReport === "assets" && (
                          <>
                            <th className="py-2.5 px-4">Tag</th>
                            <th className="py-2.5 px-4">Asset Name</th>
                            <th className="py-2.5 px-4">S/N</th>
                            <th className="py-2.5 px-4">Purchase Date</th>
                            <th className="py-2.5 px-4">Cost</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                        {activeReport === "employees" && (
                          <>
                            <th className="py-2.5 px-4">ID</th>
                            <th className="py-2.5 px-4">Name</th>
                            <th className="py-2.5 px-4">Email</th>
                            <th className="py-2.5 px-4">Role</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                        {activeReport === "departments" && (
                          <>
                            <th className="py-2.5 px-4">Code</th>
                            <th className="py-2.5 px-4">Department Name</th>
                            <th className="py-2.5 px-4">Manager</th>
                            <th className="py-2.5 px-4">Budget</th>
                            <th className="py-2.5 px-4 text-right">Asset count</th>
                          </>
                        )}
                        {activeReport === "allocations" && (
                          <>
                            <th className="py-2.5 px-4">Tag</th>
                            <th className="py-2.5 px-4">Asset Title</th>
                            <th className="py-2.5 px-4">Assigned Holder</th>
                            <th className="py-2.5 px-4">Return Date</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                        {activeReport === "maintenance" && (
                          <>
                            <th className="py-2.5 px-4">Ticket</th>
                            <th className="py-2.5 px-4">Asset Tag</th>
                            <th className="py-2.5 px-4">Cost</th>
                            <th className="py-2.5 px-4">Technician</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                        {activeReport === "bookings" && (
                          <>
                            <th className="py-2.5 px-4">Asset Tag</th>
                            <th className="py-2.5 px-4">Resource</th>
                            <th className="py-2.5 px-4">Booked By</th>
                            <th className="py-2.5 px-4">Start Time</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                        {activeReport === "audits" && (
                          <>
                            <th className="py-2.5 px-4">Audit ID</th>
                            <th className="py-2.5 px-4">Title</th>
                            <th className="py-2.5 px-4">Auditor</th>
                            <th className="py-2.5 px-4">Discrepancies</th>
                            <th className="py-2.5 px-4 text-right">Status</th>
                          </>
                        )}
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-100 font-sans text-slate-800">
                      {paginatedData.map((item, idx) => (
                        <tr key={item.id || item.tag || item.code || item.ticketNumber || item.auditNumber || idx} className="hover:bg-slate-50/50">
                          {activeReport === "assets" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.tag}</td>
                              <td className="py-3 px-4 font-medium">{item.name}</td>
                              <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{item.serialNumber}</td>
                              <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{item.purchaseDate}</td>
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">${item.purchaseCost?.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono border bg-slate-50 text-slate-600 border-slate-200">
                                  {item.status}
                                </span>
                              </td>
                            </>
                          )}
                          {activeReport === "employees" && (
                            <>
                              <td className="py-3 px-4 font-mono text-slate-500">{item.employeeId || "N/A"}</td>
                              <td className="py-3 px-4 font-semibold text-slate-900">{item.name}</td>
                              <td className="py-3 px-4 font-mono text-slate-600">{item.email}</td>
                              <td className="py-3 px-4">
                                <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border rounded font-mono text-[9px] uppercase">
                                  {item.role}
                                </span>
                              </td>
                              <td className="py-3 px-4 text-right">
                                <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                                  item.status === "Active" ? "bg-emerald-50 text-emerald-700 border-emerald-200" : "bg-red-50 text-red-700 border-red-200"
                                }`}>
                                  {item.status || "Active"}
                                </span>
                              </td>
                            </>
                          )}
                          {activeReport === "departments" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.code}</td>
                              <td className="py-3 px-4 font-medium">{item.name}</td>
                              <td className="py-3 px-4">{item.managerName || "None"}</td>
                              <td className="py-3 px-4 font-mono font-bold">${item.budget?.toLocaleString()}</td>
                              <td className="py-3 px-4 text-right font-mono font-bold text-slate-900">{item.assetCount || 0}</td>
                            </>
                          )}
                          {activeReport === "allocations" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.assetTag}</td>
                              <td className="py-3 px-4 font-semibold text-slate-900">{item.assetName}</td>
                              <td className="py-3 px-4 font-medium">{item.assignedToName}</td>
                              <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{item.expectedReturnDate}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono border bg-slate-50 text-slate-600 border-slate-200">
                                  {item.status}
                                </span>
                              </td>
                            </>
                          )}
                          {activeReport === "maintenance" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.ticketNumber}</td>
                              <td className="py-3 px-4 font-mono font-semibold text-slate-500">{item.assetTag}</td>
                              <td className="py-3 px-4 font-mono font-bold text-slate-900">${item.cost || 0}</td>
                              <td className="py-3 px-4">{item.technicianName || "Unassigned"}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono border bg-slate-50 text-slate-600 border-slate-200">
                                  {item.status}
                                </span>
                              </td>
                            </>
                          )}
                          {activeReport === "bookings" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.assetTag}</td>
                              <td className="py-3 px-4 font-semibold text-slate-900">{item.assetName}</td>
                              <td className="py-3 px-4 font-medium">{item.bookedByName}</td>
                              <td className="py-3 px-4 font-mono text-[10px] text-slate-500">{new Date(item.startDate).toLocaleString()}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono border bg-slate-50 text-slate-600 border-slate-200">
                                  {item.status}
                                </span>
                              </td>
                            </>
                          )}
                          {activeReport === "audits" && (
                            <>
                              <td className="py-3 px-4 font-mono font-semibold text-primary">{item.auditNumber}</td>
                              <td className="py-3 px-4 font-semibold text-slate-900">{item.title}</td>
                              <td className="py-3 px-4 font-medium">{item.assignedAuditorName}</td>
                              <td className="py-3 px-4 font-mono font-bold text-red-600">{item.discrepanciesCount || 0}</td>
                              <td className="py-3 px-4 text-right">
                                <span className="px-2 py-0.5 rounded-full text-[9px] font-mono border bg-slate-50 text-slate-600 border-slate-200">
                                  {item.status}
                                </span>
                              </td>
                            </>
                          )}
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
                    Showing {((currentPage - 1) * pageSize) + 1} to {Math.min(currentPage * pageSize, filteredData.length)} of {filteredData.length} records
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
        </div>
      </div>
    </div>
  );
}
