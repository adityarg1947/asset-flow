import React, { useEffect, useState } from "react";
import {
  TrendingUp,
  Package,
  CheckCircle,
  AlertTriangle,
  Clock,
  Shuffle,
  FileText,
  Bookmark,
  Sparkles,
  Building2,
  DollarSign,
  Calendar,
  Activity,
  BarChart3,
  ShieldCheck,
} from "lucide-react";
import {
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
  Tooltip,
  Legend,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  CartesianGrid,
  BarChart,
  Bar,
} from "recharts";
import { AssetStatus, UserRole } from "../types";

interface DashboardProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  setCurrentTab: (tab: string) => void;
}

export default function Dashboard({ apiFetch, userRole, setCurrentTab }: DashboardProps) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [insights, setInsights] = useState<string>("");
  const [loadingInsights, setLoadingInsights] = useState(false);
  const [insightsError, setInsightsError] = useState("");
  const [activeSubTab, setActiveSubTab] = useState<"overview" | "reports">("overview");

  const loadStats = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/reports/stats");
      setStats(res);
      setError("");
    } catch (err: any) {
      setError(err.message || "Failed to load dashboard metrics.");
    } finally {
      setLoading(false);
    }
  };

  const loadInsights = async () => {
    try {
      setLoadingInsights(true);
      const res = await apiFetch("/api/reports/ai-insights");
      setInsights(res.insights || "");
      setInsightsError("");
    } catch (err: any) {
      setInsightsError(err.message || "Failed to load AI recommendations.");
    } finally {
      setLoadingInsights(false);
    }
  };

  useEffect(() => {
    loadStats();
    loadInsights();
  }, []);

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin"></div>
        <span className="ml-3 text-slate-500 font-mono text-xs">COLLECTING EXECUTIVE PORTFOLIO ANALYTICS...</span>
      </div>
    );
  }

  if (error) {
    return (
      <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl font-mono text-xs">
        {error}
      </div>
    );
  }

  const kpis = stats?.kpis || {
    totalAssets: 0,
    available: 0,
    allocated: 0,
    underMaint: 0,
    lostCount: 0,
    activeBookings: 0,
    pendingTransfers: 0,
    maintenanceToday: 0,
    assetHealthScore: 100,
    assetUtilization: 0,
    idleAssetsCount: 0,
    upcomingMaintenanceCount: 0
  };

  const distribution = stats?.distribution || [];
  const trends = stats?.maintenanceTrends || [];
  const departmentPerformance = stats?.departmentPerformance || [];
  const maintenanceCostByCategory = stats?.maintenanceCostByCategory || [];
  const ageAnalysis = stats?.ageAnalysis || [];
  const mostBooked = stats?.mostBooked || [];
  const recentActivities = stats?.recentActivities || [];

  const COLORS = ["#004ac6", "#006b5f", "#46566c", "#ba1a1a", "#eab308", "#6366f1", "#a855f7", "#ec4899"];

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200">
        <button
          onClick={() => setActiveSubTab("overview")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "overview"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Building2 size={15} className="mr-2" />
          Executive Overview
        </button>
        <button
          onClick={() => setActiveSubTab("reports")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "reports"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <BarChart3 size={15} className="mr-2" />
          Premium Analytics Reports
        </button>
      </div>

      {activeSubTab === "overview" ? (
        <>
          {/* Upper Grid Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {/* Card 1: Total Assets */}
            <div
              id="kpi-total-assets"
              onClick={() => setCurrentTab("assets")}
              className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs cursor-pointer hover:border-primary/50 transition-all group"
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">Total Managed Portfolio</p>
                  <h3 className="text-3xl font-bold mt-1 text-slate-900 group-hover:text-primary transition-colors">
                    {kpis.totalAssets}
                  </h3>
                </div>
                <div className="p-3 bg-blue-50 text-primary rounded-lg group-hover:bg-primary group-hover:text-white transition-all">
                  <Package size={20} />
                </div>
              </div>
              <div className="mt-3 flex items-center text-xs text-slate-500 font-mono">
                <span className="text-emerald-600 font-semibold mr-1">● {kpis.available}</span> Available for Use
              </div>
            </div>

            {/* Card 2: Asset Utilization */}
            <div
              id="kpi-allocated"
              onClick={() => setCurrentTab("allocations")}
              className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs cursor-pointer hover:border-primary/50 transition-all group"
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">Asset Utilization Rate</p>
                  <h3 className="text-3xl font-bold mt-1 text-slate-900 group-hover:text-primary transition-colors">
                    {kpis.assetUtilization}%
                  </h3>
                </div>
                <div className="p-3 bg-emerald-50 text-emerald-700 rounded-lg group-hover:bg-emerald-700 group-hover:text-white transition-all">
                  <CheckCircle size={20} />
                </div>
              </div>
              <div className="mt-3 flex items-center text-xs text-slate-500 font-mono">
                <span className="text-blue-600 font-semibold mr-1">{kpis.allocated}</span> Active Allocations
              </div>
            </div>

            {/* Card 3: Portfolio Health Score */}
            <div
              className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs hover:border-primary/50 transition-all group"
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">Portfolio Health Score</p>
                  <h3 className="text-3xl font-bold mt-1 text-slate-900 group-hover:text-primary transition-colors">
                    {kpis.assetHealthScore}%
                  </h3>
                </div>
                <div className="p-3 bg-indigo-50 text-indigo-700 rounded-lg group-hover:bg-indigo-700 group-hover:text-white transition-all">
                  <ShieldCheck size={20} />
                </div>
              </div>
              <div className="mt-3 flex items-center text-xs text-slate-500 font-mono">
                <span className="text-red-500 font-semibold mr-1">{kpis.underMaint}</span> Under Maintenance
              </div>
            </div>

            {/* Card 4: Bookings / Idle */}
            <div
              id="kpi-bookings"
              onClick={() => setCurrentTab("bookings")}
              className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs cursor-pointer hover:border-primary/50 transition-all group"
            >
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-xs font-mono text-slate-500 uppercase tracking-wider">Idle Asset Count</p>
                  <h3 className="text-3xl font-bold mt-1 text-slate-900 group-hover:text-primary transition-colors">
                    {kpis.idleAssetsCount}
                  </h3>
                </div>
                <div className="p-3 bg-amber-50 text-amber-700 rounded-lg group-hover:bg-amber-700 group-hover:text-white transition-all">
                  <Clock size={20} />
                </div>
              </div>
              <div className="mt-3 flex items-center text-xs text-slate-500 font-mono">
                <span className="text-amber-600 font-semibold mr-1">{kpis.activeBookings}</span> Bookings Scheduled
              </div>
            </div>
          </div>

          {/* Smart AI Insights & Executive Recommendations Section */}
          <div className="p-5 bg-gradient-to-r from-slate-900 via-indigo-950 to-slate-900 text-white rounded-xl shadow-md border border-indigo-500/20 relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-8 opacity-5 pointer-events-none group-hover:scale-110 transition-transform duration-500">
              <Sparkles size={120} />
            </div>
            <div className="flex items-center justify-between mb-3.5 relative z-10">
              <div className="flex items-center space-x-2.5">
                <div className="p-2 bg-indigo-500/20 text-indigo-400 border border-indigo-500/30 rounded-lg animate-pulse">
                  <Sparkles size={16} />
                </div>
                <div>
                  <h4 className="text-sm font-semibold tracking-tight text-white flex items-center">
                    Smart Operations AI Insights
                  </h4>
                  <p className="text-[10px] text-indigo-300 font-mono uppercase tracking-wider">Dynamic Strategic Guidance</p>
                </div>
              </div>
              <button
                onClick={loadInsights}
                disabled={loadingInsights}
                className="text-[10px] font-mono bg-indigo-500/20 hover:bg-indigo-500/35 border border-indigo-500/30 px-2.5 py-1 rounded-md text-indigo-300 hover:text-white transition-all disabled:opacity-50"
              >
                {loadingInsights ? "RE-CALCULATING..." : "REFRESH ANALYSIS"}
              </button>
            </div>

            {loadingInsights ? (
              <div className="flex items-center space-x-3 py-6 text-xs text-indigo-300 font-mono">
                <div className="w-4 h-4 border-2 border-indigo-400 border-t-transparent rounded-full animate-spin"></div>
                <span>ANALYZING SYSTEM DATA STREAMS...</span>
              </div>
            ) : insightsError ? (
              <div className="text-xs text-rose-400 font-mono py-2 bg-rose-500/10 px-3 rounded-lg border border-rose-500/20">
                {insightsError}
              </div>
            ) : (
              <div className="text-xs text-slate-300 leading-relaxed font-sans space-y-3 relative z-10">
                {insights ? (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    {insights.split("\n").filter(line => line.trim().startsWith("-")).map((line, idx) => {
                      const cleaned = line.replace(/^-\s*(\*\*)?/, "").replace(/\*\*$/, "").trim();
                      const parts = cleaned.split(":");
                      const title = parts.length > 1 ? parts[0] : "";
                      const desc = parts.length > 1 ? parts.slice(1).join(":") : cleaned;
                      return (
                        <div key={cleaned} className="bg-white/5 hover:bg-white/10 border border-white/5 hover:border-indigo-500/20 rounded-lg p-3.5 transition-all duration-200 animate-scale-in">
                          <div className="flex items-start space-x-2">
                            <span className="text-indigo-400 font-bold mt-0.5 font-mono">0{idx + 1}.</span>
                            <div>
                              {title && <span className="font-semibold text-white block mb-0.5">{title}</span>}
                              <p className="text-slate-300 text-[11px] leading-relaxed">{desc.trim()}</p>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : (
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div className="bg-white/5 border border-white/5 rounded-lg p-3.5">
                      <span className="font-semibold text-white block mb-0.5">Underutilized Asset pool</span>
                      <p className="text-slate-300 text-[11px]">Approximately {kpis.idleAssetsCount} premium hardware assets have remained idle for over 90 days. Recommend redistribution to High-growth teams.</p>
                    </div>
                    <div className="bg-white/5 border border-white/5 rounded-lg p-3.5">
                      <span className="font-semibold text-white block mb-0.5">High Maintenance Overhead</span>
                      <p className="text-slate-300 text-[11px]">Computing Devices account for the largest share of resolutions cost. Verify hardware lifespans to lower replacement budgets.</p>
                    </div>
                    <div className="bg-white/5 border border-white/5 rounded-lg p-3.5">
                      <span className="font-semibold text-white block mb-0.5">Audit Compliance Readiness</span>
                      <p className="text-slate-300 text-[11px]">Latest compliance audits indicate {kpis.assetHealthScore}% verified alignment. Re-verify the outstanding 2 discrepancies.</p>
                    </div>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Primary Analytics Visualization Section */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Chart 1: Maintenance Trends */}
            <div className="lg:col-span-2 p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <div className="flex justify-between items-center mb-4">
                <h4 className="text-sm font-semibold text-slate-800 flex items-center">
                  <TrendingUp className="mr-2 text-primary" size={18} />
                  Maintenance Resolution Performance
                </h4>
                <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full">
                  MONTHLY HISTORIC RESOLUTIONS
                </span>
              </div>
              <div className="h-[280px]">
                {trends.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <AreaChart data={trends} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <defs>
                        <linearGradient id="colorCount" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="5%" stopColor="#2563eb" stopOpacity={0.2} />
                          <stop offset="95%" stopColor="#2563eb" stopOpacity={0.0} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="month" tick={{ fontSize: 10, fontFamily: "monospace" }} stroke="#94a3b8" />
                      <YAxis tick={{ fontSize: 10, fontFamily: "monospace" }} stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "none",
                          borderRadius: "8px",
                          color: "#fff",
                          fontSize: "11px",
                          fontFamily: "monospace",
                        }}
                      />
                      <Area type="monotone" dataKey="count" name="Tickets Closed" stroke="#2563eb" strokeWidth={2.5} fillOpacity={1} fill="url(#colorCount)" />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-xs text-slate-400 font-mono">
                    No sufficient trend data logged.
                  </div>
                )}
              </div>
            </div>

            {/* Chart 2: Category Distribution */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-1 flex items-center">
                  <Package className="mr-2 text-primary" size={18} />
                  Asset Inventory Division
                </h4>
                <p className="text-xs text-slate-400">Relative share by category</p>
              </div>
              <div className="h-[200px] my-2 relative">
                {distribution.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={distribution}
                        cx="50%"
                        cy="50%"
                        innerRadius={55}
                        outerRadius={80}
                        paddingAngle={3}
                        dataKey="count"
                      >
                        {distribution.map((entry: any, index: number) => (
                          <Cell key={`cell-${entry.name}`} fill={COLORS[index % COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "none",
                          borderRadius: "8px",
                          color: "#fff",
                          fontSize: "11px",
                        }}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-xs text-slate-400 font-mono">
                    Empty Inventory
                  </div>
                )}
              </div>
              <div className="space-y-1.5 max-h-[100px] overflow-y-auto custom-scrollbar">
                {distribution.map((entry: any, index: number) => (
                  <div key={entry.name} className="flex justify-between items-center text-xs">
                    <div className="flex items-center text-slate-600">
                      <span
                        className="w-2.5 h-2.5 rounded-full mr-2"
                        style={{ backgroundColor: COLORS[index % COLORS.length] }}
                      ></span>
                      <span className="truncate max-w-[140px]">{entry.name}</span>
                    </div>
                    <span className="font-mono text-slate-900 font-medium">
                      {entry.count} ({entry.percentage}%)
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Recent Security Logs & Audit Trail */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
            <div className="flex justify-between items-center mb-4">
              <h4 className="text-sm font-semibold text-slate-800 flex items-center font-sans">
                <Activity className="mr-2 text-primary" size={18} />
                Corporate Operations Log Trail
              </h4>
              <span className="text-[10px] font-mono bg-slate-100 text-slate-600 px-2 py-0.5 rounded-full uppercase">
                REALTIME COMPLIANCE AUDIT
              </span>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Employee</th>
                    <th className="py-2.5 px-3">Action Description</th>
                    <th className="py-2.5 px-3">System Details</th>
                    <th className="py-2.5 px-3 text-right">Access IP</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-slate-700">
                  {recentActivities.map((act: any) => (
                    <tr key={act.id} className="hover:bg-slate-50/50 transition-colors">
                      <td className="py-2.5 px-3 font-mono text-[10px] text-slate-500">
                        {new Date(act.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-slate-800">{act.email}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 bg-slate-100 text-slate-700 border border-slate-200 rounded-md font-mono text-[9px] uppercase">
                          {act.action}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-slate-600 max-w-xs truncate">{act.details}</td>
                      <td className="py-2.5 px-3 text-right font-mono text-slate-400">{act.ip}</td>
                    </tr>
                  ))}
                  {recentActivities.length === 0 && (
                    <tr>
                      <td colSpan={5} className="text-center py-6 font-mono text-slate-400">No operations logged yet.</td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </>
      ) : (
        /* PREMIUM REPORTS & ANALYTICS */
        <div className="space-y-6 animate-scale-in">
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
            {/* Report 1: Department Utilization */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <h4 className="text-sm font-semibold text-slate-800 mb-4 flex items-center">
                <Building2 size={16} className="mr-2 text-primary" />
                Top Departments by Asset Utilization
              </h4>
              <div className="h-[260px]">
                {departmentPerformance.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={departmentPerformance} margin={{ top: 10, right: 10, left: -20, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f1f5f9" />
                      <XAxis dataKey="code" tick={{ fontSize: 10, fontFamily: "monospace" }} stroke="#94a3b8" />
                      <YAxis tick={{ fontSize: 10, fontFamily: "monospace" }} stroke="#94a3b8" unit="%" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "none",
                          borderRadius: "8px",
                          color: "#fff",
                          fontSize: "11px",
                        }}
                      />
                      <Bar dataKey="utilization" name="Utilization Rate" fill="#004ac6" radius={[4, 4, 0, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-xs text-slate-400 font-mono">No stats data found.</div>
                )}
              </div>
            </div>

            {/* Report 2: Maintenance cost analysis */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <h4 className="text-sm font-semibold text-slate-800 mb-4 flex items-center">
                <DollarSign size={16} className="mr-2 text-emerald-600" />
                Cumulative Maintenance Cost by Category
              </h4>
              <div className="h-[260px]">
                {maintenanceCostByCategory.length > 0 ? (
                  <ResponsiveContainer width="100%" height="100%">
                    <BarChart data={maintenanceCostByCategory} layout="vertical" margin={{ top: 10, right: 10, left: 30, bottom: 0 }}>
                      <CartesianGrid strokeDasharray="3 3" horizontal={false} stroke="#f1f5f9" />
                      <XAxis type="number" tick={{ fontSize: 10, fontFamily: "monospace" }} stroke="#94a3b8" unit="$" />
                      <YAxis dataKey="name" type="category" tick={{ fontSize: 9 }} stroke="#94a3b8" />
                      <Tooltip
                        contentStyle={{
                          backgroundColor: "#0f172a",
                          border: "none",
                          borderRadius: "8px",
                          color: "#fff",
                          fontSize: "11px",
                        }}
                      />
                      <Bar dataKey="cost" name="Total Spend" fill="#006b5f" radius={[0, 4, 4, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <div className="flex items-center justify-center h-full text-xs text-slate-400 font-mono">No maintenance costs recorded.</div>
                )}
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Report 3: Age Analysis */}
            <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-xs">
              <h4 className="text-sm font-semibold text-slate-800 mb-4 flex items-center">
                <Calendar size={16} className="mr-2 text-primary" />
                Asset Portfolio Age Analysis
              </h4>
              <div className="h-[200px]">
                <ResponsiveContainer width="100%" height="100%">
                  <PieChart>
                    <Pie
                      data={ageAnalysis}
                      cx="50%"
                      cy="50%"
                      innerRadius={45}
                      outerRadius={70}
                      paddingAngle={3}
                      dataKey="count"
                    >
                      {ageAnalysis.map((entry: any, index: number) => (
                        <Cell key={`cell-${entry.name}`} fill={COLORS[(index + 3) % COLORS.length]} />
                      ))}
                    </Pie>
                    <Tooltip
                      contentStyle={{
                        backgroundColor: "#0f172a",
                        border: "none",
                        borderRadius: "8px",
                        color: "#fff",
                        fontSize: "11px",
                      }}
                    />
                  </PieChart>
                </ResponsiveContainer>
              </div>
              <div className="space-y-1 mt-3">
                {ageAnalysis.map((entry: any, index: number) => (
                  <div key={entry.name} className="flex justify-between items-center text-xs">
                    <div className="flex items-center text-slate-600">
                      <span
                        className="w-2.5 h-2.5 rounded-full mr-2"
                        style={{ backgroundColor: COLORS[(index + 3) % COLORS.length] }}
                      ></span>
                      <span>{entry.name}</span>
                    </div>
                    <span className="font-mono text-slate-900 font-medium">{entry.count} Devices</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Report 4: Most Booked Resources */}
            <div className="lg:col-span-2 p-5 bg-white rounded-xl border border-slate-200 shadow-xs flex flex-col justify-between">
              <div>
                <h4 className="text-sm font-semibold text-slate-800 mb-1 flex items-center">
                  <Bookmark size={16} className="mr-2 text-primary" />
                  Top Booked Resources & Devices
                </h4>
                <p className="text-xs text-slate-400">Most frequently reserved shared assets</p>
              </div>
              <div className="overflow-x-auto mt-4">
                <table className="w-full text-left border-collapse text-xs">
                  <thead>
                    <tr className="border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                      <th className="py-2.5 px-3">Asset Tag</th>
                      <th className="py-2.5 px-3">Resource Name</th>
                      <th className="py-2.5 px-3 text-right">Cumulative Bookings</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100 text-slate-700">
                    {mostBooked.map((item: any, idx: number) => (
                      <tr key={item.tag} className="hover:bg-slate-50/50">
                        <td className="py-3 px-3 font-mono font-semibold text-primary">{item.tag}</td>
                        <td className="py-3 px-3 font-medium text-slate-800">{item.name}</td>
                        <td className="py-3 px-3 text-right font-mono font-bold text-slate-900">{item.count} Times</td>
                      </tr>
                    ))}
                    {mostBooked.length === 0 && (
                      <tr>
                        <td colSpan={3} className="text-center py-6 font-mono text-slate-400">No resource reservations logged.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Quick Action Rails */}
      <div className="p-5 bg-slate-900 text-white rounded-xl shadow-xs flex flex-col md:flex-row justify-between items-center gap-4">
        <div>
          <h4 className="text-base font-semibold">Active Operations Launchpad</h4>
          <p className="text-xs text-slate-400 mt-0.5">Rapid access to critical workflow actions</p>
        </div>
        <div className="flex flex-wrap gap-2.5 w-full md:w-auto">
          <button
            onClick={() => setCurrentTab("assets")}
            className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-primary hover:bg-primary-container text-white text-xs font-medium rounded-lg transition-colors font-mono uppercase tracking-wider"
          >
            <Package size={14} className="mr-2" />
            + Register Asset
          </button>
          <button
            onClick={() => setCurrentTab("allocations")}
            className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg border border-slate-700 transition-colors font-mono uppercase tracking-wider"
          >
            <Shuffle size={14} className="mr-2" />
            Allocate Item
          </button>
          <button
            onClick={() => setCurrentTab("bookings")}
            className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg border border-slate-700 transition-colors font-mono uppercase tracking-wider"
          >
            <Bookmark size={14} className="mr-2" />
            Reserve Room/Device
          </button>
          <button
            onClick={() => window.open("/api/reports/pdf?token=" + localStorage.getItem("assetflow_token"), "_blank")}
            className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white text-xs font-medium rounded-lg transition-colors font-mono uppercase tracking-wider"
          >
            <FileText size={14} className="mr-2" />
            Export PDF
          </button>
          <button
            onClick={() => window.open("/api/reports/csv?token=" + localStorage.getItem("assetflow_token"), "_blank")}
            className="flex-1 md:flex-none flex items-center justify-center px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-medium rounded-lg transition-colors font-mono uppercase tracking-wider"
          >
            <FileText size={14} className="mr-2" />
            Export CSV
          </button>
        </div>
      </div>
    </div>
  );
}
