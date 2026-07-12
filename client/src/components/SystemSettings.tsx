import React, { useState, useEffect } from "react";
import {
  Settings,
  Building2,
  Globe,
  Mail,
  Save,
  ShieldAlert,
  Sliders,
  DollarSign,
  Palette,
  AlertCircle
} from "lucide-react";
import { UserRole } from "../types";

interface SystemSettingsProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
}

export default function SystemSettings({ apiFetch, userRole }: SystemSettingsProps) {
  const [settings, setSettings] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState("");
  const [error, setError] = useState("");

  const loadSettings = async () => {
    try {
      setLoading(true);
      const data = await apiFetch("/api/settings");
      setSettings(data);
    } catch (err: any) {
      setError(err.message || "Failed to load system settings.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadSettings();
  }, []);

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setSaveSuccess("");
      const updated = await apiFetch("/api/settings", {
        method: "PUT",
        body: settings
      });
      setSettings(updated);
      setSaveSuccess("Enterprise configurations successfully persisted.");
      setTimeout(() => setSaveSuccess(""), 4000);
    } catch (err: any) {
      alert(err.message || "Failed to save settings.");
    } finally {
      setSaving(false);
    }
  };

  const handleChange = (key: string, val: any) => {
    setSettings((prev: any) => ({ ...prev, [key]: val }));
  };

  if (userRole !== UserRole.ADMIN) {
    return (
      <div className="p-6 bg-red-50 text-red-800 border border-red-200 rounded-xl flex items-center space-x-2 font-mono text-xs">
        <AlertCircle size={16} />
        <span>ACCESS RESTRICTED: Admin credentials required to modify system settings.</span>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="text-center py-12 font-mono text-xs text-slate-400">RETRIEVING ERP CONFIGURATIONS...</div>
    );
  }

  return (
    <div className="space-y-6 max-w-4xl animate-scale-in">
      <div>
        <h3 className="text-lg font-bold text-slate-900">System Configurations</h3>
        <p className="text-xs text-slate-500">Configure organization profile, currency, timezone, SMTP, and corporate security guidelines</p>
      </div>

      <form onSubmit={handleSaveSettings} className="space-y-6">
        {saveSuccess && (
          <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-lg text-xs font-mono">
            ✓ {saveSuccess}
          </div>
        )}

        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          {/* Section 1: Company Profile */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center font-mono">
              <Building2 size={14} className="mr-1.5 text-primary" />
              Company Profile
            </h4>
            <div className="space-y-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Organization Name</label>
                <input
                  type="text"
                  value={settings.companyName || ""}
                  onChange={(e) => handleChange("companyName", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden font-medium"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Company Logo URL</label>
                <input
                  type="text"
                  placeholder="e.g. /logo.png"
                  value={settings.companyLogo || ""}
                  onChange={(e) => handleChange("companyLogo", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 2: Regional Defaults */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center font-mono">
              <Globe size={14} className="mr-1.5 text-primary" />
              Regional Settings
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Timezone</label>
                <select
                  value={settings.timezone || ""}
                  onChange={(e) => handleChange("timezone", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                >
                  <option value="Asia/Kolkata">Asia/Kolkata (IST)</option>
                  <option value="America/New_York">America/New_York (EST)</option>
                  <option value="Europe/London">Europe/London (GMT)</option>
                  <option value="Asia/Tokyo">Asia/Tokyo (JST)</option>
                </select>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Currency Code</label>
                <select
                  value={settings.currency || ""}
                  onChange={(e) => handleChange("currency", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden font-mono"
                >
                  <option value="INR">INR (₹)</option>
                  <option value="USD">USD ($)</option>
                  <option value="GBP">GBP (£)</option>
                  <option value="EUR">EUR (€)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">System Date Format</label>
                <select
                  value={settings.dateFormat || ""}
                  onChange={(e) => handleChange("dateFormat", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden font-mono"
                >
                  <option value="YYYY-MM-DD">YYYY-MM-DD</option>
                  <option value="DD-MM-YYYY">DD-MM-YYYY</option>
                  <option value="MM/DD/YYYY">MM/DD/YYYY</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 3: SMTP Gateway */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center font-mono">
              <Mail size={14} className="mr-1.5 text-primary" />
              SMTP Email Configuration
            </h4>
            <div className="grid grid-cols-3 gap-3">
              <div className="col-span-2">
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">SMTP Host</label>
                <input
                  type="text"
                  value={settings.smtpHost || ""}
                  onChange={(e) => handleChange("smtpHost", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">SMTP Port</label>
                <input
                  type="number"
                  value={settings.smtpPort || ""}
                  onChange={(e) => handleChange("smtpPort", Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>
              <div className="col-span-3">
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">SMTP Username</label>
                <input
                  type="email"
                  value={settings.smtpUser || ""}
                  onChange={(e) => handleChange("smtpUser", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>
            </div>
          </div>

          {/* Section 4: Security Policy */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center font-mono">
              <ShieldAlert size={14} className="mr-1.5 text-primary" />
              ERP Security Guidelines
            </h4>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Session Timeout (min)</label>
                <input
                  type="number"
                  value={settings.sessionTimeout || 30}
                  onChange={(e) => handleChange("sessionTimeout", Number(e.target.value))}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                />
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Complexity Strength</label>
                <select
                  value={settings.passwordComplexity || "High"}
                  onChange={(e) => handleChange("passwordComplexity", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                >
                  <option value="Low">Low (No rules)</option>
                  <option value="Medium">Medium (Letters & Digits)</option>
                  <option value="High">High (Alphanumeric + Special char)</option>
                </select>
              </div>
              <div className="col-span-2">
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">System Backup Interval</label>
                <select
                  value={settings.backupSchedule || "Daily"}
                  onChange={(e) => handleChange("backupSchedule", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                >
                  <option value="Daily">Daily Snapshot</option>
                  <option value="Weekly">Weekly Backup</option>
                  <option value="Monthly">Monthly Rollup Archive</option>
                </select>
              </div>
            </div>
          </div>

          {/* Section 5: Brand Colors & Theme */}
          <div className="p-5 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-4 md:col-span-2">
            <h4 className="text-xs font-bold text-slate-800 uppercase tracking-wider flex items-center font-mono">
              <Palette size={14} className="mr-1.5 text-primary" />
              Corporate Theme Configuration
            </h4>
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">UI Brand Primary</label>
                <div className="flex items-center space-x-2">
                  <input
                    type="color"
                    value={settings.brandColor || "#2563eb"}
                    onChange={(e) => handleChange("brandColor", e.target.value)}
                    className="w-10 h-8 border border-slate-200 rounded-md cursor-pointer bg-transparent"
                  />
                  <span className="font-mono text-xs text-slate-600">{settings.brandColor || "#2563eb"}</span>
                </div>
              </div>
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Layout Mode</label>
                <select
                  value={settings.theme || "light"}
                  onChange={(e) => handleChange("theme", e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                >
                  <option value="light">Corporate Light Slate</option>
                  <option value="dark">Professional Dark Mode</option>
                </select>
              </div>
              <div className="col-span-2 flex items-center">
                <label className="flex items-center space-x-2.5 text-xs text-slate-600 mt-4 cursor-pointer select-none">
                  <input
                    type="checkbox"
                    checked={settings.notificationAlerts || false}
                    onChange={(e) => handleChange("notificationAlerts", e.target.checked)}
                    className="w-4 h-4 text-primary rounded-sm border-slate-300 focus:ring-0"
                  />
                  <span>Dispatch operational alert notification emails on system events</span>
                </label>
              </div>
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="submit"
            disabled={saving}
            className="px-6 py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs transition-all disabled:opacity-50"
          >
            <Save size={14} className="mr-1.5" />
            {saving ? "SAVING CONFIGURATIONS..." : "PERSIST SYSTEM CONFIGURATIONS"}
          </button>
        </div>
      </form>
    </div>
  );
}
