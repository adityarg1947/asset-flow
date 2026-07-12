import React, { useEffect, useState } from "react";
import {
  Package,
  Building2,
  Bookmark,
  Users,
  UserCheck,
  Shuffle,
  Calendar,
  Wrench,
  ClipboardCheck,
  Terminal,
  LogOut,
  Bell,
  Search,
  User,
  ShieldAlert,
  Menu,
  X,
  FileText,
  AlertCircle,
  KeyRound,
  CheckCircle,
  ShieldCheck,
  BarChart3,
  Settings,
} from "lucide-react";

import { AppNotification, Asset, Category, Department, User as CorporateUser, UserRole } from "./types";
import Dashboard from "./components/Dashboard";
import Assets from "./components/Assets";
import OrgHierarchy from "./components/OrgHierarchy";
import Allocations from "./components/Allocations";
import Bookings from "./components/Bookings";
import MaintenanceView from "./components/Maintenance";
import Audits from "./components/Audits";
import ActivityLogs from "./components/ActivityLogs";
import AdminPanel from "./components/AdminPanel";
import ReportCenter from "./components/ReportCenter";
import SystemSettings from "./components/SystemSettings";
import UserProfile from "./components/UserProfile";

export default function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem("assetflow_token"));
  const [currentUser, setCurrentUser] = useState<CorporateUser | null>(null);
  const [activeTab, setActiveTab] = useState<string>("dashboard");
  const [profileUserId, setProfileUserId] = useState<string | undefined>(undefined);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [avatarDropdownOpen, setAvatarDropdownOpen] = useState(false);

  // Auth pages toggle: "login" | "signup" | "forgot" | "reset"
  const [authPage, setAuthPage] = useState<"login" | "signup" | "forgot" | "reset">("login");
  const [authError, setAuthError] = useState("");
  const [authSuccess, setAuthSuccess] = useState("");

  // Input states
  const [loginEmail, setLoginEmail] = useState("");
  const [loginPassword, setLoginPassword] = useState("");
  const [signupName, setSignupName] = useState("");
  const [signupEmail, setSignupEmail] = useState("");
  const [signupPassword, setSignupPassword] = useState("");
  const [recoveryEmail, setRecoveryEmail] = useState("");
  const [resetEmail, setResetEmail] = useState("");
  const [resetPassword, setResetPassword] = useState("");

  // Shared master datasets for filter dropdowns
  const [categories, setCategories] = useState<Category[]>([]);
  const [departments, setDepartments] = useState<Department[]>([]);

  // Notifications
  const [notifications, setNotifications] = useState<AppNotification[]>([]);
  const [showNotifMenu, setShowNotifMenu] = useState(false);

  // Global search
  const [globalQuery, setGlobalQuery] = useState("");
  const [allAssets, setAllAssets] = useState<Asset[]>([]);
  const [showSearchResults, setShowSearchResults] = useState(false);

  // Responsive sidebar
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [orgSubTab, setOrgSubTab] = useState<"departments" | "categories" | "employees" | undefined>(undefined);
  const [isAdminSectionOpen, setIsAdminSectionOpen] = useState(true);

  // Generic full-stack API request fetcher
  const apiFetch = async (endpoint: string, options: any = {}) => {
    const url = endpoint.startsWith("/api") ? endpoint : `/api${endpoint}`;
    const headers: Record<string, string> = {
      "Content-Type": "application/json",
    };

    const activeToken = token || localStorage.getItem("assetflow_token");
    if (activeToken) {
      headers["Authorization"] = `Bearer ${activeToken}`;
    }

    const config = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    };

    if (options.body && !(options.body instanceof FormData)) {
      config.body = JSON.stringify(options.body);
    }

    const res = await fetch(url, config);
    if (!res.ok) {
      const errBody = await res.json().catch(() => ({}));
      throw new Error(errBody.message || `API error (HTTP ${res.status})`);
    }

    return res.json();
  };

  const loadProfile = async () => {
    if (!token) return;
    try {
      setLoadingProfile(true);
      const profile = await apiFetch("/api/auth/me");
      setCurrentUser(profile);
      await Promise.all([loadOrgData(), loadNotifications(), syncAssetsIndex()]);
    } catch (err) {
      console.error("Failed to recover user profile. Logging out...");
      handleLogout();
    } finally {
      setLoadingProfile(false);
    }
  };

  const loadOrgData = async () => {
    try {
      const [cats, depts] = await Promise.all([
        apiFetch("/api/categories"),
        apiFetch("/api/departments"),
      ]);
      setCategories(cats);
      setDepartments(depts);
    } catch (err) {
      console.error("Failed to load layout organizational data:", err);
    }
  };

  const loadNotifications = async () => {
    try {
      const notifs = await apiFetch("/api/notifications");
      setNotifications(notifs);
    } catch (err) {
      console.error("Notifications sync failed:", err);
    }
  };

  const syncAssetsIndex = async () => {
    try {
      const assets = await apiFetch("/api/assets");
      setAllAssets(assets);
    } catch (err) {
      console.error("Failed to fetch assets for global search index:", err);
    }
  };

  useEffect(() => {
    if (token) {
      loadProfile();
    }
  }, [token]);

  // Client-side Hash Router
  useEffect(() => {
    if (!currentUser) return;

    const handleLocationHashChange = () => {
      const hash = window.location.hash || "#dashboard";
      const routeWithQuery = hash.replace("#", "");
      const [route, queryStr] = routeWithQuery.split("?");
      const params = new URLSearchParams(queryStr || "");
      const userId = params.get("userId") || undefined;

      setProfileUserId(userId);

      // Handle Admin Routes & Protection
      if (route.startsWith("admin")) {
        if (currentUser.role !== UserRole.ADMIN) {
          window.location.hash = "#dashboard";
          return;
        }

        // Sub-routes mapping
        if (route === "admin" || route === "admin/dashboard") {
          setActiveTab("admin");
          setOrgSubTab(undefined);
        } else if (route === "admin/users") {
          setActiveTab("org");
          setOrgSubTab("employees");
        } else if (route === "admin/departments") {
          setActiveTab("org");
          setOrgSubTab("departments");
        } else if (route === "admin/categories") {
          setActiveTab("org");
          setOrgSubTab("categories");
        } else if (route === "admin/roles") {
          setActiveTab("org");
          setOrgSubTab("employees");
        } else if (route === "admin/reports") {
          setActiveTab("reports");
          setOrgSubTab(undefined);
        } else if (route === "admin/settings") {
          setActiveTab("settings");
          setOrgSubTab(undefined);
        } else if (route === "admin/activity") {
          setActiveTab("logs");
          setOrgSubTab(undefined);
        }
      } else {
        // Standard User Routes
        if (route === "settings/profile") {
          setActiveTab("profile");
        } else {
          setActiveTab(route);
        }
        setOrgSubTab(undefined);
      }
    };

    window.addEventListener("hashchange", handleLocationHashChange);
    handleLocationHashChange();

    return () => {
      window.removeEventListener("hashchange", handleLocationHashChange);
    };
  }, [currentUser]);

  // Periodic notifications polling to act as a real-time system reminder
  useEffect(() => {
    if (!currentUser) return;
    const interval = setInterval(() => {
      loadNotifications();
    }, 15000); // 15s interval polling
    return () => clearInterval(interval);
  }, [currentUser]);

  const handleLogin = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAuthError("");
      setAuthSuccess("");
      const res = await apiFetch("/api/auth/login", {
        method: "POST",
        body: { email: loginEmail, password: loginPassword },
      });

      localStorage.setItem("assetflow_token", res.token);
      setToken(res.token);
      setCurrentUser(res.user);
    } catch (err: any) {
      setAuthError(err.message || "Invalid credentials.");
    }
  };

  const handleSignup = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAuthError("");
      setAuthSuccess("");
      await apiFetch("/api/auth/signup", {
        method: "POST",
        body: { name: signupName, email: signupEmail, password: signupPassword },
      });

      setAuthSuccess("Registration completed successfully! Please sign in.");
      setAuthPage("login");
      // Pre-populate login form email
      setLoginEmail(signupEmail);
    } catch (err: any) {
      setAuthError(err.message || "Registration failed.");
    }
  };

  const handleForgotPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAuthError("");
      setAuthSuccess("");
      await apiFetch("/api/auth/forgot-password", {
        method: "POST",
        body: { email: recoveryEmail },
      });
      setAuthSuccess("A password recovery link has been dispatched to your email address.");
      setAuthPage("reset");
      setResetEmail(recoveryEmail);
    } catch (err: any) {
      setAuthError(err.message || "Email address is not registered.");
    }
  };

  const handleResetPassword = async (e: React.FormEvent) => {
    e.preventDefault();
    try {
      setAuthError("");
      setAuthSuccess("");
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: { email: resetEmail, newPassword: resetPassword },
      });
      setAuthSuccess("Password successfully updated. You can now log in.");
      setAuthPage("login");
    } catch (err: any) {
      setAuthError(err.message || "Failed to update security credentials.");
    }
  };

  const handleLogout = () => {
    localStorage.removeItem("assetflow_token");
    setToken(null);
    setCurrentUser(null);
    setNotifications([]);
    setActiveTab("dashboard");
  };

  const handleMarkAllRead = async () => {
    try {
      await apiFetch("/api/notifications/read-all", { method: "PATCH" });
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  const handleMarkOneRead = async (id: string) => {
    try {
      await apiFetch(`/api/notifications/${id}/read`, { method: "PATCH" });
      loadNotifications();
    } catch (err) {
      console.error(err);
    }
  };

  // Global search filtering
  const searchResults = globalQuery.trim()
    ? allAssets.filter(
        (a) =>
          a.name.toLowerCase().includes(globalQuery.toLowerCase()) ||
          a.tag.toLowerCase().includes(globalQuery.toLowerCase()) ||
          a.serialNumber.toLowerCase().includes(globalQuery.toLowerCase())
      )
    : [];

  const unreadCount = notifications.filter((n) => !n.isRead).length;

  if (token && !currentUser) {
    return (
      <div className="flex items-center justify-center min-h-screen bg-slate-50">
        <div className="text-center space-y-3 font-mono text-xs text-slate-500">
          <div className="w-8 h-8 border-4 border-primary border-t-transparent rounded-full animate-spin mx-auto"></div>
          <p className="uppercase tracking-widest">BOOTSTRAPPING SECURITY MODULES...</p>
        </div>
      </div>
    );
  }

  // ==========================================
  // AUTHENTICATION OUT-OF-SESSION GATEWAYS
  // ==========================================
  if (!currentUser) {
    return (
      <div className="min-h-screen bg-linear-to-b from-slate-100 to-slate-200 flex items-center justify-center p-4">
        <div className="w-full max-w-md bg-white border border-slate-200 shadow-2xl rounded-2xl overflow-hidden animate-scale-in">
          {/* Header branding */}
          <div className="p-6 bg-slate-900 text-white flex flex-col items-center">
            <div className="p-3 bg-primary/20 text-primary border border-primary/30 rounded-xl mb-3">
              <Package size={28} />
            </div>
            <h1 className="text-xl font-bold font-sans tracking-tight">AssetFlow ERP</h1>
            <p className="text-[10px] text-slate-400 font-mono mt-0.5 uppercase tracking-wider">
              ENTERPRISE ASSET & RESOURCE SYSTEM
            </p>
          </div>

          <div className="p-6 space-y-4">
            {authError && (
              <div className="p-3 bg-red-50 text-red-600 border border-red-100 rounded-lg text-xs font-mono flex items-center">
                <AlertCircle size={16} className="mr-2 shrink-0" />
                {authError}
              </div>
            )}
            {authSuccess && (
              <div className="p-3 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-lg text-xs font-mono flex items-center">
                <CheckCircle size={16} className="mr-2 shrink-0" />
                {authSuccess}
              </div>
            )}

            {/* A. LOGIN FORM */}
            {authPage === "login" && (
              <form onSubmit={handleLogin} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Corporate Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. alex.pierce@company.com"
                    value={loginEmail}
                    onChange={(e) => setLoginEmail(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
                <div>
                  <div className="flex justify-between items-center mb-1">
                    <label className="block text-[10px] font-mono uppercase text-slate-500">Master Password</label>
                    <button
                      type="button"
                      onClick={() => setAuthPage("forgot")}
                      className="text-[10px] font-mono text-primary hover:underline"
                    >
                      FORGOT PASSWORD?
                    </button>
                  </div>
                  <input
                    type="password"
                    placeholder="••••••••"
                    value={loginPassword}
                    onChange={(e) => setLoginPassword(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2"
                >
                  SIGN IN TO WORKSPACE
                </button>

                <div className="text-center pt-2">
                  <span className="text-xs text-slate-400">First time here? </span>
                  <button
                    type="button"
                    onClick={() => setAuthPage("signup")}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Create Employee Account
                  </button>
                </div>
              </form>
            )}

            {/* B. SIGNUP / REGISTRATION */}
            {authPage === "signup" && (
              <form onSubmit={handleSignup} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Full Employee Name</label>
                  <input
                    type="text"
                    placeholder="e.g. John Doe"
                    value={signupName}
                    onChange={(e) => setSignupName(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Corporate Email Address</label>
                  <input
                    type="email"
                    placeholder="e.g. john.doe@company.com"
                    value={signupEmail}
                    onChange={(e) => setSignupEmail(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Set Account Password</label>
                  <input
                    type="password"
                    placeholder="Minimum 6 characters"
                    value={signupPassword}
                    onChange={(e) => setSignupPassword(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2"
                >
                  REGISTER ACCOUNT
                </button>

                <div className="text-center pt-2">
                  <span className="text-xs text-slate-400">Already registered? </span>
                  <button
                    type="button"
                    onClick={() => setAuthPage("login")}
                    className="text-xs font-semibold text-primary hover:underline"
                  >
                    Sign In instead
                  </button>
                </div>
              </form>
            )}

            {/* C. FORGOT PASSWORD */}
            {authPage === "forgot" && (
              <form onSubmit={handleForgotPassword} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Enter Hashed Account Email</label>
                  <input
                    type="email"
                    placeholder="e.g. alex.pierce@company.com"
                    value={recoveryEmail}
                    onChange={(e) => setRecoveryEmail(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                >
                  DISPATCH RECOVERY COMMAND
                </button>

                <div className="text-center">
                  <button
                    type="button"
                    onClick={() => setAuthPage("login")}
                    className="text-xs font-semibold text-slate-500 hover:underline"
                  >
                    ✕ Return to Sign In
                  </button>
                </div>
              </form>
            )}

            {/* D. RESET PASSWORD */}
            {authPage === "reset" && (
              <form onSubmit={handleResetPassword} className="space-y-4">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Verify Account Email</label>
                  <input
                    type="email"
                    value={resetEmail}
                    onChange={(e) => setResetEmail(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">New System Password</label>
                  <input
                    type="password"
                    placeholder="e.g. password"
                    value={resetPassword}
                    onChange={(e) => setResetPassword(e.target.value)}
                    className="w-full p-2.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    required
                  />
                </div>

                <button
                  type="submit"
                  className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors"
                >
                  CONFIRM CREDENTIALS RESET
                </button>
              </form>
            )}
          </div>
        </div>
      </div>
    );
  }
  // ==========================================
  // IN-SESSION LOGISTIC SYSTEM ROUTER
  // ==========================================
  const renderTabContent = () => {
    switch (activeTab) {
      case "dashboard":
        return <Dashboard apiFetch={apiFetch} userRole={currentUser.role} setCurrentTab={setActiveTab} />;
      case "assets":
        return (
          <Assets
            apiFetch={apiFetch}
            userRole={currentUser.role}
            categories={categories}
            departments={departments}
          />
        );
      case "org":
        return (
          <OrgHierarchy
            apiFetch={apiFetch}
            userRole={currentUser.role}
            categories={categories}
            departments={departments}
            refreshOrgData={loadOrgData}
            initialSubTab={orgSubTab}
          />
        );
      case "allocations":
        return <Allocations apiFetch={apiFetch} userRole={currentUser.role} departments={departments} />;
      case "bookings":
        return <Bookings apiFetch={apiFetch} userRole={currentUser.role} assets={allAssets} />;
      case "maintenance":
        return <MaintenanceView apiFetch={apiFetch} userRole={currentUser.role} assets={allAssets} />;
      case "audits":
        return <Audits apiFetch={apiFetch} userRole={currentUser.role} />;
      case "logs":
        return <ActivityLogs apiFetch={apiFetch} userRole={currentUser.role} />;
      case "admin":
        return <AdminPanel apiFetch={apiFetch} userRole={currentUser.role} />;
      case "reports":
        return <ReportCenter apiFetch={apiFetch} userRole={currentUser.role} />;
      case "settings":
        return <SystemSettings apiFetch={apiFetch} userRole={currentUser.role} />;
      case "profile":
      case "account":
        return (
          <UserProfile
            apiFetch={apiFetch}
            currentUser={currentUser}
            setCurrentUser={setCurrentUser}
            departments={departments}
            viewingUserId={profileUserId}
          />
        );
      default:
        return <Dashboard apiFetch={apiFetch} userRole={currentUser.role} setCurrentTab={setActiveTab} />;
    }
  };

  const navItems = [
    { id: "dashboard", label: "Executive Dashboard", icon: Building2 },
    { id: "assets", label: "Asset Directory", icon: Package },
  ];

  if (currentUser.role !== UserRole.ADMIN) {
    navItems.push({ id: "org", label: "Org Hierarchy", icon: Users });
  }

  navItems.push(
    { id: "allocations", label: "Allocations & Shifting", icon: UserCheck },
    { id: "bookings", label: "Resource Calendar", icon: Calendar },
    { id: "maintenance", label: "Maintenance", icon: Wrench },
    { id: "audits", label: "Compliance Auditing", icon: ClipboardCheck }
  );

  if (currentUser.role === UserRole.ASSET_MANAGER) {
    navItems.push({ id: "reports", label: "Report Center", icon: BarChart3 });
    navItems.push({ id: "logs", label: "Security Audit Logs", icon: Terminal });
  }

  navItems.push(
    { id: "profile", label: "My Profile", icon: User },
    { id: "account", label: "Account Settings", icon: Settings }
  );

  return (
    <div className="min-h-screen bg-slate-50 flex flex-col">
      {/* 1. TOP SECURE COCKPIT BAR */}
      <header className="bg-slate-900 text-white border-b border-slate-800 h-16 px-4 md:px-6 flex items-center justify-between sticky top-0 z-40">
        <div className="flex items-center space-x-3">
          <button
            onClick={() => setMobileSidebarOpen(!mobileSidebarOpen)}
            className="md:hidden p-1.5 hover:bg-slate-800 rounded-lg transition-colors"
          >
            <Menu size={20} />
          </button>
          <div className="p-2 bg-primary/20 text-primary border border-primary/30 rounded-lg">
            <Package size={20} />
          </div>
          <span className="font-bold text-sm tracking-tight hidden sm:inline-block">AssetFlow ERP</span>
        </div>

        {/* Global Instant Search Bar */}
        <div className="relative max-w-md w-1/2 md:w-80 hidden md:block">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
          <input
            type="text"
            placeholder="Search assets tag, serial..."
            value={globalQuery}
            onChange={(e) => {
              setGlobalQuery(e.target.value);
              setShowSearchResults(true);
            }}
            onFocus={() => setShowSearchResults(true)}
            className="w-full bg-slate-800 border-0 pl-9 pr-4 py-1.5 text-xs rounded-lg text-white placeholder-slate-400 focus:ring-1 focus:ring-primary outline-hidden"
          />

          {/* Floating Search Output Box */}
          {showSearchResults && globalQuery.trim() && (
            <div className="absolute left-0 right-0 top-11 bg-white border border-slate-200 text-slate-900 rounded-xl shadow-2xl p-2.5 z-50 text-xs max-h-60 overflow-y-auto custom-scrollbar animate-scale-in">
              <div className="flex justify-between items-center text-[10px] font-mono text-slate-400 border-b pb-1.5 mb-1.5 uppercase">
                <span>Search Matches ({searchResults.length})</span>
                <button onClick={() => setShowSearchResults(false)} className="hover:text-slate-800">Close</button>
              </div>
              {searchResults.length === 0 ? (
                <p className="p-4 text-center text-slate-400 font-mono text-[10px]">No matches registered.</p>
              ) : (
                searchResults.map((a) => (
                  <div
                    key={a.id}
                    onClick={() => {
                      setActiveTab("assets");
                      setGlobalQuery("");
                      setShowSearchResults(false);
                    }}
                    className="p-2 hover:bg-slate-50 rounded-lg cursor-pointer flex justify-between items-center"
                  >
                    <div>
                      <span className="font-mono text-[9px] font-bold text-primary block">{a.tag}</span>
                      <strong className="text-slate-900">{a.name}</strong>
                    </div>
                    <span className="text-[10px] font-mono text-slate-500 bg-slate-100 px-1.5 py-0.5 rounded">
                      {a.status}
                    </span>
                  </div>
                ))
              )}
            </div>
          )}
        </div>

        {/* Right Cockpit Items */}
        <div className="flex items-center space-x-4">
          {/* Notifications Bubble */}
          <div className="relative">
            <button
              onClick={() => {
                setShowNotifMenu(!showNotifMenu);
                if (unreadCount > 0) handleMarkAllRead();
              }}
              className="p-2 text-slate-300 hover:text-white hover:bg-slate-800 rounded-lg transition-colors relative"
            >
              <Bell size={18} />
              {unreadCount > 0 && (
                <span className="absolute top-1 right-1 bg-red-600 text-white text-[9px] font-bold px-1.5 rounded-full ring-2 ring-slate-900">
                  {unreadCount}
                </span>
              )}
            </button>

            {/* Notification drop menu */}
            {showNotifMenu && (
              <div className="absolute right-0 top-10 w-80 bg-white border border-slate-200 rounded-xl shadow-2xl overflow-hidden z-50 animate-scale-in text-slate-900">
                <div className="p-3 bg-slate-50 border-b border-slate-100 flex justify-between items-center text-xs">
                  <span className="font-semibold text-slate-800">Reminders & Alerts</span>
                  <button onClick={handleMarkAllRead} className="text-[10px] text-primary hover:underline font-mono">
                    MARK ALL READ
                  </button>
                </div>
                <div className="max-h-72 overflow-y-auto custom-scrollbar divide-y divide-slate-100">
                  {notifications.length === 0 ? (
                    <p className="p-6 text-center text-slate-400 text-xs italic font-mono">No active notifications logged.</p>
                  ) : (
                    notifications.map((n) => (
                      <div key={n.id} className={`p-3 text-xs transition-colors hover:bg-slate-50/50 ${!n.isRead ? "bg-blue-50/30 font-medium" : ""}`}>
                        <div className="flex justify-between items-start">
                          <span className="font-bold text-slate-900 block">{n.title}</span>
                          <span className="text-[9px] text-slate-400 font-mono">
                            {new Date(n.createdAt).toLocaleDateString()}
                          </span>
                        </div>
                        <p className="text-slate-600 mt-0.5 leading-relaxed">{n.message}</p>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </div>

          {/* Employee User Pill card with Dropdown */}
          <div className="relative flex items-center space-x-2 border-l border-slate-800 pl-4 select-none">
            <button
              onClick={() => setAvatarDropdownOpen(!avatarDropdownOpen)}
              className="flex items-center space-x-2 focus:outline-none hover:opacity-85 transition-opacity"
            >
              {currentUser.avatar ? (
                <img
                  src={currentUser.avatar}
                  alt={currentUser.name}
                  className="w-8 h-8 rounded-full border border-slate-700 object-cover"
                />
              ) : (
                <div className="w-8 h-8 rounded-full bg-primary/20 text-primary border border-primary/30 flex items-center justify-center font-bold text-xs uppercase">
                  {currentUser.name.charAt(0)}
                </div>
              )}
              <div className="hidden lg:block text-left text-xs font-mono">
                <div className="font-semibold text-white truncate max-w-[120px]">{currentUser.name}</div>
                <div className="text-[10px] text-slate-400 truncate max-w-[120px]">{currentUser.role}</div>
              </div>
            </button>

            {avatarDropdownOpen && (
              <div className="absolute right-0 top-11 bg-slate-900 border border-slate-800 rounded-xl shadow-xl w-48 py-2 text-xs font-mono text-slate-300 z-50 animate-slide-in">
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "profile";
                    setAvatarDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-slate-800 hover:text-white transition-colors flex items-center"
                >
                  <User size={13} className="mr-2 text-indigo-400" />
                  My Profile
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "account";
                    setAvatarDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-slate-800 hover:text-white transition-colors flex items-center"
                >
                  <Settings size={13} className="mr-2 text-indigo-400" />
                  Account Settings
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setShowNotifMenu(!showNotifMenu);
                    setAvatarDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-slate-800 hover:text-white transition-colors flex items-center"
                >
                  <Bell size={13} className="mr-2 text-indigo-400" />
                  Notifications
                </button>
                <button
                  type="button"
                  onClick={() => {
                    window.location.hash = "account";
                    setAvatarDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-slate-800 hover:text-white transition-colors flex items-center"
                >
                  <KeyRound size={13} className="mr-2 text-indigo-400" />
                  Change Password
                </button>
                <div className="border-t border-slate-800 my-1"></div>
                <button
                  type="button"
                  onClick={() => {
                    handleLogout();
                    setAvatarDropdownOpen(false);
                  }}
                  className="w-full text-left px-4 py-2 hover:bg-red-950/20 hover:text-red-500 transition-colors flex items-center"
                >
                  <LogOut size={13} className="mr-2 text-red-500" />
                  Logout Session
                </button>
              </div>
            )}
          </div>
        </div>
      </header>

      {/* 2. BODY CONTAINER FOR CORE NAVIGATION WORKSPACE */}
      <div className="flex flex-1 relative h-[calc(100vh-64px)]">
        {/* DESKTOP SIDEBAR */}
        <aside className="w-64 bg-slate-900 text-slate-300 border-r border-slate-800 hidden md:flex flex-col justify-between p-4 sticky top-16 select-none">
          <div className="space-y-4">
            <div>
              <p className="text-[9px] font-mono text-slate-500 tracking-wider uppercase px-3 mb-2">OPERATIONS DIRECTORY</p>
              <div className="space-y-1">
                {navItems.map((item) => {
                  const Icon = item.icon;
                  const isMatch = activeTab === item.id;
                  return (
                    <button
                      key={item.id}
                      onClick={() => { window.location.hash = item.id; }}
                      className={`w-full flex items-center py-2 px-3 text-xs font-medium tracking-wide transition-all border-l-4 ${
                        isMatch
                          ? "bg-slate-800 text-white font-bold border-primary"
                          : "text-slate-400 hover:text-white hover:bg-slate-800/60 border-transparent"
                      }`}
                    >
                      <Icon size={14} className="mr-2.5 shrink-0" />
                      {item.label}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Collapsible Administration Section */}
            {currentUser?.role === UserRole.ADMIN && (
              <div className="pt-4 border-t border-slate-800 space-y-2">
                <button
                  onClick={() => setIsAdminSectionOpen(!isAdminSectionOpen)}
                  className="w-full flex items-center justify-between py-1.5 px-3 text-[10px] font-mono text-slate-500 tracking-wider uppercase hover:text-slate-300 transition-colors"
                >
                  <span>ADMINISTRATION</span>
                  <span className="text-[8px] font-mono">{isAdminSectionOpen ? "▼" : "▶"}</span>
                </button>
                
                {isAdminSectionOpen && (
                  <div className="space-y-1">
                    {[
                      { id: "admin/dashboard", label: "Admin Dashboard", icon: ShieldCheck, match: activeTab === "admin" },
                      { id: "admin/users", label: "Manage Users", icon: Users, match: activeTab === "org" && orgSubTab === "employees" },
                      { id: "admin/departments", label: "Manage Departments", icon: Building2, match: activeTab === "org" && orgSubTab === "departments" },
                      { id: "admin/categories", label: "Manage Categories", icon: Bookmark, match: activeTab === "org" && orgSubTab === "categories" },
                      { id: "admin/roles", label: "Manage Roles", icon: KeyRound, match: activeTab === "org" && orgSubTab === "employees" },
                      { id: "admin/reports", label: "Report Center", icon: BarChart3, match: activeTab === "reports" },
                      { id: "admin/settings", label: "System Settings", icon: Settings, match: activeTab === "settings" },
                      { id: "admin/activity", label: "Security Logs", icon: Terminal, match: activeTab === "logs" },
                    ].map((subItem) => {
                      const SubIcon = subItem.icon;
                      return (
                        <button
                          key={subItem.id}
                          onClick={() => { window.location.hash = subItem.id; }}
                          className={`w-full flex items-center py-2 px-3 text-xs font-medium tracking-wide transition-all border-l-4 ${
                            subItem.match
                              ? "bg-slate-800 text-white font-bold border-primary"
                              : "text-slate-400 hover:text-white hover:bg-slate-800/60 border-transparent"
                          }`}
                        >
                          <SubIcon size={14} className="mr-2.5 shrink-0" />
                          {subItem.label}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}
          </div>

          {/* Low Foot Branded Label */}
          <div className="border-t border-slate-800 pt-3 text-[10px] text-slate-500 font-mono space-y-1">
            <div>SECURE WORKSPACE v1.1</div>
            <div>STABLE LOCAL EMBEDDED</div>
          </div>
        </aside>

        {/* MOBILE SLIDE OUT SIDEBAR Overlay */}
        {mobileSidebarOpen && (
          <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs z-50 flex md:hidden">
            <div className="w-64 bg-slate-900 text-white h-full p-4 flex flex-col justify-between animate-slide-in overflow-y-auto">
              <div className="space-y-4">
                <div className="flex justify-between items-center border-b border-slate-800 pb-3">
                  <span className="font-bold tracking-tight text-xs uppercase font-mono">System Navigation</span>
                  <button onClick={() => setMobileSidebarOpen(false)} className="text-slate-400">
                    <X size={20} />
                  </button>
                </div>
                <div className="space-y-4">
                  <div className="space-y-1">
                    {navItems.map((item) => {
                      const Icon = item.icon;
                      const isMatch = activeTab === item.id;
                      return (
                        <button
                          key={item.id}
                          onClick={() => {
                            window.location.hash = item.id;
                            setMobileSidebarOpen(false);
                          }}
                          className={`w-full flex items-center px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                            isMatch ? "bg-primary text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"
                          }`}
                        >
                          <Icon size={15} className="mr-3" />
                          {item.label}
                        </button>
                      );
                    })}
                  </div>

                  {/* Collapsible Administration Section for Mobile */}
                  {currentUser?.role === UserRole.ADMIN && (
                    <div className="pt-4 border-t border-slate-800 space-y-2">
                      <button
                        onClick={() => setIsAdminSectionOpen(!isAdminSectionOpen)}
                        className="w-full flex items-center justify-between py-1.5 px-3 text-[10px] font-mono text-slate-500 tracking-wider uppercase hover:text-slate-300 transition-colors"
                      >
                        <span>ADMINISTRATION</span>
                        <span className="text-[8px] font-mono">{isAdminSectionOpen ? "▼" : "▶"}</span>
                      </button>
                      
                      {isAdminSectionOpen && (
                        <div className="space-y-1 pl-1">
                          {[
                            { id: "admin/dashboard", label: "Admin Dashboard", icon: ShieldCheck, match: activeTab === "admin" },
                            { id: "admin/users", label: "Manage Users", icon: Users, match: activeTab === "org" && orgSubTab === "employees" },
                            { id: "admin/departments", label: "Manage Departments", icon: Building2, match: activeTab === "org" && orgSubTab === "departments" },
                            { id: "admin/categories", label: "Manage Categories", icon: Bookmark, match: activeTab === "org" && orgSubTab === "categories" },
                            { id: "admin/roles", label: "Manage Roles", icon: KeyRound, match: activeTab === "org" && orgSubTab === "employees" },
                            { id: "admin/reports", label: "Report Center", icon: BarChart3, match: activeTab === "reports" },
                            { id: "admin/settings", label: "System Settings", icon: Settings, match: activeTab === "settings" },
                            { id: "admin/activity", label: "Security Logs", icon: Terminal, match: activeTab === "logs" },
                          ].map((subItem) => {
                            const SubIcon = subItem.icon;
                            return (
                              <button
                                key={subItem.id}
                                onClick={() => {
                                  window.location.hash = subItem.id;
                                  setMobileSidebarOpen(false);
                                }}
                                className={`w-full flex items-center px-3 py-2.5 rounded-lg text-xs font-semibold transition-all ${
                                  subItem.match ? "bg-primary text-white" : "text-slate-400 hover:text-white hover:bg-slate-800"
                                }`}
                              >
                                <SubIcon size={15} className="mr-3" />
                                {subItem.label}
                              </button>
                            );
                          })}
                        </div>
                      )}
                    </div>
                  )}
                </div>
              </div>

              <div className="border-t border-slate-800 pt-3 text-[10px] text-slate-500 font-mono mt-4">
                <div>SYSTEM ONLINE</div>
                <div>UTC TIMELINE ENABLED</div>
              </div>
            </div>
          </div>
        )}

        {/* 3. CENTRAL MAIN ROUTED CONTENT PANEL */}
        <main className="flex-1 overflow-y-auto p-4 md:p-6 custom-scrollbar">
          {renderTabContent()}
        </main>
      </div>
    </div>
  );
}
