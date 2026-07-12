import React, { useEffect, useState } from "react";
import { ShieldCheck, Calendar, Globe, Terminal, User } from "lucide-react";
import { ActivityLog, UserRole } from "../types";

interface ActivityLogsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
}

export default function ActivityLogs({ apiFetch, userRole }: ActivityLogsProps) {
  const [logs, setLogs] = useState<ActivityLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const loadLogs = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/api/logs");
      setLogs(data);
    } catch (err: any) {
      setError(err.message || "Failed to download system activity logs.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadLogs();
  }, []);

  return (
    <div className="space-y-6">
      <div className="flex justify-between items-center">
        <div>
          <h3 className="text-lg font-bold text-slate-900">Security Audit Logs</h3>
          <p className="text-xs text-slate-500">Immutable trace sequence logging active sessions, role changes, and database CRUD transactions</p>
        </div>
        <button
          onClick={loadLogs}
          className="px-3 py-1.5 border border-slate-200 hover:bg-slate-50 rounded-lg text-xs font-mono font-semibold text-slate-700"
        >
          REFRESH TIMELINE
        </button>
      </div>

      {loading ? (
        <div className="text-center py-8 font-mono text-xs text-slate-400">PULLING ENCRYPTION LOGS...</div>
      ) : error ? (
        <div className="p-4 bg-red-50 text-red-700 border border-red-200 rounded-xl font-mono text-xs">
          {error}
        </div>
      ) : logs.length === 0 ? (
        <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl font-mono text-xs text-slate-400">
          No system trace records found.
        </div>
      ) : (
        <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
          <div className="bg-slate-50 border-b border-slate-200 px-4 py-2.5 flex items-center justify-between text-[10px] font-mono text-slate-500 uppercase">
            <span>Security Trace Timeline (capped at 500 records)</span>
            <span className="flex items-center text-emerald-700">
              <ShieldCheck size={11} className="mr-1" /> CORE LOGGING SECURE
            </span>
          </div>

          <div className="divide-y divide-slate-100 font-mono text-xs max-h-[550px] overflow-y-auto custom-scrollbar">
            {logs.map((log) => (
              <div key={log.id} className="p-3.5 hover:bg-slate-50/40 transition-colors flex flex-col md:flex-row justify-between items-start md:items-center gap-3">
                <div className="space-y-1">
                  <div className="flex items-center space-x-2.5">
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-700 rounded text-[9px] font-bold uppercase tracking-wider">
                      {log.action}
                    </span>
                    <span className="font-semibold text-slate-900 text-xs">{log.details}</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-[10px] text-slate-400">
                    <span className="flex items-center">
                      <User size={11} className="mr-1 text-slate-400" /> {log.email}
                    </span>
                    <span className="flex items-center">
                      <Globe size={11} className="mr-1 text-slate-400" /> IP: {log.ip}
                    </span>
                  </div>
                </div>

                <div className="text-[10px] text-slate-400 flex items-center whitespace-nowrap self-end md:self-center">
                  <Calendar size={11} className="mr-1 text-slate-400" />
                  {new Date(log.createdAt).toLocaleString()}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
