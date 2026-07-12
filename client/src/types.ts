export enum UserRole {
  ADMIN = "Admin",
  ASSET_MANAGER = "Asset Manager",
  DEPARTMENT_HEAD = "Department Head",
  EMPLOYEE = "Employee",
}

export enum AssetStatus {
  AVAILABLE = "Available",
  ALLOCATED = "Allocated",
  RESERVED = "Reserved",
  UNDER_MAINTENANCE = "Under Maintenance",
  LOST = "Lost",
  RETIRED = "Retired",
  DISPOSED = "Disposed",
}

export enum TransferStatus {
  PENDING = "Pending",
  APPROVED = "Approved",
  REJECTED = "Rejected",
}

export enum BookingStatus {
  UPCOMING = "Upcoming",
  ONGOING = "Ongoing",
  COMPLETED = "Completed",
  CANCELLED = "Cancelled",
}

export enum MaintenanceStatus {
  PENDING = "Pending",
  APPROVED = "Approved",
  REJECTED = "Rejected",
  TECHNICIAN_ASSIGNED = "Technician Assigned",
  IN_PROGRESS = "In Progress",
  RESOLVED = "Resolved",
}

export enum AuditStatus {
  IN_PROGRESS = "In Progress",
  COMPLETED = "Completed",
}

export enum VerificationStatus {
  MISSING = "Missing",
  DAMAGED = "Damaged",
  VERIFIED = "Verified",
}

export interface User {
  id: string;
  name: string;
  email: string;
  role: UserRole;
  status?: "Active" | "Deactivated";
  employeeId?: string;
  departmentId?: string;
  departmentName?: string;
  createdAt: string;
  phone?: string;
  avatar?: string;
  bio?: string;
  address?: string;
  timezone?: string;
  language?: string;
  theme?: string;
  emergencyContact?: string;
  profileCompleted?: boolean;
  organization?: string;
  lastLogin?: string;
}

export interface Department {
  id: string;
  name: string;
  code: string;
  managerId?: string;
  managerName?: string;
  parentDepartmentId?: string;
  parentDepartmentName?: string;
  budget: number;
  location: string;
  assetCount?: number;
  status: "Active" | "Inactive";
}

export interface Category {
  id: string;
  name: string;
  code: string;
  type: string;
  icon?: string;
  colorLabel?: string;
  customFields?: { name: string; fieldType: string; required: boolean }[];
  warrantyRules?: number;
  depreciationType?: string;
  depreciationRate?: number;
}

export interface Asset {
  id: string;
  tag: string; // AF-000001
  name: string;
  categoryId: string;
  categoryName?: string;
  departmentId: string;
  departmentName?: string;
  status: AssetStatus;
  condition?: string;
  holderId?: string;
  holderName?: string;
  serialNumber: string;
  purchaseDate: string;
  purchaseCost: number;
  warrantyExpires: string;
  photoUrl?: string;
  documentUrls?: string[];
  history?: AssetHistoryItem[];
}

export interface AssetHistoryItem {
  id: string;
  date: string;
  action: string;
  performedBy: string;
  notes: string;
}

export interface Allocation {
  id: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  assignedToId: string;
  assignedToName: string;
  assignedById: string;
  assignedByName: string;
  departmentId: string;
  conditionCheck: string;
  expectedReturnDate: string;
  returnedDate?: string;
  status: "Active" | "Returned";
  createdAt: string;
}

export interface TransferRequest {
  id: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  requestedById: string;
  requestedByName: string;
  fromDepartmentId: string;
  fromDepartmentName: string;
  toDepartmentId: string;
  toDepartmentName: string;
  reason: string;
  status: TransferStatus;
  createdAt: string;
}

export interface Booking {
  id: string;
  assetId: string;
  assetTag: string;
  assetName: string;
  bookedById: string;
  bookedByName: string;
  startDate: string;
  endDate: string;
  purpose: string;
  status: BookingStatus;
  createdAt: string;
}

export interface Maintenance {
  id: string;
  ticketNumber: string; // MT-001
  assetId: string;
  assetTag: string;
  assetName: string;
  priority: "Low" | "Medium" | "High" | "Urgent";
  description: string;
  status: MaintenanceStatus;
  technicianId?: string;
  technicianName?: string;
  cost?: number;
  scheduledDate?: string;
  completedDate?: string;
  createdAt: string;
}

export interface AuditChecklistItem {
  assetId: string;
  assetTag: string;
  assetName: string;
  expectedHolderName?: string;
  expectedDepartmentName?: string;
  verificationStatus: VerificationStatus;
  notes: string;
  verifiedAt?: string;
}

export interface AuditCycle {
  id: string;
  auditNumber: string; // AUD-001
  title: string;
  assignedAuditorId: string;
  assignedAuditorName: string;
  status: AuditStatus;
  checklist: AuditChecklistItem[];
  discrepanciesCount: number;
  createdAt: string;
  completedAt?: string;
}

export interface AppNotification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: "AssetAssigned" | "BookingApproved" | "BookingReminder" | "TransferApproved" | "MaintenanceApproved" | "MaintenanceRejected" | "AuditAssigned" | "OverdueReturn";
  isRead: boolean;
  createdAt: string;
}

export interface ActivityLog {
  id: string;
  userId?: string;
  email: string;
  action: string;
  details: string;
  ip: string;
  createdAt: string;
}
