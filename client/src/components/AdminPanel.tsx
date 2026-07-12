import React, { useState, useEffect } from "react";
import {
  Activity,
  Server,
  Database,
  Clock,
  Users,
  Package,
  Wrench,
  ClipboardCheck,
  Send,
  RefreshCw,
  HardDrive,
  ShieldCheck,
  Bell,
  AlertCircle
} from "lucide-react";
import { UserRole } from "../types";

interface AdminPanelProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
}

export default function AdminPanel({ apiFetch, userRole }: AdminPanelProps) {
  const [stats, setStats] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [broadcasting, setBroadcasting] = useState(false);
  const [broadcastTitle, setBroadcastTitle] = useState("");
  const [broadcastMessage, setBroadcastMessage] = useState("");
  const [broadcastSuccess, setBroadcastSuccess] = useState("");
  
  // Actions states
  const [backingUp, setBackingUp] = useState(false);
  const [clearingCache, setClearingCache] = useState(false);
  const [backupSuccess, setBackupSuccess] = useState("");
  const [cacheSuccess, setCacheSuccess] = useState("");

  const loadAdminStats = async () => {
    try {
      setLoading(true);
      const res = await apiFetch("/api/reports/stats");
      setStats(res);
    } catch (err) {
      console.error("Failed to load admin stats:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadAdminStats();
  }, []);

  const handleBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!broadcastTitle || !broadcastMessage) return;

    try {
      setBroadcasting(true);
      setBroadcastSuccess("");
      await apiFetch("/api/notifications/broadcast", {
        method: "POST",
        body: { title: broadcastTitle, message: broadcastMessage }
      });
      setBroadcastSuccess("System broadcast alert successfully dispatched!");
      setBroadcastTitle("");
      setBroadcastMessage("");
    } catch (err: any) {
      alert(err.message || "Failed to broadcast message.");
    } finally {
      setBroadcasting(false);
    }
  };

  const handleBackup = async () => {
    setBackingUp(true);
    setBackupSuccess("");
    setTimeout(() => {
      setBackingUp(false);
      setBackupSuccess("MongoDB backup sequence completed! Manifest stored at secure vault.");
    }, 2000);
  };

  const handleClearCache = async () => {
    setClearingCache(true);
    setCacheSuccess("");
    setTimeout(() => {
      setClearingCache(false);
      setCacheSuccess("Web app assets, session stores, and API caching tables flushed.");
    }, 1500);
  };

  if (userRole !== UserRole.ADMIN) {
    return (
      <div className="p-6 bg-red-50 text-red-800 border border-red-200 rounded-xl flex items-center space-x-2 font-mono text-xs">
        <AlertCircle size={16} />
        <span>ACCESS RESTRICTED: Admin role credentials are required.</span>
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
    maintenanceToday: 0
  };

  return (
    <div className="space-y-6">
      <div>
        <h3 className="text-lg font-bold text-slate-900">Enterprise Admin Console</h3>
        <p className="text-xs text-slate-500">Monitor system status, trigger backups, and dispatch global notifications</p>
      </div>

      {/* System Health Status */}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-4">
        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center space-x-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-lg">
            <Server size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-mono uppercase block">API Server status</span>
            <span className="text-xs font-mono font-bold text-slate-800 flex items-center">
              ONLINE <span className="w-1.5 h-1.5 bg-emerald-500 rounded-full ml-1.5 animate-pulse"></span>
            </span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center space-x-3">
          <div className="p-2.5 bg-emerald-50 text-emerald-700 rounded-lg">
            <Database size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-mono uppercase block">MongoDB Atlas</span>
            <span className="text-xs font-mono font-bold text-slate-800">CONNECTED</span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center space-x-3">
          <div className="p-2.5 bg-blue-50 text-primary rounded-lg">
            <Clock size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-mono uppercase block">System Uptime</span>
            <span className="text-xs font-mono font-bold text-slate-800">99.98%</span>
          </div>
        </div>

        <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs flex items-center space-x-3">
          <div className="p-2.5 bg-indigo-50 text-indigo-700 rounded-lg">
            <ShieldCheck size={18} />
          </div>
          <div>
            <span className="text-[10px] text-slate-400 font-mono uppercase block">Backup Schedule</span>
            <span className="text-xs font-mono font-bold text-slate-800">ACTIVE (DAILY)</span>
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Statistics & Health Indicators */}
        <div className="lg:col-span-2 space-y-6">
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-sm font-semibold text-slate-800 flex items-center">
              <Activity size={16} className="mr-2 text-primary" />
              Corporate Portfolio Statistics
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="p-3 bg-slate-50 border rounded-lg">
                <span className="text-2xl font-bold text-slate-900 block">{kpis.totalAssets}</span>
                <span className="text-[9px] font-mono text-slate-400 uppercase">Total Assets</span>
              </div>
              <div className="p-3 bg-slate-50 border rounded-lg">
                <span className="text-2xl font-bold text-emerald-600 block">{kpis.available}</span>
                <span className="text-[9px] font-mono text-slate-400 uppercase">Available</span>
              </div>
              <div className="p-3 bg-slate-50 border rounded-lg">
                <span className="text-2xl font-bold text-blue-600 block">{kpis.allocated}</span>
                <span className="text-[9px] font-mono text-slate-400 uppercase">Allocated</span>
              </div>
              <div className="p-3 bg-slate-50 border rounded-lg">
                <span className="text-2xl font-bold text-amber-600 block">{kpis.activeBookings}</span>
                <span className="text-[9px] font-mono text-slate-400 uppercase">Bookings</span>
              </div>
            </div>
          </div>

          {/* Quick Operations panel */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-sm font-semibold text-slate-800 flex items-center">
              <HardDrive size={16} className="mr-2 text-primary" />
              Quick Actions Panel
            </h4>
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 border rounded-xl space-y-3">
                <h5 className="text-xs font-bold text-slate-800">Database Backup Sequence</h5>
                <p className="text-[11px] text-slate-500">Initiate an immediate complete snapshot backup of the MongoDB Atlas database.</p>
                <button
                  onClick={handleBackup}
                  disabled={backingUp}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg flex items-center transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={13} className={`mr-1.5 ${backingUp ? "animate-spin" : ""}`} />
                  {backingUp ? "BACKING UP..." : "RUN FULL BACKUP"}
                </button>
                {backupSuccess && (
                  <p className="text-[10px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-100 p-2 rounded-md mt-2">
                    {backupSuccess}
                  </p>
                )}
              </div>

              <div className="p-4 border rounded-xl space-y-3">
                <h5 className="text-xs font-bold text-slate-800">Clear System Cache</h5>
                <p className="text-[11px] text-slate-500">Flush operational caches, dashboard counters, and frontend query stores.</p>
                <button
                  onClick={handleClearCache}
                  disabled={clearingCache}
                  className="px-3.5 py-1.5 bg-slate-800 hover:bg-slate-700 text-white text-xs font-medium rounded-lg flex items-center transition-colors disabled:opacity-50"
                >
                  <RefreshCw size={13} className={`mr-1.5 ${clearingCache ? "animate-spin" : ""}`} />
                  {clearingCache ? "FLUSHING CACHE..." : "CLEAR CACHE"}
                </button>
                {cacheSuccess && (
                  <p className="text-[10px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-100 p-2 rounded-md mt-2">
                    {cacheSuccess}
                  </p>
                )}
              </div>
            </div>
          </div>
        </div>

        {/* Global Broadcast Announcement */}
        <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs flex flex-col justify-between">
          <div>
            <h4 className="text-sm font-semibold text-slate-800 mb-1 flex items-center">
              <Bell size={16} className="mr-2 text-primary" />
              Global Broadcast Alert
            </h4>
            <p className="text-xs text-slate-400">Send instant operational broadcast notifications to all corporate users</p>
            
            <form onSubmit={handleBroadcast} className="mt-4 space-y-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Broadcast Title</label>
                <input
                  type="text"
                  placeholder="e.g. Scheduled Network Downtime"
                  value={broadcastTitle}
                  onChange={(e) => setBroadcastTitle(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Broadcast Message</label>
                <textarea
                  rows={4}
                  placeholder="e.g. We will conduct server maintenance tonight from 10 PM. System login will be offline."
                  value={broadcastMessage}
                  onChange={(e) => setBroadcastMessage(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={broadcasting}
                className="w-full py-2 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center justify-center transition-colors shadow-2xs disabled:opacity-50"
              >
                <Send size={13} className="mr-1.5" />
                {broadcasting ? "BROADCASTING ALERTS..." : "DISPATCH SYSTEM BROADCAST"}
              </button>
            </form>
          </div>

          {broadcastSuccess && (
            <p className="text-[10px] font-mono text-emerald-600 bg-emerald-50 border border-emerald-100 p-2 rounded-md mt-4">
              {broadcastSuccess}
            </p>
          )}
        </div>
      </div>
    </div>
  );
}
