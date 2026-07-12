import mongoose, { Schema, Document } from "mongoose";
import { UserRole, AssetStatus, BookingStatus, MaintenanceStatus, AuditStatus, VerificationStatus, TransferStatus } from "./types";

// Configure Mongoose to convert _id to id virtual automatically in toJSON/toObject
mongoose.set("toJSON", {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
  },
});

mongoose.set("toObject", {
  virtuals: true,
  versionKey: false,
  transform: (doc, ret: any) => {
    ret.id = ret._id.toString();
    delete ret._id;
  },
});

// 1. User Schema
const UserSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, index: true, lowercase: true, trim: true },
    password: { type: String, required: true },
    role: { type: String, required: true, enum: Object.values(UserRole) },
    status: { type: String, enum: ["Active", "Deactivated"], default: "Active", index: true },
    employeeId: { type: String, unique: true, sparse: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" },
    phone: { type: String, default: "" },
    avatar: { type: String, default: "" },
    address: { type: String, default: "" },
    bio: { type: String, default: "" },
    timezone: { type: String, default: "UTC" },
    language: { type: String, default: "en" },
    theme: { type: String, default: "light" },
    lastLogin: { type: Date },
    profileCompleted: { type: Boolean, default: false },
    emergencyContact: { type: String, default: "" },
    organization: { type: String, default: "AssetFlow Corp" }
  },
  { timestamps: true }
);

// 2. Department Schema
const DepartmentSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true },
    managerId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    managerName: { type: String, default: "" },
    parentDepartmentId: { type: Schema.Types.ObjectId, ref: "Department", index: true },
    parentDepartmentName: { type: String, default: "" },
    budget: { type: Number, default: 0, min: 0 },
    location: { type: String, required: true, trim: true },
    status: { type: String, required: true, enum: ["Active", "Inactive"], default: "Active" },
    isDeleted: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

// 3. AssetCategory Schema
const AssetCategorySchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    code: { type: String, required: true, unique: true, index: true, uppercase: true, trim: true },
    type: { type: String, required: true, enum: ["Hardware", "Software", "Office", "License", "Other"], default: "Hardware" },
    icon: { type: String, default: "Package" },
    colorLabel: { type: String, default: "#2563eb" },
    customFields: [{ name: String, fieldType: String, required: Boolean }],
    warrantyRules: { type: Number, default: 36 }, // in months
    depreciationType: { type: String, default: "Straight Line" },
    depreciationRate: { type: Number, default: 10 }, // percentage per year
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 4. Asset Schema
const HistoryItemSchema = new Schema({
  date: { type: String, required: true },
  action: { type: String, required: true },
  performedBy: { type: String, required: true },
  notes: { type: String, default: "" }
});

const AssetSchema = new Schema(
  {
    tag: { type: String, required: true, unique: true, index: true }, // e.g., AF-000001
    name: { type: String, required: true, trim: true },
    categoryId: { type: Schema.Types.ObjectId, ref: "AssetCategory", required: true, index: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true, index: true },
    status: { type: String, required: true, enum: Object.values(AssetStatus), default: AssetStatus.AVAILABLE, index: true },
    condition: { type: String, enum: ["Excellent", "Good", "Fair", "Damaged", "Broken"], default: "Excellent", index: true },
    holderId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    serialNumber: { type: String, required: true, unique: true, index: true, trim: true },
    purchaseDate: { type: String, required: true },
    purchaseCost: { type: Number, required: true, min: 0 },
    warrantyExpires: { type: String, required: true },
    photoUrl: { type: String, default: "" },
    documentUrls: [{ type: String }],
    history: [HistoryItemSchema],
    isDeleted: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

// 5. AssetAllocation Schema
const AssetAllocationSchema = new Schema(
  {
    assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true, index: true },
    assetTag: { type: String, required: true },
    assetName: { type: String, required: true },
    assignedToId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedToName: { type: String, required: true },
    assignedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    assignedByName: { type: String, required: true },
    departmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true, index: true },
    conditionCheck: { type: String, required: true },
    expectedReturnDate: { type: String, required: true },
    returnedDate: { type: String },
    status: { type: String, required: true, enum: ["Active", "Returned"], default: "Active", index: true },
    isDeleted: { type: Boolean, default: false, index: true },
    createdBy: { type: Schema.Types.ObjectId, ref: "User" },
    updatedBy: { type: Schema.Types.ObjectId, ref: "User" }
  },
  { timestamps: true }
);

// 6. TransferRequest Schema
const TransferRequestSchema = new Schema(
  {
    assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true, index: true },
    assetTag: { type: String, required: true },
    assetName: { type: String, required: true },
    requestedById: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    requestedByName: { type: String, required: true },
    fromDepartmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true },
    fromDepartmentName: { type: String, required: true },
    toDepartmentId: { type: Schema.Types.ObjectId, ref: "Department", required: true, index: true },
    toDepartmentName: { type: String, required: true },
    reason: { type: String, required: true },
    status: { type: String, required: true, enum: Object.values(TransferStatus), default: TransferStatus.PENDING, index: true },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 7. Booking Schema
const BookingSchema = new Schema(
  {
    assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true, index: true },
    assetTag: { type: String, required: true },
    assetName: { type: String, required: true },
    bookedById: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    bookedByName: { type: String, required: true },
    startDate: { type: String, required: true, index: true }, // Index for booking dates query
    endDate: { type: String, required: true, index: true },
    purpose: { type: String, required: true },
    status: { type: String, required: true, enum: Object.values(BookingStatus), default: BookingStatus.UPCOMING, index: true },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 8. MaintenanceRequest Schema
const MaintenanceRequestSchema = new Schema(
  {
    ticketNumber: { type: String, required: true, unique: true, index: true }, // e.g. MT-000001
    assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true, index: true },
    assetTag: { type: String, required: true },
    assetName: { type: String, required: true },
    priority: { type: String, required: true, enum: ["Low", "Medium", "High", "Urgent"], index: true },
    description: { type: String, required: true },
    status: { type: String, required: true, enum: Object.values(MaintenanceStatus), default: MaintenanceStatus.PENDING, index: true },
    scheduledDate: { type: String, required: true, index: true },
    completedDate: { type: String },
    technicianId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    technicianName: { type: String, default: "" },
    cost: { type: Number, default: 0, min: 0 },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 9. AuditCycle Schema
const AuditChecklistItemSchema = new Schema({
  assetId: { type: Schema.Types.ObjectId, ref: "Asset", required: true },
  assetTag: { type: String, required: true },
  assetName: { type: String, required: true },
  expectedHolderName: { type: String, default: "None" },
  expectedDepartmentName: { type: String, default: "None" },
  verificationStatus: { type: String, required: true, enum: Object.values(VerificationStatus), default: VerificationStatus.VERIFIED },
  notes: { type: String, default: "" },
  verifiedAt: { type: String }
});

const AuditCycleSchema = new Schema(
  {
    auditNumber: { type: String, required: true, unique: true, index: true }, // e.g. AUD-000001
    title: { type: String, required: true, trim: true },
    assignedAuditorId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    assignedAuditorName: { type: String, required: true },
    status: { type: String, required: true, enum: Object.values(AuditStatus), default: AuditStatus.IN_PROGRESS, index: true },
    checklist: [AuditChecklistItemSchema],
    discrepanciesCount: { type: Number, default: 0 },
    completedAt: { type: String },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 10. Notification Schema
const NotificationSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    type: { type: String, required: true },
    isRead: { type: Boolean, default: false, index: true },
    isDeleted: { type: Boolean, default: false, index: true }
  },
  { timestamps: true }
);

// 11. ActivityLog Schema
const ActivityLogSchema = new Schema(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", index: true },
    email: { type: String, required: true, index: true },
    action: { type: String, required: true, index: true },
    details: { type: String, required: true },
    ip: { type: String, required: true },
    createdAt: { type: Date, default: Date.now, index: true }
  }
);

// Models Map
export const User = (mongoose.models.User || mongoose.model("User", UserSchema)) as mongoose.Model<any>;
export const Department = (mongoose.models.Department || mongoose.model("Department", DepartmentSchema)) as mongoose.Model<any>;
export const AssetCategory = (mongoose.models.AssetCategory || mongoose.model("AssetCategory", AssetCategorySchema)) as mongoose.Model<any>;
export const Asset = (mongoose.models.Asset || mongoose.model("Asset", AssetSchema)) as mongoose.Model<any>;
export const AssetAllocation = (mongoose.models.AssetAllocation || mongoose.model("AssetAllocation", AssetAllocationSchema)) as mongoose.Model<any>;
export const TransferRequest = (mongoose.models.TransferRequest || mongoose.model("TransferRequest", TransferRequestSchema)) as mongoose.Model<any>;
export const Booking = (mongoose.models.Booking || mongoose.model("Booking", BookingSchema)) as mongoose.Model<any>;
export const MaintenanceRequest = (mongoose.models.MaintenanceRequest || mongoose.model("MaintenanceRequest", MaintenanceRequestSchema)) as mongoose.Model<any>;
export const AuditCycle = (mongoose.models.AuditCycle || mongoose.model("AuditCycle", AuditCycleSchema)) as mongoose.Model<any>;
export const Notification = (mongoose.models.Notification || mongoose.model("Notification", NotificationSchema)) as mongoose.Model<any>;
export const ActivityLog = (mongoose.models.ActivityLog || mongoose.model("ActivityLog", ActivityLogSchema)) as mongoose.Model<any>;

// 12. SystemSettings Schema
const SystemSettingsSchema = new Schema(
  {
    companyName: { type: String, default: "AssetFlow ERP" },
    companyLogo: { type: String, default: "" },
    timezone: { type: String, default: "Asia/Kolkata" },
    currency: { type: String, default: "USD" },
    dateFormat: { type: String, default: "YYYY-MM-DD" },
    smtpHost: { type: String, default: "smtp.company.com" },
    smtpPort: { type: Number, default: 587 },
    smtpUser: { type: String, default: "noreply@company.com" },
    smtpPass: { type: String, default: "" },
    notificationAlerts: { type: Boolean, default: true },
    backupSchedule: { type: String, default: "Daily" },
    brandColor: { type: String, default: "#2563eb" },
    theme: { type: String, default: "light" },
    sessionTimeout: { type: Number, default: 30 },
    passwordComplexity: { type: String, default: "High" }
  },
  { timestamps: true }
);

export const SystemSettings = (mongoose.models.SystemSettings || mongoose.model("SystemSettings", SystemSettingsSchema)) as mongoose.Model<any>;

