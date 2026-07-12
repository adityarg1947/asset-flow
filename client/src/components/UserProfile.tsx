import React, { useState, useEffect } from "react";
import {
  User,
  Mail,
  Phone,
  Shield,
  MapPin,
  Calendar,
  Clock,
  Lock,
  Settings,
  Camera,
  CheckCircle,
  Activity,
  FileText,
  Sliders,
  Globe,
  Building2,
  ShieldAlert,
  ShieldCheck,
  KeyRound,
  Users,
  Eye,
  AlertCircle
} from "lucide-react";
import { UserRole, Department, Category } from "../types";

interface UserProfileProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  currentUser: any;
  setCurrentUser: (user: any) => void;
  departments: Department[];
  viewingUserId?: string; // If set and admin, edits/views this specific user
}

export default function UserProfile({
  apiFetch,
  currentUser,
  setCurrentUser,
  departments,
  viewingUserId
}: UserProfileProps) {
  const [activeSubTab, setActiveSubTab] = useState<"overview" | "edit" | "security" | "activity">("overview");
  
  // Profile State
  const [userProfile, setUserProfile] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [successMsg, setSuccessMsg] = useState("");

  // Edit fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [bio, setBio] = useState("");
  const [emergencyContact, setEmergencyContact] = useState("");
  const [timezone, setTimezone] = useState("UTC");
  const [language, setLanguage] = useState("en");
  const [theme, setTheme] = useState("light");

  // Admin-only fields
  const [role, setRole] = useState("");
  const [status, setStatus] = useState("Active");
  const [employeeId, setEmployeeId] = useState("");
  const [departmentId, setDepartmentId] = useState("");

  // Password fields
  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  // Upload Avatar
  const [avatarPreview, setAvatarPreview] = useState<string | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);

  // User activity feed state
  const [activities, setActivities] = useState<any>({
    logs: [],
    bookings: [],
    allocations: [],
    maintenance: []
  });

  const isAdmin = currentUser?.role === UserRole.ADMIN;
  const isEditingOther = viewingUserId && viewingUserId !== currentUser?.id;
  const canAdminEdit = isAdmin && isEditingOther;

  const loadUserProfile = async () => {
    try {
      setLoading(true);
      setError("");
      setSuccessMsg("");
      
      const fetchUrl = canAdminEdit ? `/api/admin/users/${viewingUserId}` : "/api/profile";
      const profile = await apiFetch(fetchUrl);
      setUserProfile(profile);

      // Populate edit fields
      setName(profile.name || "");
      setEmail(profile.email || "");
      setPhone(profile.phone || "");
      setAddress(profile.address || "");
      setBio(profile.bio || "");
      setEmergencyContact(profile.emergencyContact || "");
      setTimezone(profile.timezone || "UTC");
      setLanguage(profile.language || "en");
      setTheme(profile.theme || "light");
      setAvatarPreview(profile.avatar || null);

      if (canAdminEdit) {
        setRole(profile.role || "");
        setStatus(profile.status || "Active");
        setEmployeeId(profile.employeeId || "");
        setDepartmentId(profile.departmentId || "");
      }
    } catch (err: any) {
      setError(err.message || "Failed to download profile details.");
    } finally {
      setLoading(false);
    }
  };

  const loadUserActivity = async () => {
    try {
      // Activity endpoint is mapped. If admin, we fetch logs filtered or use profile activity
      const activityUrl = canAdminEdit 
        ? `/api/profile/activity?userId=${viewingUserId}` // backend routes.ts handles query params
        : "/api/profile/activity";
      const data = await apiFetch(activityUrl);
      setActivities(data);
    } catch (err) {
      console.error("Failed to load user activity:", err);
    }
  };

  useEffect(() => {
    loadUserProfile();
  }, [viewingUserId]);

  useEffect(() => {
    if (activeSubTab === "activity") {
      loadUserActivity();
    }
  }, [activeSubTab, viewingUserId]);

  const handleAvatarChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      const file = e.target.files[0];
      setAvatarFile(file);
      setAvatarPreview(URL.createObjectURL(file));
    }
  };

  const handleUploadAvatar = async () => {
    if (!avatarFile) return;
    try {
      setSaving(true);
      setError("");
      setSuccessMsg("");

      const formData = new FormData();
      formData.append("avatar", avatarFile);

      const uploadUrl = canAdminEdit 
        ? `/api/admin/users/${viewingUserId}/avatar` 
        : "/api/profile/avatar";

      const res = await apiFetch(uploadUrl, {
        method: "POST",
        body: formData
      });

      setSuccessMsg("Profile picture successfully uploaded.");
      setUserProfile((prev: any) => ({ ...prev, avatar: res.avatar }));
      
      if (!isEditingOther) {
        setCurrentUser({ ...currentUser, avatar: res.avatar });
      }
      setAvatarFile(null);
    } catch (err: any) {
      setError(err.message || "Failed to upload avatar picture.");
    } finally {
      setSaving(false);
    }
  };

  const handleUpdateProfile = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setSaving(true);
      setError("");
      setSuccessMsg("");

      const payload: any = {
        name,
        email,
        phone,
        address,
        bio,
        emergencyContact,
        timezone,
        language,
        theme
      };

      if (canAdminEdit) {
        payload.role = role;
        payload.status = status;
        payload.employeeId = employeeId;
        payload.departmentId = departmentId;
      }

      const updateUrl = canAdminEdit ? `/api/admin/users/${viewingUserId}` : "/api/profile";
      const res = await apiFetch(updateUrl, {
        method: "PUT",
        body: payload
      });

      setSuccessMsg(res.message || "Profile details successfully updated.");
      
      if (!isEditingOther) {
        // Update local session
        if (res.token) {
          localStorage.setItem("assetflow_token", res.token);
        }
        setCurrentUser(res.user);
      } else {
        setUserProfile((prev: any) => ({ ...prev, ...payload }));
      }
    } catch (err: any) {
      setError(err.message || "Failed to save profile changes.");
    } finally {
      setSaving(false);
    }
  };

  const handleChangePassword = async (e: React.FormEvent) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      setError("New passwords do not match.");
      return;
    }
    try {
      setSaving(true);
      setError("");
      setSuccessMsg("");

      const payload: any = { newPassword };
      let url = "";

      if (canAdminEdit) {
        url = `/api/admin/users/${viewingUserId}/reset-password`;
      } else {
        payload.currentPassword = currentPassword;
        url = "/api/profile/password";
      }

      const res = await apiFetch(url, {
        method: "PUT",
        body: payload
      });

      setSuccessMsg(res.message || "Password successfully changed.");
      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");
    } catch (err: any) {
      setError(err.message || "Failed to change password.");
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20 font-mono text-xs text-slate-400">
        LOADING ACCOUNT MANIFEST...
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header section */}
      <div className="flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
        <div>
          <h3 className="text-xl font-bold text-slate-900">
            {canAdminEdit ? `Administrative Control: ${userProfile?.name}` : "Profile & Account Cockpit"}
          </h3>
          <p className="text-xs text-slate-500">
            {canAdminEdit 
              ? "Modify Clearance Roles, Departments, and Account Access Settings" 
              : "Manage profile picture, localization settings, passwords, and track sessions."}
          </p>
        </div>
      </div>

      {error && (
        <div className="p-3.5 bg-rose-50 text-rose-700 border border-rose-200 rounded-xl text-xs flex items-center">
          <AlertCircle size={14} className="mr-2 shrink-0" />
          {error}
        </div>
      )}

      {successMsg && (
        <div className="p-3.5 bg-emerald-50 text-emerald-700 border border-emerald-200 rounded-xl text-xs flex items-center">
          <CheckCircle size={14} className="mr-2 shrink-0" />
          {successMsg}
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        {/* SIDE BAR / AVATAR PREVIEW CARD */}
        <div className="lg:col-span-1 space-y-6">
          <div className="bg-white rounded-xl border border-slate-200 p-5 text-center shadow-2xs space-y-4">
            <div className="relative w-28 h-28 mx-auto group">
              {avatarPreview ? (
                <img
                  src={avatarPreview.startsWith("/") ? avatarPreview : avatarPreview}
                  alt={userProfile?.name}
                  className="w-full h-full object-cover rounded-full border border-slate-200"
                />
              ) : (
                <div className="w-full h-full rounded-full bg-indigo-50 border border-indigo-200 text-indigo-700 flex items-center justify-center font-bold text-3xl uppercase">
                  {userProfile?.name?.charAt(0)}
                </div>
              )}

              <label className="absolute bottom-0 right-0 p-1.5 bg-slate-900 text-white rounded-full cursor-pointer hover:bg-indigo-600 transition-colors border border-slate-700">
                <Camera size={14} />
                <input
                  type="file"
                  accept="image/*"
                  onChange={handleAvatarChange}
                  className="hidden"
                />
              </label>
            </div>

            {avatarFile && (
              <div className="pt-1">
                <button
                  type="button"
                  onClick={handleUploadAvatar}
                  disabled={saving}
                  className="w-full py-1 px-3 bg-indigo-600 hover:bg-indigo-700 text-white text-[11px] font-semibold rounded-md transition-colors"
                >
                  {saving ? "UPLOADING..." : "UPLOAD PHOTO"}
                </button>
              </div>
            )}

            <div>
              <h4 className="font-bold text-slate-950 text-sm leading-tight">{userProfile?.name}</h4>
              <p className="text-[11px] text-slate-400 font-mono uppercase mt-1">{userProfile?.role}</p>
            </div>

            <div className="border-t border-slate-100 pt-4 flex flex-col items-stretch text-left text-xs gap-3">
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Department</span>
                <span className="font-medium text-slate-800">{userProfile?.departmentName || "Unassigned"}</span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Clearance Status</span>
                <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                  (userProfile?.status || "Active") === "Active"
                    ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                    : "bg-red-50 text-red-700 border-red-200"
                }`}>
                  {(userProfile?.status || "Active").toUpperCase()}
                </span>
              </div>
              <div className="flex justify-between items-center">
                <span className="text-slate-400">Timezone</span>
                <span className="font-mono text-slate-600">{userProfile?.timezone || "UTC"}</span>
              </div>
            </div>
          </div>

          {/* Sub Navigation Links */}
          <div className="bg-slate-900 rounded-xl p-2.5 text-slate-400 space-y-1">
            <button
              onClick={() => setActiveSubTab("overview")}
              className={`w-full flex items-center px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeSubTab === "overview" ? "bg-slate-850 text-white font-semibold" : "hover:text-white"
              }`}
            >
              <User size={14} className="mr-2.5 text-slate-400" />
              Account Overview
            </button>
            <button
              onClick={() => setActiveSubTab("edit")}
              className={`w-full flex items-center px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeSubTab === "edit" ? "bg-slate-850 text-white font-semibold" : "hover:text-white"
              }`}
            >
              <Sliders size={14} className="mr-2.5 text-slate-400" />
              Edit Profile details
            </button>
            <button
              onClick={() => setActiveSubTab("security")}
              className={`w-full flex items-center px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeSubTab === "security" ? "bg-slate-850 text-white font-semibold" : "hover:text-white"
              }`}
            >
              <Lock size={14} className="mr-2.5 text-slate-400" />
              Security & Credentials
            </button>
            <button
              onClick={() => setActiveSubTab("activity")}
              className={`w-full flex items-center px-3 py-2 text-xs font-medium rounded-lg transition-colors ${
                activeSubTab === "activity" ? "bg-slate-850 text-white font-semibold" : "hover:text-white"
              }`}
            >
              <Activity size={14} className="mr-2.5 text-slate-400" />
              System Activity Timeline
            </button>
          </div>
        </div>

        {/* MAIN SETTINGS AREA */}
        <div className="lg:col-span-3">
          {/* TAB 1: OVERVIEW */}
          {activeSubTab === "overview" && (
            <div className="bg-white rounded-xl border border-slate-200 shadow-2xs divide-y divide-slate-100">
              <div className="p-5">
                <h4 className="text-sm font-semibold text-slate-900 mb-4 flex items-center">
                  <Sliders size={15} className="mr-2 text-indigo-500" />
                  Corporate Details Profile
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Corporate Name</label>
                    <span className="font-semibold text-slate-800 block text-sm">{userProfile?.name}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Employee ID</label>
                    <span className="font-semibold text-slate-800 block font-mono text-sm">{userProfile?.employeeId || "EMP-N/A"}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Corporate Email Address</label>
                    <span className="font-semibold text-slate-800 block font-mono">{userProfile?.email}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Primary Mobile Phone</label>
                    <span className="font-semibold text-slate-800 block font-mono">{userProfile?.phone || "Not Configured"}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Account Role</label>
                    <span className="font-medium text-slate-855 block">{userProfile?.role}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Affiliated Organization</label>
                    <span className="font-medium text-slate-855 block">{userProfile?.organization || "AssetFlow Corp"}</span>
                  </div>
                </div>
              </div>

              <div className="p-5">
                <h4 className="text-sm font-semibold text-slate-900 mb-4 flex items-center">
                  <MapPin size={15} className="mr-2 text-indigo-500" />
                  Localization & Address details
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-xs">
                  <div className="md:col-span-2">
                    <label className="text-slate-400 block mb-1">Mailing Address</label>
                    <span className="text-slate-850 leading-relaxed block">{userProfile?.address || "Not Configured"}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Emergency Contact Info</label>
                    <span className="font-medium text-slate-850 block">{userProfile?.emergencyContact || "Not Configured"}</span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Language Preference</label>
                    <span className="font-medium text-slate-850 block font-mono uppercase">{userProfile?.language || "en"}</span>
                  </div>
                </div>
              </div>

              <div className="p-5">
                <h4 className="text-sm font-semibold text-slate-900 mb-4 flex items-center">
                  <Clock size={15} className="mr-2 text-indigo-500" />
                  Security Session Audits
                </h4>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-x-6 gap-y-4 text-xs">
                  <div>
                    <label className="text-slate-400 block mb-1">Last Login Event</label>
                    <span className="font-mono text-slate-700 block">
                      {userProfile?.lastLogin ? new Date(userProfile.lastLogin).toLocaleString() : "Unknown"}
                    </span>
                  </div>
                  <div>
                    <label className="text-slate-400 block mb-1">Profile Created Date</label>
                    <span className="font-mono text-slate-700 block">
                      {userProfile?.createdAt ? new Date(userProfile.createdAt).toLocaleDateString() : "Unknown"}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 2: EDIT PROFILE */}
          {activeSubTab === "edit" && (
            <form onSubmit={handleUpdateProfile} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
              <h4 className="text-sm font-semibold text-slate-900 mb-2 flex items-center">
                <Sliders size={15} className="mr-2 text-indigo-500" />
                Edit Profile Configurations
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Full Name</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Corporate Email</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Mobile Phone</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-850 font-mono"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Emergency Contact Details</label>
                  <input
                    type="text"
                    value={emergencyContact}
                    onChange={(e) => setEmergencyContact(e.target.value)}
                    placeholder="Name & Relationship - Number"
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-850"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Bio Description</label>
                  <textarea
                    rows={2}
                    value={bio}
                    onChange={(e) => setBio(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="block text-slate-700 font-semibold mb-1">Mailing Address</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  />
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Localization Timezone</label>
                  <select
                    value={timezone}
                    onChange={(e) => setTimezone(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  >
                    <option value="UTC">Coordinated Universal Time (UTC)</option>
                    <option value="EST">Eastern Standard Time (EST)</option>
                    <option value="PST">Pacific Standard Time (PST)</option>
                    <option value="GMT">Greenwich Mean Time (GMT)</option>
                    <option value="IST">Indian Standard Time (IST)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">Interface Language</label>
                  <select
                    value={language}
                    onChange={(e) => setLanguage(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  >
                    <option value="en">English (US)</option>
                    <option value="es">Español</option>
                    <option value="fr">Français</option>
                    <option value="de">Deutsch</option>
                  </select>
                </div>

                <div>
                  <label className="block text-slate-700 font-semibold mb-1">UI Theme Mode</label>
                  <select
                    value={theme}
                    onChange={(e) => setTheme(e.target.value)}
                    className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                  >
                    <option value="light">Default Corporate Light</option>
                    <option value="dark">Secure Dark Cockpit</option>
                  </select>
                </div>
              </div>

              {/* Administrative options */}
              {canAdminEdit && (
                <div className="border-t border-slate-200 pt-4 mt-4 space-y-4">
                  <h5 className="text-[10px] font-mono text-slate-500 tracking-wider uppercase font-semibold">ADMINISTRATIVE OVERLAYS</h5>
                  
                  <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Clearance Role</label>
                      <select
                        value={role}
                        onChange={(e) => setRole(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                      >
                        {Object.values(UserRole).map((r) => (
                          <option key={r} value={r}>{r}</option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Account Access Status</label>
                      <select
                        value={status}
                        onChange={(e) => setStatus(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                      >
                        <option value="Active">Active Clearance</option>
                        <option value="Deactivated">Deactivated / Restricted</option>
                      </select>
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Employee ID Number</label>
                      <input
                        type="text"
                        value={employeeId}
                        onChange={(e) => setEmployeeId(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800 font-mono"
                      />
                    </div>

                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Corporate Department</label>
                      <select
                        value={departmentId}
                        onChange={(e) => setDepartmentId(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0 text-slate-800"
                      >
                        <option value="">Unassigned</option>
                        {departments.map((d) => (
                          <option key={d.id} value={d.id}>{d.name}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              )}

              <div className="pt-2 flex justify-end">
                <button
                  type="submit"
                  disabled={saving}
                  className="px-4 py-2 bg-indigo-600 hover:bg-indigo-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center"
                >
                  <Sliders size={14} className="mr-2" />
                  {saving ? "SAVING..." : "SAVE PROFILE"}
                </button>
              </div>
            </form>
          )}

          {/* TAB 3: ACCOUNT & SECURITY */}
          {activeSubTab === "security" && (
            <div className="space-y-6">
              {/* Reset Password Form */}
              <form onSubmit={handleChangePassword} className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
                <h4 className="text-sm font-semibold text-slate-900 mb-2 flex items-center">
                  <Lock size={15} className="mr-2 text-indigo-500" />
                  {canAdminEdit ? "Administrative Password Reset" : "Update Account Credentials"}
                </h4>

                <div className="grid grid-cols-1 md:grid-cols-3 gap-4 text-xs">
                  {!canAdminEdit && (
                    <div>
                      <label className="block text-slate-700 font-semibold mb-1">Current Password</label>
                      <input
                        type="password"
                        required
                        value={currentPassword}
                        onChange={(e) => setCurrentPassword(e.target.value)}
                        className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0"
                      />
                    </div>
                  )}

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">New Password</label>
                    <input
                      type="password"
                      required
                      value={newPassword}
                      onChange={(e) => setNewPassword(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0"
                    />
                  </div>

                  <div>
                    <label className="block text-slate-700 font-semibold mb-1">Confirm New Password</label>
                    <input
                      type="password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full border border-slate-200 rounded-lg p-2.5 focus:border-indigo-500 focus:ring-0"
                    />
                  </div>
                </div>

                <div className="pt-2 flex justify-end">
                  <button
                    type="submit"
                    disabled={saving}
                    className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold text-xs rounded-lg transition-colors flex items-center"
                  >
                    <KeyRound size={14} className="mr-2" />
                    {saving ? "CHANGING..." : "UPDATE CREDENTIALS"}
                  </button>
                </div>
              </form>

              {/* Two Factor authentication ready placeholder */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
                <div className="flex items-start justify-between">
                  <div>
                    <h4 className="text-sm font-semibold text-slate-900 flex items-center">
                      <ShieldCheck size={16} className="mr-2 text-emerald-500" />
                      Two-Factor Authentication (2FA)
                    </h4>
                    <p className="text-xs text-slate-500 mt-1">Enhance account clearance security with Authenticator TOTP tokens.</p>
                  </div>
                  <span className="px-2 py-0.5 bg-slate-100 text-slate-400 border rounded text-[9px] font-mono">STANDBY READY</span>
                </div>
                <div className="pt-2 flex gap-3 text-xs">
                  <button
                    type="button"
                    disabled
                    className="px-3.5 py-1.5 border border-slate-200 rounded-lg text-slate-400 font-medium cursor-not-allowed bg-slate-50"
                  >
                    ENABLE 2FA
                  </button>
                </div>
              </div>

              {/* Active Sessions */}
              <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-4">
                <div>
                  <h4 className="text-sm font-semibold text-slate-900 flex items-center">
                    <ShieldAlert size={16} className="mr-2 text-indigo-500" />
                    Active Login Sessions
                  </h4>
                  <p className="text-xs text-slate-500 mt-1">View list of logged devices currently accessing your corporate token.</p>
                </div>

                <div className="divide-y divide-slate-100 text-xs">
                  <div className="py-3 flex justify-between items-center">
                    <div className="space-y-0.5">
                      <div className="font-semibold text-slate-900 flex items-center">
                        Chrome Browser on Windows OS
                        <span className="ml-2.5 px-1.5 py-0.5 bg-emerald-100 text-emerald-800 text-[8px] font-bold rounded">THIS DEVICE</span>
                      </div>
                      <div className="text-[10px] text-slate-400 font-mono">Last IP: 127.0.0.1 • Connected now</div>
                    </div>
                    <button
                      type="button"
                      disabled
                      className="px-2 py-1 border border-slate-200 rounded text-slate-400 cursor-not-allowed font-medium text-[10px]"
                    >
                      REVOKE
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* TAB 4: ACTIVITY HISTORY */}
          {activeSubTab === "activity" && (
            <div className="bg-white rounded-xl border border-slate-200 p-5 shadow-2xs space-y-6">
              <h4 className="text-sm font-semibold text-slate-900 flex items-center">
                <Activity size={15} className="mr-2 text-indigo-500" />
                Immutable Activity logs timeline
              </h4>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 text-xs">
                {/* Segment A: System Transactions */}
                <div className="space-y-3">
                  <h5 className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-semibold">SECURITY TRACE DIRECTORY</h5>
                  <div className="space-y-2.5 border-l border-slate-100 pl-3">
                    {activities.logs?.map((log: any) => (
                      <div key={log.id} className="relative space-y-0.5 pb-2">
                        <span className="absolute -left-[16px] top-1.5 w-1.5 h-1.5 bg-indigo-500 rounded-full"></span>
                        <div className="font-semibold text-slate-800">{log.details}</div>
                        <div className="text-[10px] text-slate-400 font-mono flex gap-2">
                          <span>{log.action}</span> • <span>{new Date(log.createdAt).toLocaleDateString()}</span>
                        </div>
                      </div>
                    ))}
                    {activities.logs?.length === 0 && (
                      <div className="text-slate-400 font-mono text-[11px]">No activity history logged.</div>
                    )}
                  </div>
                </div>

                {/* Segment B: Booking and Allocations */}
                <div className="space-y-6">
                  <div className="space-y-3">
                    <h5 className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-semibold">ACTIVE BOOKINGS</h5>
                    <div className="space-y-2 border-l border-slate-100 pl-3">
                      {activities.bookings?.map((b: any) => (
                        <div key={b.id} className="relative space-y-0.5">
                          <span className="absolute -left-[16px] top-1.5 w-1.5 h-1.5 bg-amber-500 rounded-full"></span>
                          <div className="font-semibold text-slate-800">{b.assetName}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Status: {b.status} • Ends: {new Date(b.endDate).toLocaleDateString()}
                          </div>
                        </div>
                      ))}
                      {activities.bookings?.length === 0 && (
                        <div className="text-slate-400 font-mono text-[11px]">No bookings found.</div>
                      )}
                    </div>
                  </div>

                  <div className="space-y-3">
                    <h5 className="font-mono text-[10px] text-slate-400 uppercase tracking-wider font-semibold">HELD ALLOCATIONS</h5>
                    <div className="space-y-2 border-l border-slate-100 pl-3">
                      {activities.allocations?.map((a: any) => (
                        <div key={a.id} className="relative space-y-0.5">
                          <span className="absolute -left-[16px] top-1.5 w-1.5 h-1.5 bg-emerald-500 rounded-full"></span>
                          <div className="font-semibold text-slate-800">{a.name}</div>
                          <div className="text-[10px] text-slate-400 font-mono">
                            Tag: {a.tag} • Serial: {a.serialNumber}
                          </div>
                        </div>
                      ))}
                      {activities.allocations?.length === 0 && (
                        <div className="text-slate-400 font-mono text-[11px]">No allocated assets held.</div>
                      )}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
