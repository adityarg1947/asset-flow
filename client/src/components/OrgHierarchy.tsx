import React, { useEffect, useState, useRef } from "react";
import {
  Users,
  Building2,
  Bookmark,
  Plus,
  Shield,
  Trash2,
  Edit,
  DollarSign,
  MapPin,
  CheckCircle,
  AlertCircle,
  Eye,
  UserX,
  UserCheck,
  Key,
  Download,
  Upload,
  Search,
  Filter,
  Check
} from "lucide-react";
import { Category, Department, User, UserRole } from "../types";

interface OrgHierarchyProps {
  apiFetch: (url: string, options?: any) => Promise<any>;
  userRole: UserRole;
  categories: Category[];
  departments: Department[];
  refreshOrgData: () => Promise<void>;
  initialSubTab?: "departments" | "categories" | "employees";
}

export default function OrgHierarchy({
  apiFetch,
  userRole,
  categories,
  departments,
  refreshOrgData,
  initialSubTab,
}: OrgHierarchyProps) {
  const [users, setUsers] = useState<User[]>([]);
  const [loadingUsers, setLoadingUsers] = useState(true);
  const [error, setError] = useState("");

  // Sub tab selection
  const [activeSubTab, setActiveSubTab] = useState<"departments" | "categories" | "employees">(initialSubTab || "departments");

  React.useEffect(() => {
    if (initialSubTab) {
      setActiveSubTab(initialSubTab);
    }
  }, [initialSubTab]);

  // Department modal/form states
  const [showDeptModal, setShowDeptModal] = useState(false);
  const [editingDept, setEditingDept] = useState<Department | null>(null);
  const [deptName, setDeptName] = useState("");
  const [deptCode, setDeptCode] = useState("");
  const [deptManager, setDeptManager] = useState("");
  const [deptParent, setDeptParent] = useState("");
  const [deptBudget, setDeptBudget] = useState("");
  const [deptLocation, setDeptLocation] = useState("");
  const [deptError, setDeptError] = useState("");

  // Category modal/form states
  const [showCatModal, setShowCatModal] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState("");
  const [catCode, setCatCode] = useState("");
  const [catType, setCatType] = useState("Hardware");
  const [catIcon, setCatIcon] = useState("Package");
  const [catColor, setCatColor] = useState("#2563eb");
  const [catWarranty, setCatWarranty] = useState("36");
  const [catDepType, setCatDepType] = useState("Straight Line");
  const [catDepRate, setCatDepRate] = useState("10");
  const [catError, setCatError] = useState("");

  // User list search/filters
  const [userSearch, setUserSearch] = useState("");
  const [userRoleFilter, setUserRoleFilter] = useState("ALL");
  const [userStatusFilter, setUserStatusFilter] = useState("ALL");
  const [selectedUserIds, setSelectedUserIds] = useState<string[]>([]);
  const csvInputRef = useRef<HTMLInputElement>(null);

  // User Modals & Profile
  const [selectedProfileUser, setSelectedProfileUser] = useState<User | null>(null);
  const [showEditUserModal, setShowEditUserModal] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);
  const [editUserName, setEditUserName] = useState("");
  const [editUserEmail, setEditUserEmail] = useState("");
  const [editUserEmpId, setEditUserEmpId] = useState("");
  const [editUserDept, setEditUserDept] = useState("");

  const loadUsers = async () => {
    try {
      setLoadingUsers(true);
      const data = await apiFetch("/api/auth/users");
      setUsers(data);
    } catch (err: any) {
      setError(err.message || "Failed to load corporate employees directory.");
    } finally {
      setLoadingUsers(false);
    }
  };

  useEffect(() => {
    loadUsers();
  }, []);

  // DEPARTMENTS METHODS
  const handleOpenDeptModal = (dept: Department | null = null) => {
    if (dept) {
      setEditingDept(dept);
      setDeptName(dept.name);
      setDeptCode(dept.code);
      setDeptManager(dept.managerId || "");
      setDeptParent(dept.parentDepartmentId || "");
      setDeptBudget(String(dept.budget || 0));
      setDeptLocation(dept.location);
    } else {
      setEditingDept(null);
      setDeptName("");
      setDeptCode("");
      setDeptManager("");
      setDeptParent("");
      setDeptBudget("");
      setDeptLocation("");
    }
    setDeptError("");
    setShowDeptModal(true);
  };

  const handleSaveDept = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deptName || !deptCode) {
      setDeptError("Department name and short code are required.");
      return;
    }

    try {
      setDeptError("");
      const body = {
        name: deptName,
        code: deptCode,
        managerId: deptManager || null,
        parentDepartmentId: deptParent || null,
        budget: Number(deptBudget) || 0,
        location: deptLocation,
        status: "Active"
      };

      if (editingDept) {
        await apiFetch(`/api/departments/${editingDept.id}`, {
          method: "PUT",
          body
        });
      } else {
        await apiFetch("/api/departments", {
          method: "POST",
          body
        });
      }

      await refreshOrgData();
      setShowDeptModal(false);
    } catch (err: any) {
      setDeptError(err.message || "Failed to save department configurations.");
    }
  };

  const handleDeleteDept = async (id: string) => {
    if (!window.confirm("Are you sure you want to retire this department? This requires all assets to be moved out first.")) {
      return;
    }

    try {
      await apiFetch(`/api/departments/${id}`, { method: "DELETE" });
      await refreshOrgData();
    } catch (err: any) {
      alert(err.message || "Deletion refused.");
    }
  };

  // CATEGORIES METHODS
  const handleOpenCatModal = (cat: Category | null = null) => {
    if (cat) {
      setEditingCat(cat);
      setCatName(cat.name);
      setCatCode(cat.code);
      setCatType(cat.type);
      setCatIcon(cat.icon || "Package");
      setCatColor(cat.colorLabel || "#2563eb");
      setCatWarranty(String(cat.warrantyRules || 36));
      setCatDepType(cat.depreciationType || "Straight Line");
      setCatDepRate(String(cat.depreciationRate || 10));
    } else {
      setEditingCat(null);
      setCatName("");
      setCatCode("");
      setCatType("Hardware");
      setCatIcon("Package");
      setCatColor("#2563eb");
      setCatWarranty("36");
      setCatDepType("Straight Line");
      setCatDepRate("10");
    }
    setCatError("");
    setShowCatModal(true);
  };

  const handleSaveCat = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!catName || !catCode) {
      setCatError("Category name and code are required.");
      return;
    }

    try {
      setCatError("");
      const body = {
        name: catName,
        code: catCode,
        type: catType,
        icon: catIcon,
        colorLabel: catColor,
        warrantyRules: Number(catWarranty) || 0,
        depreciationType: catDepType,
        depreciationRate: Number(catDepRate) || 0
      };

      if (editingCat) {
        await apiFetch(`/api/categories/${editingCat.id}`, {
          method: "PUT",
          body
        });
      } else {
        await apiFetch("/api/categories", {
          method: "POST",
          body
        });
      }

      await refreshOrgData();
      setShowCatModal(false);
    } catch (err: any) {
      setCatError(err.message || "Failed to save asset category.");
    }
  };

  const handleDeleteCat = async (id: string) => {
    if (!window.confirm("Are you sure you want to remove this catalog category?")) {
      return;
    }

    try {
      await apiFetch(`/api/categories/${id}`, { method: "DELETE" });
      await refreshOrgData();
    } catch (err: any) {
      alert(err.message || "Failed to delete category.");
    }
  };

  // EMPLOYEES & USER MANAGEMENT
  const handleUpdateRole = async (userId: string, newRole: UserRole) => {
    try {
      await apiFetch(`/api/auth/users/${userId}/role`, {
        method: "PATCH",
        body: { role: newRole },
      });
      await loadUsers();
      alert("Employee clearance role updated successfully.");
    } catch (err: any) {
      alert(err.message || "Role update declined.");
    }
  };

  const handleUpdateStatus = async (userId: string, newStatus: "Active" | "Deactivated") => {
    try {
      await apiFetch(`/api/auth/users/${userId}/status`, {
        method: "PATCH",
        body: { status: newStatus },
      });
      await loadUsers();
      alert(`User status set to ${newStatus}.`);
    } catch (err: any) {
      alert(err.message || "Status change failed.");
    }
  };

  const handleResetPassword = async (userEmail: string) => {
    if (!window.confirm(`Are you sure you want to reset password for ${userEmail}?`)) return;
    try {
      await apiFetch("/api/auth/reset-password", {
        method: "POST",
        body: { email: userEmail, newPassword: "password" }
      });
      alert("Password successfully reset to default standard: 'password'");
    } catch (err: any) {
      alert(err.message || "Reset failed.");
    }
  };

  const handleOpenEditUserModal = (user: User) => {
    setEditingUser(user);
    setEditUserName(user.name);
    setEditUserEmail(user.email);
    setEditUserEmpId(user.employeeId || "");
    setEditUserDept(user.departmentId || "");
    setShowEditUserModal(true);
  };

  const handleSaveUser = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingUser) return;
    try {
      await apiFetch(`/api/auth/users/${editingUser.id}`, {
        method: "PUT",
        body: {
          name: editUserName,
          email: editUserEmail,
          employeeId: editUserEmpId,
          departmentId: editUserDept || null
        }
      });
      await loadUsers();
      setShowEditUserModal(false);
    } catch (err: any) {
      alert(err.message || "Failed to edit user profile.");
    }
  };

  // CSV Export
  const handleExportCSV = () => {
    const headers = ["Employee ID", "Name", "Email", "Role", "Status", "Joined Date"];
    const rows = filteredUsers.map(u => [
      u.employeeId || "",
      u.name,
      u.email,
      u.role,
      u.status || "Active",
      new Date(u.createdAt).toLocaleDateString()
    ]);
    const csvContent = "data:text/csv;charset=utf-8," 
      + [headers.join(","), ...rows.map(e => e.map(val => `"${val}"`).join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", "corporate_employees_manifest.csv");
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // CSV Import
  const handleImportCSV = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = async (evt) => {
      const text = evt.target?.result as string;
      const lines = text.split("\n").map(l => l.trim()).filter(Boolean);
      const importedUsers = [];
      
      for (let i = 1; i < lines.length; i++) {
        const parts = lines[i].split(",").map(p => p.trim().replace(/^"|"$/g, ""));
        if (parts.length < 2) continue;
        importedUsers.push({
          name: parts[0],
          email: parts[1],
          role: parts[2] || "Employee",
          employeeId: parts[3] || "",
          departmentCode: parts[4] || ""
        });
      }
      try {
        const res = await apiFetch("/api/auth/users/import", {
          method: "POST",
          body: { users: importedUsers }
        });
        alert(res.message || "CSV users imported successfully!");
        await loadUsers();
      } catch (err: any) {
        alert(err.message || "Failed to import CSV.");
      }
    };
    reader.readAsText(file);
    if (csvInputRef.current) csvInputRef.current.value = "";
  };

  // Bulk status actions
  const handleBulkStatusChange = async (newStatus: "Active" | "Deactivated") => {
    if (selectedUserIds.length === 0) return;
    if (!window.confirm(`Set status of selected ${selectedUserIds.length} users to ${newStatus}?`)) return;
    try {
      await apiFetch("/api/auth/users/bulk-status", {
        method: "POST",
        body: { userIds: selectedUserIds, status: newStatus }
      });
      alert(`Bulk updated ${selectedUserIds.length} users to ${newStatus}.`);
      setSelectedUserIds([]);
      await loadUsers();
    } catch (err: any) {
      alert(err.message || "Bulk operation failed.");
    }
  };

  const handleSelectUser = (id: string, checked: boolean) => {
    if (checked) {
      setSelectedUserIds([...selectedUserIds, id]);
    } else {
      setSelectedUserIds(selectedUserIds.filter(x => x !== id));
    }
  };

  const handleSelectAllUsers = (checked: boolean) => {
    if (checked) {
      setSelectedUserIds(filteredUsers.map(u => u.id));
    } else {
      setSelectedUserIds([]);
    }
  };

  // Filters for employee directory
  const filteredUsers = users.filter((u) => {
    const matchesSearch =
      u.name.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email.toLowerCase().includes(userSearch.toLowerCase()) ||
      (u.employeeId && u.employeeId.toLowerCase().includes(userSearch.toLowerCase()));

    const matchesRole = userRoleFilter === "ALL" || u.role === userRoleFilter;
    const matchesStatus =
      userStatusFilter === "ALL" ||
      (u.status || "Active") === userStatusFilter;

    return matchesSearch && matchesRole && matchesStatus;
  });

  return (
    <div className="space-y-6">
      {/* Tab Navigation */}
      <div className="flex border-b border-slate-200 print:hidden">
        <button
          onClick={() => setActiveSubTab("departments")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "departments"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Building2 size={15} className="mr-2" />
          Departments ({departments.length})
        </button>
        <button
          onClick={() => setActiveSubTab("categories")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "categories"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Bookmark size={15} className="mr-2" />
          Asset Categories ({categories.length})
        </button>
        <button
          onClick={() => setActiveSubTab("employees")}
          className={`px-4 py-2.5 font-semibold text-xs flex items-center border-b-2 transition-all font-mono uppercase tracking-wider ${
            activeSubTab === "employees"
              ? "border-primary text-primary"
              : "border-transparent text-slate-500 hover:text-slate-900"
          }`}
        >
          <Users size={15} className="mr-2" />
          Corporate Directory ({users.length})
        </button>
      </div>

      {/* 1. DEPARTMENTS SECTION */}
      {activeSubTab === "departments" && (
        <div className="space-y-4 animate-scale-in">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Organizational Departments</h4>
              <p className="text-xs text-slate-500">Track and manage resource budgets, locations, and asset divisions</p>
            </div>
            {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
              <button
                onClick={() => handleOpenDeptModal(null)}
                className="px-3 py-1.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
              >
                <Plus size={14} className="mr-1.5" />
                Add Department
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {departments.map((dept) => (
              <div key={dept.id} className="p-5 bg-white border border-slate-200 rounded-xl shadow-2xs space-y-4 hover:border-primary/40 transition-colors relative group">
                <div className="flex justify-between items-start">
                  <div>
                    <span className="font-mono text-[9px] font-bold text-primary block">{dept.code}</span>
                    <h5 className="font-bold text-slate-900 mt-0.5">{dept.name}</h5>
                  </div>
                  {dept.status === "Active" ? (
                    <span className="px-2 py-0.5 bg-emerald-50 text-emerald-700 border border-emerald-100 rounded-full font-mono text-[8px]">ACTIVE</span>
                  ) : (
                    <span className="px-2 py-0.5 bg-slate-100 text-slate-500 border border-slate-200 rounded-full font-mono text-[8px]">INACTIVE</span>
                  )}
                </div>

                <div className="space-y-1.5 text-xs text-slate-600">
                  <div className="flex items-center"><MapPin size={13} className="mr-1.5 text-slate-400" /> {dept.location}</div>
                  <div className="flex items-center"><DollarSign size={13} className="mr-1.5 text-slate-400" /> Budget: ${dept.budget?.toLocaleString()}</div>
                  <div className="flex items-center"><Users size={13} className="mr-1.5 text-slate-400" /> Manager: {dept.managerName || "Unassigned"}</div>
                  {dept.parentDepartmentName && (
                    <div className="text-[10px] text-slate-400 font-mono">Parent: {dept.parentDepartmentName}</div>
                  )}
                </div>

                <div className="border-t border-slate-100 pt-3 flex justify-between items-center text-xs">
                  <span className="font-mono text-[10px] font-bold bg-slate-50 px-2 py-0.5 rounded text-slate-600 border">
                    {dept.assetCount || 0} Assets
                  </span>
                  {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
                    <div className="flex space-x-1">
                      <button
                        onClick={() => handleOpenDeptModal(dept)}
                        className="p-1.5 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-md transition-colors"
                        title="Edit Department"
                      >
                        <Edit size={13} />
                      </button>
                      {userRole === UserRole.ADMIN && (
                        <button
                          onClick={() => handleDeleteDept(dept.id)}
                          className="p-1.5 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Retire Department"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 2. CATEGORIES SECTION */}
      {activeSubTab === "categories" && (
        <div className="space-y-4 animate-scale-in">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Asset Catalog Categories</h4>
              <p className="text-xs text-slate-500">Configure corporate hardware classes, software licenses, custom field parameters, and depreciation rules</p>
            </div>
            {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
              <button
                onClick={() => handleOpenCatModal(null)}
                className="px-3 py-1.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg flex items-center shadow-xs"
              >
                <Plus size={14} className="mr-1.5" />
                Add Category
              </button>
            )}
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
            {categories.map((cat) => (
              <div key={cat.id} className="p-4 bg-white border border-slate-200 rounded-xl shadow-2xs hover:border-primary/45 transition-all flex flex-col justify-between">
                <div>
                  <div className="flex justify-between items-start">
                    <span className="font-mono text-[9px] font-bold text-primary block">{cat.code}</span>
                    <span className="px-2 py-0.5 bg-slate-100 border text-slate-600 font-mono text-[8px] rounded uppercase">{cat.type}</span>
                  </div>
                  <h5 className="font-bold text-slate-900 mt-1 flex items-center">
                    <span className="w-2.5 h-2.5 rounded-full mr-2" style={{ backgroundColor: cat.colorLabel || "#2563eb" }} />
                    {cat.name}
                  </h5>
                  <div className="mt-3 text-[10px] space-y-1 text-slate-500 font-mono">
                    <div>Icon Name: {cat.icon || "Package"}</div>
                    <div>Warranty Limit: {cat.warrantyRules || 36} months</div>
                    <div>Deprec. Rule: {cat.depreciationType || "Straight Line"} ({cat.depreciationRate || 10}%)</div>
                  </div>
                </div>

                <div className="border-t border-slate-100 pt-3.5 mt-4 flex justify-end space-x-1">
                  {(userRole === UserRole.ADMIN || userRole === UserRole.ASSET_MANAGER) && (
                    <>
                      <button
                        onClick={() => handleOpenCatModal(cat)}
                        className="p-1 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-md transition-colors"
                        title="Edit Category Details"
                      >
                        <Edit size={13} />
                      </button>
                      {userRole === UserRole.ADMIN && (
                        <button
                          onClick={() => handleDeleteCat(cat.id)}
                          className="p-1 text-slate-400 hover:text-red-600 hover:bg-red-50 rounded-md transition-colors"
                          title="Delete Category"
                        >
                          <Trash2 size={13} />
                        </button>
                      )}
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* 3. CORPORATE DIRECTORY SECTION */}
      {activeSubTab === "employees" && (
        <div className="space-y-4 animate-scale-in">
          <div className="flex justify-between items-center">
            <div>
              <h4 className="text-sm font-bold text-slate-900">Corporate Employee Records</h4>
              <p className="text-xs text-slate-500">Edit clearance roles, manage active/deactivated statuses, and trigger bulk employee imports</p>
            </div>
            <div className="flex gap-2">
              <input
                type="file"
                ref={csvInputRef}
                onChange={handleImportCSV}
                className="hidden"
                accept=".csv"
              />
              <button
                onClick={() => csvInputRef.current?.click()}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
                title="Bulk CSV Import Users"
              >
                <Upload size={13} className="mr-1.5" /> Import CSV
              </button>
              <button
                onClick={handleExportCSV}
                className="px-3 py-1.5 border border-slate-200 rounded-lg bg-white hover:bg-slate-50 text-slate-600 hover:text-slate-800 text-xs font-mono font-semibold flex items-center shadow-2xs"
                title="Export CSV Manifest"
              >
                <Download size={13} className="mr-1.5" /> Export CSV
              </button>
            </div>
          </div>

          {/* Directory Toolbar filters */}
          <div className="p-4 bg-white rounded-xl border border-slate-200 shadow-2xs space-y-3 md:space-y-0 md:flex md:items-center md:gap-3">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-slate-400" size={14} />
              <input
                type="text"
                placeholder="Search employees by name, corporate email, ID..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                className="w-full pl-9 pr-4 py-1.5 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
              />
            </div>

            <div className="flex flex-wrap gap-2.5">
              <div className="flex items-center space-x-1 border border-slate-200 rounded-lg px-2.5 bg-slate-50">
                <Filter size={12} className="text-slate-400" />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="py-1.5 text-xs bg-transparent border-0 outline-hidden font-medium text-slate-600 focus:ring-0"
                >
                  <option value="ALL">All Roles</option>
                  {Object.values(UserRole).map((role) => (
                    <option key={role} value={role}>{role}</option>
                  ))}
                </select>
              </div>

              <div className="flex items-center space-x-1 border border-slate-200 rounded-lg px-2.5 bg-slate-50">
                <select
                  value={userStatusFilter}
                  onChange={(e) => setUserStatusFilter(e.target.value)}
                  className="py-1.5 text-xs bg-transparent border-0 outline-hidden font-medium text-slate-600 focus:ring-0"
                >
                  <option value="ALL">All Statuses</option>
                  <option value="Active">Active Only</option>
                  <option value="Deactivated">Deactivated Only</option>
                </select>
              </div>
            </div>
          </div>

          {/* Bulk actions banner if any checkbox is checked */}
          {selectedUserIds.length > 0 && (
            <div className="p-3 bg-slate-900 text-white rounded-xl flex justify-between items-center text-xs animate-scale-in">
              <span className="font-mono">Selected {selectedUserIds.length} employees for actions</span>
              <div className="flex gap-2">
                <button
                  onClick={() => handleBulkStatusChange("Active")}
                  className="px-2.5 py-1 bg-emerald-700 hover:bg-emerald-600 text-white text-[10px] font-mono font-semibold rounded-md border border-emerald-500"
                >
                  ACTIVATE BULK
                </button>
                <button
                  onClick={() => handleBulkStatusChange("Deactivated")}
                  className="px-2.5 py-1 bg-red-700 hover:bg-red-600 text-white text-[10px] font-mono font-semibold rounded-md border border-red-500"
                >
                  DEACTIVATE BULK
                </button>
                <button
                  onClick={() => setSelectedUserIds([])}
                  className="px-2.5 py-1 bg-slate-800 hover:bg-slate-700 text-slate-300 text-[10px] font-semibold rounded-md"
                >
                  Clear Selection
                </button>
              </div>
            </div>
          )}

          {loadingUsers ? (
            <div className="text-center py-6 font-mono text-xs text-slate-400">LOADING EMPLOYEES INDEX...</div>
          ) : filteredUsers.length === 0 ? (
            <div className="p-8 text-center bg-slate-50 border border-dashed border-slate-200 rounded-xl text-slate-400 text-xs font-mono">
              No employee matches catalog filter search limits.
            </div>
          ) : (
            <div className="bg-white rounded-xl border border-slate-200 overflow-hidden shadow-2xs">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50 border-b border-slate-200 text-[10px] font-mono text-slate-500 uppercase tracking-wider">
                    <th className="py-2.5 px-4 w-10">
                      <input
                        type="checkbox"
                        checked={selectedUserIds.length === filteredUsers.length && filteredUsers.length > 0}
                        onChange={(e) => handleSelectAllUsers(e.target.checked)}
                        className="rounded border-slate-300 focus:ring-0 cursor-pointer"
                      />
                    </th>
                    <th className="py-2.5 px-4">Employee ID</th>
                    <th className="py-2.5 px-4">Employee Name</th>
                    <th className="py-2.5 px-4">Corporate Email</th>
                    <th className="py-2.5 px-4">Clearance Role</th>
                    <th className="py-2.5 px-4">Status</th>
                    <th className="py-2.5 px-4 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-xs">
                  {filteredUsers.map((employee) => (
                    <tr key={employee.id} className={`hover:bg-slate-55/50 transition-colors ${employee.status === "Deactivated" ? "opacity-60 bg-slate-50/40" : ""}`}>
                      <td className="py-3 px-4">
                        <input
                          type="checkbox"
                          checked={selectedUserIds.includes(employee.id)}
                          onChange={(e) => handleSelectUser(employee.id, e.target.checked)}
                          className="rounded border-slate-300 focus:ring-0 cursor-pointer"
                        />
                      </td>
                      <td className="py-3 px-4 font-mono text-slate-500 font-semibold">{employee.employeeId || "EMP-N/A"}</td>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{employee.name}</div>
                      </td>
                      <td className="py-3 px-4 text-slate-600 font-mono text-[11px]">{employee.email}</td>
                      <td className="py-3 px-4">
                        <span className={`px-2.5 py-0.5 rounded-full text-[10px] border flex items-center w-fit font-mono ${
                          employee.role === UserRole.ADMIN
                            ? "bg-purple-50 text-purple-700 border-purple-200"
                            : employee.role === UserRole.ASSET_MANAGER
                            ? "bg-blue-50 text-blue-700 border-blue-200"
                            : employee.role === UserRole.DEPARTMENT_HEAD
                            ? "bg-amber-50 text-amber-700 border-amber-200"
                            : "bg-slate-50 text-slate-600 border-slate-200"
                        }`}>
                          <Shield size={10} className="mr-1" />
                          {employee.role}
                        </span>
                      </td>
                      <td className="py-3 px-4">
                        <span className={`px-2 py-0.5 rounded-full text-[9px] font-mono border ${
                          (employee.status || "Active") === "Active"
                            ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                            : "bg-red-50 text-red-700 border-red-200"
                        }`}>
                          {(employee.status || "Active").toUpperCase()}
                        </span>
                      </td>
                      <td className="py-3 px-4 text-right">
                        <div className="flex justify-end gap-1.5">
                          <button
                            onClick={() => { window.location.hash = `profile?userId=${employee.id}`; }}
                            className="p-1 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-md"
                            title="Profile View Card"
                          >
                            <Eye size={13} />
                          </button>
                          
                          {userRole === UserRole.ADMIN && (
                            <>
                              <button
                                onClick={() => handleOpenEditUserModal(employee)}
                                className="p-1 text-slate-500 hover:text-primary hover:bg-slate-100 rounded-md"
                                title="Edit Profile Details"
                              >
                                <Edit size={13} />
                              </button>
                              <button
                                onClick={() => handleResetPassword(employee.email)}
                                className="p-1 text-slate-500 hover:text-amber-600 hover:bg-slate-100 rounded-md"
                                title="Reset Password credentials"
                              >
                                <Key size={13} />
                              </button>
                              {employee.status === "Deactivated" ? (
                                <button
                                  onClick={() => handleUpdateStatus(employee.id, "Active")}
                                  className="p-1 text-emerald-600 hover:bg-emerald-50 rounded-md"
                                  title="Reactivate Account"
                                >
                                  <UserCheck size={13} />
                                </button>
                              ) : (
                                <button
                                  onClick={() => handleUpdateStatus(employee.id, "Deactivated")}
                                  className="p-1 text-red-600 hover:bg-red-50 rounded-md"
                                  title="Deactivate Account"
                                >
                                  <UserX size={13} />
                                </button>
                              )}
                              <select
                                value={employee.role}
                                onChange={(e) => handleUpdateRole(employee.id, e.target.value as UserRole)}
                                className="text-[10px] p-1 border rounded focus:ring-0 outline-hidden font-semibold text-slate-600"
                              >
                                {Object.values(UserRole).map((role) => (
                                  <option key={role} value={role}>{role}</option>
                                ))}
                              </select>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* DEPARTMENT CREATION / EDIT MODAL */}
      {showDeptModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 animate-scale-in">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">{editingDept ? "Configure Department" : "Add Corporate Department"}</h4>
              <button onClick={() => setShowDeptModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveDept} className="mt-4 space-y-4">
              {deptError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {deptError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Department Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Finance & Auditing"
                  value={deptName}
                  onChange={(e) => setDeptName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Unique Short Code (uppercase) *</label>
                <input
                  type="text"
                  placeholder="e.g. FIN"
                  value={deptCode}
                  onChange={(e) => setDeptCode(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  maxLength={5}
                  disabled={!!editingDept}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Assigned Head</label>
                  <select
                    value={deptManager}
                    onChange={(e) => setDeptManager(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  >
                    <option value="">Select Head</option>
                    {users.map((u) => (
                      <option key={u.id} value={u.id}>{u.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Parent Department</label>
                  <select
                    value={deptParent}
                    onChange={(e) => setDeptParent(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  >
                    <option value="">None (Top Level)</option>
                    {departments.filter(d => !editingDept || d.id !== editingDept.id).map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Budget Allocation ($)</label>
                  <input
                    type="number"
                    placeholder="e.g. 50000"
                    value={deptBudget}
                    onChange={(e) => setDeptBudget(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Location Site</label>
                  <input
                    type="text"
                    placeholder="e.g. Floor 2 Wing B"
                    value={deptLocation}
                    onChange={(e) => setDeptLocation(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2 uppercase font-mono"
              >
                {editingDept ? "SAVE CHANGES" : "ESTABLISH DEPARTMENT"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* CATEGORY CREATION / EDIT MODAL */}
      {showCatModal && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 animate-scale-in">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">{editingCat ? "Configure Category" : "Add Asset Category"}</h4>
              <button onClick={() => setShowCatModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveCat} className="mt-4 space-y-4">
              {catError && (
                <div className="p-2.5 bg-red-50 text-red-600 border border-red-100 rounded-lg text-[10px] font-mono flex items-center">
                  <AlertCircle size={14} className="mr-1.5 shrink-0" />
                  {catError}
                </div>
              )}

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Category Name *</label>
                <input
                  type="text"
                  placeholder="e.g. Server Hardware"
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Unique Code *</label>
                  <input
                    type="text"
                    placeholder="e.g. SERV"
                    value={catCode}
                    onChange={(e) => setCatCode(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                    maxLength={5}
                    disabled={!!editingCat}
                    required
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Category Type *</label>
                  <select
                    value={catType}
                    onChange={(e) => setCatType(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                    required
                  >
                    <option value="Hardware">Hardware</option>
                    <option value="Software">Software</option>
                    <option value="Office">Office Furniture</option>
                    <option value="License">License Key</option>
                    <option value="Other">Other Assets</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Color Code Label</label>
                  <div className="flex items-center space-x-2">
                    <input
                      type="color"
                      value={catColor}
                      onChange={(e) => setCatColor(e.target.value)}
                      className="w-8 h-8 rounded cursor-pointer border"
                    />
                    <span className="font-mono text-xs text-slate-500">{catColor}</span>
                  </div>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">System Icon Name</label>
                  <select
                    value={catIcon}
                    onChange={(e) => setCatIcon(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                  >
                    <option value="Package">Package Box</option>
                    <option value="Laptop">Laptop</option>
                    <option value="Server">Server Blade</option>
                    <option value="HardDrive">Hard Drive</option>
                    <option value="Smartphone">Smartphone</option>
                    <option value="Briefcase">Briefcase</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-3 gap-3 border-t pt-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Warranty (Mo)</label>
                  <input
                    type="number"
                    value={catWarranty}
                    onChange={(e) => setCatWarranty(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Deprec. Mode</label>
                  <select
                    value={catDepType}
                    onChange={(e) => setCatDepType(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                  >
                    <option value="Straight Line">Straight Line</option>
                    <option value="Double Declining">Double Declining</option>
                    <option value="None">None</option>
                  </select>
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-400 mb-1">Rate (% / Yr)</label>
                  <input
                    type="number"
                    value={catDepRate}
                    onChange={(e) => setCatDepRate(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1"
                  />
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2 uppercase font-mono"
              >
                {editingCat ? "SAVE CHANGES" : "ADD CATEGORY"}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* EDIT USER PROFILE DETAILS MODAL */}
      {showEditUserModal && editingUser && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50 animate-scale-in">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-md p-6 shadow-2xl">
            <div className="flex justify-between items-center border-b border-slate-100 pb-3">
              <h4 className="text-sm font-bold text-slate-900">Edit Employee profile</h4>
              <button onClick={() => setShowEditUserModal(false)} className="text-slate-400 hover:text-slate-600">✕</button>
            </div>

            <form onSubmit={handleSaveUser} className="mt-4 space-y-4">
              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Full Name</label>
                <input
                  type="text"
                  value={editUserName}
                  onChange={(e) => setEditUserName(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div>
                <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Corporate Email</label>
                <input
                  type="email"
                  value={editUserEmail}
                  onChange={(e) => setEditUserEmail(e.target.value)}
                  className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden"
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Employee ID</label>
                  <input
                    type="text"
                    value={editUserEmpId}
                    onChange={(e) => setEditUserEmpId(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs focus:ring-1 focus:ring-primary focus:border-primary outline-hidden font-mono"
                  />
                </div>
                <div>
                  <label className="block text-[10px] font-mono uppercase text-slate-500 mb-1">Department</label>
                  <select
                    value={editUserDept}
                    onChange={(e) => setEditUserDept(e.target.value)}
                    className="w-full p-2 border border-slate-200 rounded-lg text-xs outline-hidden"
                  >
                    <option value="">Select Dept</option>
                    {departments.map((d) => (
                      <option key={d.id} value={d.id}>{d.name}</option>
                    ))}
                  </select>
                </div>
              </div>

              <button
                type="submit"
                className="w-full py-2.5 bg-primary hover:bg-primary-container text-white text-xs font-semibold rounded-lg shadow-sm transition-colors mt-2 uppercase font-mono"
              >
                SAVE EMPLOYEE PROFILE
              </button>
            </form>
          </div>
        </div>
      )}

      {/* USER PROFILE DRAWER / CARD VIEW */}
      {selectedProfileUser && (
        <div className="fixed inset-0 bg-slate-950/40 backdrop-blur-xs flex items-center justify-center z-50">
          <div className="bg-white rounded-xl border border-slate-200 w-full max-w-sm p-6 shadow-2xl animate-scale-in text-slate-700">
            <div className="flex justify-between items-start border-b pb-3 mb-4">
              <div>
                <h4 className="text-base font-bold text-slate-900">{selectedProfileUser.name}</h4>
                <span className="font-mono text-[10px] text-slate-400">{selectedProfileUser.email}</span>
              </div>
              <button
                onClick={() => setSelectedProfileUser(null)}
                className="p-1 text-slate-400 hover:text-slate-600"
              >
                ✕
              </button>
            </div>

            <div className="space-y-3.5 text-xs">
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-400 font-mono uppercase text-[9px]">Employee ID</span>
                <span className="font-mono font-bold text-slate-800">{selectedProfileUser.employeeId || "N/A"}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-400 font-mono uppercase text-[9px]">Role Clearance</span>
                <span className="font-mono bg-slate-100 px-2 py-0.5 rounded border text-[10px] font-semibold">{selectedProfileUser.role}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-400 font-mono uppercase text-[9px]">Account Status</span>
                <span className="font-mono font-semibold text-slate-800">{selectedProfileUser.status || "Active"}</span>
              </div>
              <div className="flex justify-between border-b pb-2">
                <span className="text-slate-400 font-mono uppercase text-[9px]">Joined Date</span>
                <span className="font-mono text-slate-500">{new Date(selectedProfileUser.createdAt).toLocaleDateString()}</span>
              </div>
            </div>

            <button
              onClick={() => setSelectedProfileUser(null)}
              className="w-full py-2 bg-slate-900 hover:bg-slate-800 text-white font-semibold text-xs rounded-lg mt-5 transition-colors"
            >
              CLOSE CARD
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
