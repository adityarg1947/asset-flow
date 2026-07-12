import express, { Router, Request, Response, NextFunction } from "express";
import jwt from "jsonwebtoken";
import bcrypt from "bcryptjs";
import multer from "multer";
import path from "path";
import fs from "fs";
import PDFDocument from "pdfkit";
import mongoose from "mongoose";
import { User, Department, AssetCategory, Asset, AssetAllocation, TransferRequest, Booking, MaintenanceRequest, AuditCycle, Notification, ActivityLog, SystemSettings } from "./models";
import { AssetStatus, UserRole, BookingStatus, MaintenanceStatus, AuditStatus, VerificationStatus, TransferStatus } from "./types";
import { generateSmartInsights } from "./services/aiService";

const JWT_SECRET = process.env.JWT_SECRET || "assetflow-super-secret-key-123456";

export const apiRouter = Router();

// Reusable middleware to validate route params containing ':id'
apiRouter.param("id", (req: Request, res: Response, next: NextFunction, id: string) => {
  if (id && !mongoose.Types.ObjectId.isValid(id)) {
    return res.status(400).json({ message: `Invalid resource ID format: ${id}` });
  }
  next();
});

// Helper to resolve Asset Category ObjectId
async function resolveCategory(val: any): Promise<mongoose.Types.ObjectId | undefined> {
  if (!val) return undefined;
  if (mongoose.Types.ObjectId.isValid(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  const cleanVal = String(val).trim();
  const category = await AssetCategory.findOne({
    $or: [
      { code: cleanVal.toUpperCase() },
      { name: cleanVal }
    ],
    isDeleted: { $ne: true }
  });
  return category ? category._id : undefined;
}

// Helper to resolve Department ObjectId
async function resolveDepartment(val: any): Promise<mongoose.Types.ObjectId | undefined> {
  if (!val) return undefined;
  if (mongoose.Types.ObjectId.isValid(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  const cleanVal = String(val).trim();
  const dept = await Department.findOne({
    $or: [
      { code: cleanVal.toUpperCase() },
      { name: cleanVal }
    ],
    isDeleted: { $ne: true }
  });
  return dept ? dept._id : undefined;
}

// Helper to resolve User ObjectId
async function resolveUser(val: any): Promise<mongoose.Types.ObjectId | undefined> {
  if (!val) return undefined;
  if (mongoose.Types.ObjectId.isValid(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  const cleanVal = String(val).trim();
  const user = await User.findOne({
    $or: [
      { email: cleanVal.toLowerCase() },
      { name: cleanVal }
    ],
    isDeleted: { $ne: true }
  });
  return user ? user._id : undefined;
}

// Helper to resolve Asset ObjectId
async function resolveAsset(val: any): Promise<mongoose.Types.ObjectId | undefined> {
  if (!val) return undefined;
  if (mongoose.Types.ObjectId.isValid(val)) {
    return new mongoose.Types.ObjectId(val);
  }
  const cleanVal = String(val).trim();
  const asset = await Asset.findOne({
    $or: [
      { tag: cleanVal },
      { name: cleanVal }
    ],
    isDeleted: { $ne: true }
  });
  return asset ? asset._id : undefined;
}


// Configure Multer for secure file uploads
const uploadDir = path.join(process.cwd(), "uploads");
if (!fs.existsSync(uploadDir)) {
  fs.mkdirSync(uploadDir, { recursive: true });
}

const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },
  filename: (req, file, cb) => {
    const uniqueSuffix = Date.now() + "-" + Math.round(Math.random() * 1e9);
    cb(null, file.fieldname + "-" + uniqueSuffix + path.extname(file.originalname));
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 10 * 1024 * 1024 }, // 10MB Limit
  fileFilter: (req, file, cb) => {
    const allowed = [".png", ".jpg", ".jpeg", ".pdf", ".doc", ".docx", ".xls", ".xlsx"];
    const ext = path.extname(file.originalname).toLowerCase();
    if (allowed.includes(ext)) {
      cb(null, true);
    } else {
      cb(new Error("File type not allowed. Allowed types: Images, PDFs, Docs, Excel"));
    }
  },
});

// Reusable dynamic Mongoose Transaction Orchestrator
async function runInTransaction<T>(fn: (session: mongoose.ClientSession | null) => Promise<T>): Promise<T> {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const result = await fn(session);
    await session.commitTransaction();
    return result;
  } catch (err: any) {
    await session.abortTransaction();
    // Fallback if standalone MongoDB doesn't support transactions
    if (err.message && (err.message.includes("replica set") || err.message.includes("Transaction numbers"))) {
      console.warn("Transactions not supported by stand-alone MongoDB. Falling back to non-transactional execution.");
      return fn(null);
    }
    throw err;
  } finally {
    session.endSession();
  }
}

// Helper for adding activity logs directly into MongoDB Atlas
export async function logActivity(userId: string | undefined, email: string, action: string, details: string, req: Request) {
  try {
    const ip = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "127.0.0.1";
    await ActivityLog.create({
      userId: userId && mongoose.Types.ObjectId.isValid(userId) ? new mongoose.Types.ObjectId(userId) : null,
      email,
      action,
      details,
      ip,
    });
  } catch (err) {
    console.error("Failed to write activity log:", err);
  }
}

// Simple in-memory rate-limiting middleware to avoid native module dependency issues
const rateLimitMap = new Map<string, { count: number; resetAt: number }>();
function rateLimiter(limit: number, windowMs: number) {
  return (req: Request, res: Response, next: NextFunction) => {
    const ip = (req.headers["x-forwarded-for"] as string) || req.socket.remoteAddress || "unknown-ip";
    const now = Date.now();
    const rate = rateLimitMap.get(ip);

    if (!rate || now > rate.resetAt) {
      rateLimitMap.set(ip, { count: 1, resetAt: now + windowMs });
      return next();
    }

    if (rate.count >= limit) {
      return res.status(429).json({ message: "Too many requests. Please try again later." });
    }

    rate.count++;
    next();
  };
}

// JWT verification middleware (supports query string parameter 'token' for report downloads)
export interface AuthRequest extends Request {
  user?: {
    id: string;
    email: string;
    role: UserRole;
    name: string;
  };
}

export function authenticateJWT(req: AuthRequest, res: Response, next: NextFunction) {
  let token = "";
  const authHeader = req.headers.authorization;
  if (authHeader && authHeader.startsWith("Bearer ")) {
    token = authHeader.split(" ")[1];
  } else if (req.query.token) {
    token = req.query.token as string;
  }

  if (!token) {
    return res.status(401).json({ message: "Unauthorized. Missing token." });
  }

  try {
    const decoded = jwt.verify(token, JWT_SECRET) as any;
    req.user = decoded;
    next();
  } catch (err) {
    return res.status(403).json({ message: "Forbidden. Invalid or expired token." });
  }
}

// Role Based Authorization Guard
export function authorizeRoles(...roles: UserRole[]) {
  return (req: AuthRequest, res: Response, next: NextFunction) => {
    if (!req.user) {
      return res.status(401).json({ message: "Unauthorized." });
    }
    if (!roles.includes(req.user.role)) {
      return res.status(403).json({ message: "Forbidden. Insufficient permissions." });
    }
    next();
  };
}

// ==========================================
// 1. AUTHENTICATION & USERS
// ==========================================

const authLimiter = rateLimiter(20, 60 * 1000); // 20 hits per minute

apiRouter.post("/auth/signup", authLimiter, async (req: Request, res: Response) => {
  try {
    const { name, email, password } = req.body;
    if (!name || !email || !password) {
      return res.status(400).json({ message: "All fields are required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await User.findOne({ email: normalizedEmail, isDeleted: { $ne: true } });
    if (existing) {
      return res.status(400).json({ message: "Email is already registered." });
    }

    const hashedPassword = await bcrypt.hash(password, 10);
    const defaultRole = UserRole.EMPLOYEE;

    const newUser = await User.create({
      name,
      email: normalizedEmail,
      password: hashedPassword,
      role: defaultRole,
      createdAt: new Date().toISOString(),
    });

    await logActivity(newUser.id, newUser.email, "Signup", `User registered with role ${newUser.role}`, req);

    res.status(201).json({ message: "Account created successfully. Please sign in." });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Signup failed." });
  }
});

apiRouter.post("/auth/login", authLimiter, async (req: Request, res: Response) => {
  try {
    const { email, password } = req.body;
    if (!email || !password) {
      return res.status(400).json({ message: "Email and password are required." });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const user = await User.findOne({ email: normalizedEmail, isDeleted: { $ne: true } });
    if (!user) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    const isMatch = await bcrypt.compare(password, user.password);
    if (!isMatch) {
      return res.status(401).json({ message: "Invalid email or password." });
    }

    user.lastLogin = new Date();
    await user.save();

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    await logActivity(user.id, user.email, "Login", "User logged in successfully", req);

    res.json({
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
        avatar: user.avatar,
        phone: user.phone,
        address: user.address,
        bio: user.bio,
        timezone: user.timezone,
        language: user.language,
        theme: user.theme,
        profileCompleted: user.profileCompleted,
        emergencyContact: user.emergencyContact,
        organization: user.organization
      },
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Login failed." });
  }
});

apiRouter.get("/auth/me", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findOne({ _id: req.user!.id, isDeleted: { $ne: true } });
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    res.json({
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role,
      departmentId: user.departmentId,
      phone: user.phone,
      avatar: user.avatar,
      bio: user.bio,
      address: user.address,
      timezone: user.timezone,
      language: user.language,
      theme: user.theme,
      emergencyContact: user.emergencyContact,
      profileCompleted: user.profileCompleted,
      organization: user.organization
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Admin promoting/managing roles of users
apiRouter.patch(
  "/auth/users/:id/role",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role } = req.body;
      if (!role || !Object.values(UserRole).includes(role)) {
        return res.status(400).json({ message: "Invalid role specified." });
      }

      const targetUser = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!targetUser) {
        return res.status(404).json({ message: "User not found." });
      }

      const prevRole = targetUser.role;
      targetUser.role = role;
      await targetUser.save();

      await logActivity(
        req.user!.id,
        req.user!.email,
        "Role Promotion",
        `Promoted User ${targetUser.email} from ${prevRole} to ${role}`,
        req
      );

      res.json({ message: `Successfully updated ${targetUser.name} to ${role}` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.get("/auth/users", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const users = await User.find({ isDeleted: { $ne: true } }).sort({ name: 1 });
    const sanitized = users.map((u: any) => ({
      id: u.id,
      name: u.name,
      email: u.email,
      role: u.role,
      status: u.status || "Active",
      employeeId: u.employeeId || "",
      departmentId: u.departmentId,
      createdAt: u.createdAt,
    }));
    res.json(sanitized);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Password recovery API endpoints (fully simulated on MongoDB)
apiRouter.post("/auth/forgot-password", async (req: Request, res: Response) => {
  try {
    const { email } = req.body;
    const user = await User.findOne({ email: email?.toLowerCase().trim(), isDeleted: { $ne: true } });
    if (!user) {
      return res.status(400).json({ message: "No registered user found with this email." });
    }
    res.json({ message: "Password reset instructions have been dispatched to your email." });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post("/auth/reset-password", async (req: Request, res: Response) => {
  try {
    const { email, newPassword } = req.body;
    if (!email || !newPassword) {
      return res.status(400).json({ message: "Email and new password are required." });
    }
    const user = await User.findOne({ email: email.toLowerCase().trim(), isDeleted: { $ne: true } });
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }
    const hashedPassword = await bcrypt.hash(newPassword, 10);
    user.password = hashedPassword;
    await user.save();
    res.json({ message: "Password reset successfully. You can now log in." });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});


// ==========================================
// 2. ORGANIZATIONAL HIERARCHY
// ==========================================

// Departments CRUD
apiRouter.get("/departments", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const departments = await Department.find({ isDeleted: { $ne: true } }).lean();
    // Augment with asset count and manager name using sub-queries
    const augmented = await Promise.all(departments.map(async (d: any) => {
      const assetCount = await Asset.countDocuments({ departmentId: d._id, isDeleted: { $ne: true } });
      const manager = d.managerId ? await User.findById(d.managerId).lean() : null;
      return {
        ...d,
        id: d._id.toString(),
        assetCount,
        managerName: manager ? manager.name : "Unassigned",
        managerId: d.managerId || "",
      };
    }));
    res.json(augmented);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post(
  "/departments",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, code, managerId, parentDepartmentId, budget, location, status } = req.body;
      if (!name || !code) {
        return res.status(400).json({ message: "Department Name and Code are required." });
      }

      const exist = await Department.findOne({ code: code.toUpperCase(), isDeleted: { $ne: true } });
      if (exist) {
        return res.status(400).json({ message: "Department code already exists." });
      }

      const resolvedManagerId = await resolveUser(managerId);
      const manager = resolvedManagerId ? await User.findById(resolvedManagerId) : null;
      const parent = parentDepartmentId ? await Department.findById(parentDepartmentId) : null;

      const dept = await Department.create({
        name,
        code: code.toUpperCase(),
        managerId: resolvedManagerId || undefined,
        managerName: manager ? manager.name : "",
        parentDepartmentId: parent ? parent._id : undefined,
        parentDepartmentName: parent ? parent.name : "",
        budget: Number(budget) || 0,
        location: location || "",
        status: status || "Active",
      });

      await logActivity(req.user!.id, req.user!.email, "Department Creation", `Created department ${dept.name}`, req);
      res.status(201).json(dept);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.put(
  "/departments/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, managerId, parentDepartmentId, budget, location, status } = req.body;
      const dept = await Department.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!dept) {
        return res.status(404).json({ message: "Department not found." });
      }

      const resolvedManagerId = managerId !== undefined ? await resolveUser(managerId) : undefined;
      const manager = resolvedManagerId ? await User.findById(resolvedManagerId) : null;
      const parent = parentDepartmentId ? await Department.findById(parentDepartmentId) : null;

      dept.name = name || dept.name;
      if (resolvedManagerId !== undefined) {
        dept.managerId = resolvedManagerId || undefined;
      }
      dept.managerName = manager ? manager.name : (resolvedManagerId === null ? "" : dept.managerName);
      
      if (parentDepartmentId !== undefined) {
        dept.parentDepartmentId = parent ? parent._id : undefined;
        dept.parentDepartmentName = parent ? parent.name : "";
      }

      dept.budget = budget !== undefined ? Number(budget) : dept.budget;
      dept.location = location || dept.location;
      dept.status = status || dept.status;
      await dept.save();

      await logActivity(req.user!.id, req.user!.email, "Department Update", `Updated department ${dept.code}`, req);
      res.json(dept);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.delete(
  "/departments/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const dept = await Department.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!dept) {
        return res.status(404).json({ message: "Department not found." });
      }

      const count = await Asset.countDocuments({ departmentId: dept._id, isDeleted: { $ne: true } });
      if (count > 0) {
        return res.status(400).json({ message: `Cannot delete department. It has ${count} registered assets.` });
      }

      // Soft delete department
      dept.isDeleted = true;
      await dept.save();

      await logActivity(req.user!.id, req.user!.email, "Department Deletion", `Deleted department ${dept.code}`, req);
      res.json({ message: "Department retired successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Asset Categories CRUD
// ==========================================
// 4. ASSET CATEGORIES
// ==========================================

apiRouter.get("/categories", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const list = await AssetCategory.find({ isDeleted: { $ne: true } }).sort({ name: 1 });
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post(
  "/categories",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, code, type, icon, colorLabel, customFields, warrantyRules, depreciationType, depreciationRate } = req.body;
      if (!name || !code) {
        return res.status(400).json({ message: "Category Name and Code are required." });
      }

      const exist = await AssetCategory.findOne({ code: code.toUpperCase(), isDeleted: { $ne: true } });
      if (exist) {
        return res.status(400).json({ message: "Category code already exists." });
      }

      const cat = await AssetCategory.create({
        name,
        code: code.toUpperCase(),
        type: type || "Hardware",
        icon: icon || "Package",
        colorLabel: colorLabel || "#2563eb",
        customFields: customFields || [],
        warrantyRules: warrantyRules !== undefined ? Number(warrantyRules) : 36,
        depreciationType: depreciationType || "Straight Line",
        depreciationRate: depreciationRate !== undefined ? Number(depreciationRate) : 10,
      });

      await logActivity(req.user!.id, req.user!.email, "Category Creation", `Created category ${cat.name}`, req);
      res.status(201).json(cat);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.put(
  "/categories/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, type, icon, colorLabel, customFields, warrantyRules, depreciationType, depreciationRate } = req.body;
      const cat = await AssetCategory.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!cat) {
        return res.status(404).json({ message: "Category not found." });
      }

      cat.name = name || cat.name;
      cat.type = type || cat.type;
      if (icon !== undefined) cat.icon = icon;
      if (colorLabel !== undefined) cat.colorLabel = colorLabel;
      if (customFields !== undefined) cat.customFields = customFields;
      if (warrantyRules !== undefined) cat.warrantyRules = Number(warrantyRules);
      if (depreciationType !== undefined) cat.depreciationType = depreciationType;
      if (depreciationRate !== undefined) cat.depreciationRate = Number(depreciationRate);
      await cat.save();

      res.json(cat);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.delete(
  "/categories/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const cat = await AssetCategory.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!cat) {
        return res.status(404).json({ message: "Category not found." });
      }

      const count = await Asset.countDocuments({ categoryId: cat._id, isDeleted: { $ne: true } });
      if (count > 0) {
        return res.status(400).json({ message: `Cannot delete category. It has ${count} registered assets.` });
      }

      // Soft delete category
      cat.isDeleted = true;
      await cat.save();

      res.json({ message: "Category deleted successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);


// ==========================================
// 3. ASSET MANAGEMENT
// ==========================================

// Get All Assets with full populations (search, pagination, filters)
apiRouter.get("/assets", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { search, categoryId, departmentId, status, page, limit } = req.query;

    const query: any = { isDeleted: { $ne: true } };

    if (search) {
      query.$or = [
        { name: { $regex: search, $options: "i" } },
        { tag: { $regex: search, $options: "i" } },
        { serialNumber: { $regex: search, $options: "i" } }
      ];
    }

    if (categoryId && mongoose.Types.ObjectId.isValid(categoryId as string)) {
      query.categoryId = new mongoose.Types.ObjectId(categoryId as string);
    }
    if (departmentId && mongoose.Types.ObjectId.isValid(departmentId as string)) {
      query.departmentId = new mongoose.Types.ObjectId(departmentId as string);
    }
    if (status) {
      query.status = status;
    }

    const p = parseInt(page as string, 10) || 1;
    const l = parseInt(limit as string, 10) || 1000;

    const list = await Asset.find(query)
      .populate("categoryId")
      .populate("departmentId")
      .populate("holderId")
      .skip((p - 1) * l)
      .limit(l)
      .sort({ createdAt: -1 })
      .lean();

    const formatted = list.map((a: any) => ({
      ...a,
      id: a._id.toString(),
      categoryName: a.categoryId?.name || "Unknown",
      departmentName: a.departmentId?.name || "Unassigned",
      holderName: a.holderId?.name || "Unassigned",
      categoryId: a.categoryId?._id || a.categoryId,
      departmentId: a.departmentId?._id || a.departmentId,
      holderId: a.holderId?._id || a.holderId || "",
    }));

    res.json(formatted);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Single Asset detail
apiRouter.get("/assets/:id", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const asset = await Asset.findOne({ _id: req.params.id, isDeleted: { $ne: true } })
      .populate("categoryId")
      .populate("departmentId")
      .populate("holderId")
      .lean();

    if (!asset) {
      return res.status(404).json({ message: "Asset not found." });
    }

    res.json({
      ...asset,
      id: asset._id.toString(),
      categoryName: asset.categoryId?.name || "Unknown",
      departmentName: asset.departmentId?.name || "Unassigned",
      holderName: asset.holderId?.name || "Unassigned",
      categoryId: asset.categoryId?._id || asset.categoryId,
      departmentId: asset.departmentId?._id || asset.departmentId,
      holderId: asset.holderId?._id || asset.holderId || "",
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Asset Registration / Add Asset
apiRouter.post(
  "/assets",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, categoryId, departmentId, serialNumber, purchaseDate, purchaseCost, warrantyExpires } = req.body;
      const resolvedCategoryId = await resolveCategory(categoryId);
      const resolvedDepartmentId = await resolveDepartment(departmentId);

      if (!name || !resolvedCategoryId || !resolvedDepartmentId) {
        return res.status(400).json({ message: "Asset Name, Category, and Department are required." });
      }

      // Check unique Serial Number
      let finalSerial = serialNumber;
      if (!finalSerial || String(finalSerial).trim() === "") {
        finalSerial = "SN-" + Math.random().toString(36).substring(2, 11).toUpperCase();
      } else {
        finalSerial = String(finalSerial).trim();
      }

      const serialExists = await Asset.findOne({ serialNumber: finalSerial, isDeleted: { $ne: true } });
      if (serialExists) {
        return res.status(400).json({ message: "Asset with this Serial Number is already registered." });
      }

      // Auto generate tag: AF-00000X
      const count = await Asset.countDocuments();
      const tag = "AF-" + String(count + 1).padStart(6, "0");

      const asset = await Asset.create({
        tag,
        name,
        categoryId: resolvedCategoryId,
        departmentId: resolvedDepartmentId,
        status: AssetStatus.AVAILABLE,
        serialNumber: finalSerial,
        purchaseDate: purchaseDate || new Date().toISOString().split("T")[0],
        purchaseCost: Number(purchaseCost) || 0,
        warrantyExpires: warrantyExpires || new Date(Date.now() + 3 * 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        history: [
          {
            date: new Date().toISOString(),
            action: "Asset Registered",
            performedBy: req.user!.name,
            notes: `Successfully registered asset under tag ${tag}`,
          },
        ],
        createdBy: new mongoose.Types.ObjectId(req.user!.id),
      });

      await logActivity(req.user!.id, req.user!.email, "Asset Registration", `Registered asset ${name} with tag ${tag}`, req);
      res.status(201).json(asset);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Asset Update / Modification
apiRouter.put(
  "/assets/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, status, categoryId, departmentId, serialNumber, purchaseCost, warrantyExpires } = req.body;
      const asset = await Asset.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!asset) {
        return res.status(404).json({ message: "Asset not found." });
      }

      const resolvedCategoryId = categoryId ? await resolveCategory(categoryId) : undefined;
      const resolvedDepartmentId = departmentId ? await resolveDepartment(departmentId) : undefined;

      const prevStatus = asset.status;
      const history = asset.history || [];

      if (status && status !== prevStatus) {
        history.push({
          date: new Date().toISOString(),
          action: "Status Transition",
          performedBy: req.user!.name,
          notes: `Transitioned lifecycle status from ${prevStatus} to ${status}`,
        });
      }

      asset.name = name || asset.name;
      asset.status = status || asset.status;
      if (resolvedCategoryId) asset.categoryId = resolvedCategoryId;
      if (resolvedDepartmentId) asset.departmentId = resolvedDepartmentId;
      if (serialNumber) asset.serialNumber = serialNumber;
      asset.purchaseCost = purchaseCost !== undefined ? Number(purchaseCost) : asset.purchaseCost;
      asset.warrantyExpires = warrantyExpires || asset.warrantyExpires;
      asset.history = history;
      asset.updatedBy = new mongoose.Types.ObjectId(req.user!.id);

      await asset.save();
      res.json(asset);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Asset delete
apiRouter.delete(
  "/assets/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const asset = await Asset.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!asset) {
        return res.status(404).json({ message: "Asset not found." });
      }

      // Soft delete asset
      asset.isDeleted = true;
      await asset.save();

      await logActivity(req.user!.id, req.user!.email, "Asset Deletion", `Deleted asset tag ${asset.tag}`, req);
      res.json({ message: "Asset deleted successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);


// ==========================================
// 4. ALLOCATION WORKFLOW
// ==========================================

apiRouter.get(
  "/allocations",
  authenticateJWT,
  async (req: AuthRequest, res: Response) => {
    try {
      const list = await AssetAllocation.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
      res.json(list);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/allocations",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { assetId, assignedToId, expectedReturnDate, conditionCheck } = req.body;
      const resolvedAssetId = await resolveAsset(assetId);
      const resolvedAssignedToId = await resolveUser(assignedToId);

      if (!resolvedAssetId || !resolvedAssignedToId || !expectedReturnDate) {
        return res.status(400).json({ message: "Asset, Employee, and Return Date are required." });
      }

      // Execute Workflow inside a Mongoose Transaction session
      const alloc = await runInTransaction(async (session) => {
        const asset = await Asset.findOne({ _id: resolvedAssetId, isDeleted: { $ne: true } }).session(session);
        if (!asset) {
          throw new Error("Asset not found.");
        }

        if (asset.status !== AssetStatus.AVAILABLE) {
          throw new Error(`Conflict: Asset is not available for allocation. Current status: ${asset.status}`);
        }

        const employee = await User.findOne({ _id: resolvedAssignedToId, isDeleted: { $ne: true } }).session(session);
        if (!employee) {
          throw new Error("Assigned employee not found.");
        }

        // Update asset status and holder
        const history = asset.history || [];
        history.push({
          date: new Date().toISOString(),
          action: "Allocated",
          performedBy: req.user!.name,
          notes: `Allocated directly to ${employee.name}. Return date set to ${expectedReturnDate}.`,
        });

        asset.status = AssetStatus.ALLOCATED;
        asset.holderId = employee._id;
        asset.history = history;
        await asset.save({ session });

        const newAlloc = await AssetAllocation.create([
          {
            assetId: asset._id,
            assetTag: asset.tag,
            assetName: asset.name,
            assignedToId: employee._id,
            assignedToName: employee.name,
            assignedById: new mongoose.Types.ObjectId(req.user!.id),
            assignedByName: req.user!.name,
            departmentId: employee.departmentId || asset.departmentId,
            conditionCheck: conditionCheck || "New / Verified Excellent",
            expectedReturnDate,
            status: "Active",
            createdBy: new mongoose.Types.ObjectId(req.user!.id),
          }
        ], { session });

        // Create system notification
        await Notification.create([
          {
            userId: employee._id,
            title: "Asset Allocated",
            message: `Enterprise asset ${asset.name} (${asset.tag}) has been allocated to you. Expected return: ${expectedReturnDate}.`,
            type: "AssetAssigned",
          }
        ], { session });

        await logActivity(
          req.user!.id,
          req.user!.email,
          "Asset Allocation",
          `Allocated asset ${asset.tag} to user ${employee.email}`,
          req
        );

        return newAlloc[0];
      });

      res.status(201).json(alloc);
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Allocation workflow failed." });
    }
  }
);

// Return Asset Allocation endpoint
apiRouter.post(
  "/allocations/:id/return",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { conditionCheck } = req.body;

      await runInTransaction(async (session) => {
        const alloc = await AssetAllocation.findOne({ _id: req.params.id, status: "Active" }).session(session);
        if (!alloc) {
          throw new Error("Active allocation record not found.");
        }

        const asset = await Asset.findById(alloc.assetId).session(session);
        if (asset) {
          const history = asset.history || [];
          history.push({
            date: new Date().toISOString(),
            action: "Returned",
            performedBy: req.user!.name,
            notes: `Returned by ${alloc.assignedToName}. Return condition: ${conditionCheck || "Good"}`,
          });

          asset.status = AssetStatus.AVAILABLE;
          asset.holderId = undefined;
          asset.history = history;
          await asset.save({ session });
        }

        alloc.returnedDate = new Date().toISOString().split("T")[0];
        alloc.status = "Returned";
        alloc.conditionCheck = conditionCheck || alloc.conditionCheck;
        await alloc.save({ session });

        await logActivity(req.user!.id, req.user!.email, "Asset Return", `Returned asset tag ${alloc.assetTag}`, req);
      });

      res.json({ message: "Asset allocation returned and verified successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Asset return failed." });
    }
  }
);

// Fetch Transfer Requests
apiRouter.get("/transfers", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const list = await TransferRequest.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Create Transfer Request
apiRouter.post("/transfers", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { assetId, toDepartmentId, reason } = req.body;
    const resolvedAssetId = await resolveAsset(assetId);
    const resolvedToDepartmentId = await resolveDepartment(toDepartmentId);

    if (!resolvedAssetId || !resolvedToDepartmentId || !reason) {
      return res.status(400).json({ message: "Asset, destination department, and reason are required." });
    }

    const asset = await Asset.findOne({ _id: resolvedAssetId, isDeleted: { $ne: true } });
    if (!asset) {
      return res.status(404).json({ message: "Asset not found." });
    }

    const fromDept = await Department.findById(asset.departmentId);
    const toDept = await Department.findOne({ _id: resolvedToDepartmentId, isDeleted: { $ne: true } });

    if (!toDept) {
      return res.status(404).json({ message: "Destination department not found." });
    }

    const transfer = await TransferRequest.create({
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      requestedById: new mongoose.Types.ObjectId(req.user!.id),
      requestedByName: req.user!.name,
      fromDepartmentId: asset.departmentId,
      fromDepartmentName: fromDept ? fromDept.name : "Unknown",
      toDepartmentId: toDept._id,
      toDepartmentName: toDept.name,
      reason,
      status: TransferStatus.PENDING,
    });

    // Create notifications for admins/managers
    const adminsAndManagers = await User.find({ role: { $in: [UserRole.ADMIN, UserRole.ASSET_MANAGER] }, isDeleted: { $ne: true } });
    await Promise.all(
      adminsAndManagers.map((u) =>
        Notification.create({
          userId: u._id,
          title: "New Transfer Request",
          message: `${req.user!.name} requested transfer of asset ${asset.name} to ${toDept.name}.`,
          type: "OverdueReturn",
        })
      )
    );

    res.status(201).json(transfer);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Process/Approve Transfer Requests
apiRouter.patch(
  "/transfers/:id/status",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { status } = req.body;
      if (!status || !Object.values(TransferStatus).includes(status)) {
        return res.status(400).json({ message: "Invalid transfer status request." });
      }

      await runInTransaction(async (session) => {
        const transfer = await TransferRequest.findById(req.params.id).session(session);
        if (!transfer) {
          throw new Error("Transfer request not found.");
        }

        if (transfer.status !== TransferStatus.PENDING) {
          throw new Error("This transfer request has already been processed.");
        }

        transfer.status = status;
        await transfer.save({ session });

        if (status === TransferStatus.APPROVED) {
          const asset = await Asset.findById(transfer.assetId).session(session);
          if (asset) {
            const history = asset.history || [];
            history.push({
              date: new Date().toISOString(),
              action: "Department Relocated",
              performedBy: req.user!.name,
              notes: `Transferred from ${transfer.fromDepartmentName} to ${transfer.toDepartmentName}`,
            });

            asset.departmentId = transfer.toDepartmentId;
            asset.history = history;
            await asset.save({ session });
          }

          // Notify applicant
          await Notification.create([
            {
              userId: transfer.requestedById,
              title: "Transfer Request Approved",
              message: `Your transfer request for asset ${transfer.assetName} to ${transfer.toDepartmentName} was approved.`,
              type: "TransferApproved",
            }
          ], { session });
        }
      });

      res.json({ message: `Transfer request successfully ${status.toLowerCase()}` });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to process transfer request." });
    }
  }
);


// ==========================================
// 5. CALENDAR RESOURCE BOOKING
// ==========================================

apiRouter.get("/bookings", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const list = await Booking.find({ isDeleted: { $ne: true } }).sort({ startDate: 1 });
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post("/bookings", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { assetId, startDate, endDate, purpose } = req.body;
    const resolvedAssetId = await resolveAsset(assetId);
    if (!resolvedAssetId || !startDate || !endDate) {
      return res.status(400).json({ message: "Asset, Start Date, and End Date are required." });
    }

    const asset = await Asset.findOne({ _id: resolvedAssetId, isDeleted: { $ne: true } });
    if (!asset) {
      return res.status(404).json({ message: "Asset not found." });
    }

    // Double Booking Overlap Validation using MongoDB Index Dates
    const newStart = new Date(startDate).getTime();
    const newEnd = new Date(endDate).getTime();

    if (newStart >= newEnd) {
      return res.status(400).json({ message: "Error: Start date must precede the end date." });
    }

    const conflicts = await Booking.find({
      assetId: asset._id,
      status: { $in: [BookingStatus.UPCOMING, BookingStatus.ONGOING] },
      isDeleted: { $ne: true },
      $or: [
        { startDate: { $lt: endDate }, endDate: { $gt: startDate } }
      ]
    }).lean();

    if (conflicts.length > 0) {
      return res.status(400).json({
        message: "Double Booking Overlap: This asset is already booked during the requested dates.",
      });
    }

    const booking = await Booking.create({
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      bookedById: new mongoose.Types.ObjectId(req.user!.id),
      bookedByName: req.user!.name,
      startDate,
      endDate,
      purpose: purpose || "General Business Utility",
      status: BookingStatus.UPCOMING,
    });

    const now = Date.now();
    if (newStart <= now && newEnd >= now) {
      await Asset.updateOne({ _id: asset._id }, { status: AssetStatus.RESERVED });
      booking.status = BookingStatus.ONGOING;
      await booking.save();
    }

    // Generate confirmation notification
    await Notification.create({
      userId: new mongoose.Types.ObjectId(req.user!.id),
      title: "Booking Confirmed",
      message: `Your reservation of ${asset.name} from ${startDate} to ${endDate} was successfully logged.`,
      type: "BookingApproved",
    });

    await logActivity(req.user!.id, req.user!.email, "Resource Booking", `Booked asset tag ${asset.tag}`, req);
    res.status(201).json(booking);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.patch("/bookings/:id/status", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { status } = req.body;
    if (!status || !Object.values(BookingStatus).includes(status)) {
      return res.status(400).json({ message: "Invalid booking status specified." });
    }

    const booking = await Booking.findById(req.params.id);
    if (!booking) {
      return res.status(404).json({ message: "Booking record not found." });
    }

    // Security check: Employees can only cancel their own bookings
    if (req.user!.role === UserRole.EMPLOYEE && booking.bookedById.toString() !== req.user!.id) {
      return res.status(403).json({ message: "Forbidden. You cannot modify another employee's booking." });
    }

    booking.status = status;
    await booking.save();

    // Update asset status
    const asset = await Asset.findById(booking.assetId);
    if (asset) {
      if (status === BookingStatus.CANCELLED || status === BookingStatus.COMPLETED) {
        if (asset.status === AssetStatus.RESERVED) {
          await Asset.updateOne({ _id: asset._id }, { status: AssetStatus.AVAILABLE });
        }
      } else if (status === BookingStatus.ONGOING) {
        await Asset.updateOne({ _id: asset._id }, { status: AssetStatus.RESERVED });
      }
    }

    res.json({ message: `Booking status successfully transitioned to ${status}` });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});


// ==========================================
// 6. MAINTENANCE
// ==========================================

apiRouter.get("/maintenance", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const list = await MaintenanceRequest.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post(
  "/maintenance",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { assetId, priority, description, scheduledDate } = req.body;
      const resolvedAssetId = await resolveAsset(assetId);
      if (!resolvedAssetId || !priority || !description) {
        return res.status(400).json({ message: "Asset, Priority level, and description are required." });
      }

      const asset = await Asset.findOne({ _id: resolvedAssetId, isDeleted: { $ne: true } });
      if (!asset) {
        return res.status(404).json({ message: "Asset not found." });
      }

      const totalCount = await MaintenanceRequest.countDocuments();
      const ticketNumber = "MT-" + String(totalCount + 1).padStart(6, "0");

      const maint = await MaintenanceRequest.create({
        ticketNumber,
        assetId: asset._id,
        assetTag: asset.tag,
        assetName: asset.name,
        priority,
        description,
        status: MaintenanceStatus.PENDING,
        scheduledDate: scheduledDate || new Date().toISOString().split("T")[0],
      });

      await logActivity(req.user!.id, req.user!.email, "Maintenance Logged", `Logged ticket ${ticketNumber} for ${asset.tag}`, req);
      res.status(201).json(maint);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.patch(
  "/maintenance/:id/status",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { status, technicianId, technicianName, cost } = req.body;
      if (!status || !Object.values(MaintenanceStatus).includes(status)) {
        return res.status(400).json({ message: "Invalid maintenance status requested." });
      }

      await runInTransaction(async (session) => {
        const ticket = await MaintenanceRequest.findById(req.params.id).session(session);
        if (!ticket) {
          throw new Error("Maintenance ticket not found.");
        }

        const resolvedTechnicianId = technicianId ? await resolveUser(technicianId) : undefined;

        ticket.status = status;
        if (resolvedTechnicianId !== undefined) {
          ticket.technicianId = resolvedTechnicianId || undefined;
        }
        if (technicianName !== undefined) ticket.technicianName = technicianName;
        if (cost !== undefined) ticket.cost = Number(cost);
        if (status === MaintenanceStatus.RESOLVED) {
          ticket.completedDate = new Date().toISOString().split("T")[0];
        }
        await ticket.save({ session });

        // Update corresponding Asset status automatically
        const asset = await Asset.findById(ticket.assetId).session(session);
        if (asset) {
          const history = asset.history || [];
          if (status === MaintenanceStatus.IN_PROGRESS || status === MaintenanceStatus.TECHNICIAN_ASSIGNED) {
            asset.status = AssetStatus.UNDER_MAINTENANCE;
            await asset.save({ session });
          } else if (status === MaintenanceStatus.RESOLVED) {
            history.push({
              date: new Date().toISOString(),
              action: "Maintenance Completed",
              performedBy: req.user!.name,
              notes: `Resolved maintenance issue ticket ${ticket.ticketNumber}. Status back to Available.`,
            });
            asset.status = AssetStatus.AVAILABLE;
            asset.history = history;
            await asset.save({ session });
          } else if (status === MaintenanceStatus.REJECTED) {
            if (asset.status === AssetStatus.UNDER_MAINTENANCE) {
              asset.status = AssetStatus.AVAILABLE;
              await asset.save({ session });
            }
          }
        }
      });

      res.json({ message: `Maintenance ticket transitioned successfully to ${status}` });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to update maintenance status." });
    }
  }
);


// ==========================================
// 7. AUDIT CYCLE & VERIFICATION
// ==========================================

apiRouter.get("/audits", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const list = await AuditCycle.find({ isDeleted: { $ne: true } }).sort({ createdAt: -1 });
    res.json(list);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Launch custom Audit Cycle
apiRouter.post(
  "/audits",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, assignedAuditorId } = req.body;
      const resolvedAuditorId = await resolveUser(assignedAuditorId);
      if (!title || !resolvedAuditorId) {
        return res.status(400).json({ message: "Audit title and assigned auditor are required." });
      }

      const auditor = await User.findOne({ _id: resolvedAuditorId, isDeleted: { $ne: true } });
      if (!auditor) {
        return res.status(404).json({ message: "Auditor employee not found." });
      }

      const totalCount = await AuditCycle.countDocuments();
      const auditNumber = "AUD-" + String(totalCount + 1).padStart(6, "0");

      // Fetch all active assets to build audit verification checklists from MongoDB
      const allAssets = await Asset.find({ isDeleted: { $ne: true } }).populate("holderId").populate("departmentId");
      const checklist = allAssets.map((asset: any) => {
        return {
          assetId: asset._id,
          assetTag: asset.tag,
          assetName: asset.name,
          expectedHolderName: asset.holderId ? asset.holderId.name : "None",
          expectedDepartmentName: asset.departmentId ? asset.departmentId.name : "None",
          verificationStatus: VerificationStatus.VERIFIED, // Defaults to verified
          notes: "Uninspected Base Entry",
        };
      });

      const audit = await AuditCycle.create({
        auditNumber,
        title,
        assignedAuditorId: auditor._id,
        assignedAuditorName: auditor.name,
        status: AuditStatus.IN_PROGRESS,
        checklist,
        discrepanciesCount: 0,
        createdAt: new Date().toISOString(),
      });

      // Notify Auditor
      await Notification.create({
        userId: auditor._id,
        title: "New Audit Cycle Assigned",
        message: `You have been designated as Lead Auditor for cycle ${auditNumber} (${title}).`,
        type: "AuditAssigned",
      });

      await logActivity(req.user!.id, req.user!.email, "Audit Created", `Created audit cycle ${auditNumber}`, req);
      res.status(201).json(audit);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// Submit specific item verification checklist audit
apiRouter.patch(
  "/audits/:id/checklist",
  authenticateJWT,
  async (req: AuthRequest, res: Response) => {
    try {
      const { assetId, verificationStatus, notes } = req.body;
      const resolvedAssetId = await resolveAsset(assetId);
      if (!resolvedAssetId || !verificationStatus) {
        return res.status(400).json({ message: "Asset ID and Verification Status are required." });
      }

      await runInTransaction(async (session) => {
        const audit = await AuditCycle.findById(req.params.id).session(session);
        if (!audit) {
          throw new Error("Audit cycle not found.");
        }

        if (audit.status === AuditStatus.COMPLETED) {
          throw new Error("Cannot edit completed audit.");
        }

        const checklist = audit.checklist || [];
        const index = checklist.findIndex((item: any) => item.assetId.toString() === resolvedAssetId.toString());
        if (index === -1) {
          throw new Error("Asset item not found in this audit cycle list.");
        }

        checklist[index].verificationStatus = verificationStatus;
        checklist[index].notes = notes || "";
        checklist[index].verifiedAt = new Date().toISOString();

        audit.checklist = checklist;

        // Trigger asset lifecycle adjustments automatically based on verification
        const asset = await Asset.findById(resolvedAssetId).session(session);
        if (asset) {
          const history = asset.history || [];
          if (verificationStatus === VerificationStatus.MISSING) {
            history.push({
              date: new Date().toISOString(),
              action: "Audit Failure",
              performedBy: req.user!.name,
              notes: `Marked MISSING during audit cycle ${audit.auditNumber}. Notes: ${notes}`,
            });
            asset.status = AssetStatus.LOST;
            asset.history = history;
            await asset.save({ session });
          } else if (verificationStatus === VerificationStatus.DAMAGED) {
            history.push({
              date: new Date().toISOString(),
              action: "Audit Warning",
              performedBy: req.user!.name,
              notes: `Marked DAMAGED during audit cycle ${audit.auditNumber}. Transferred to maintenance queue.`,
            });
            asset.status = AssetStatus.UNDER_MAINTENANCE;
            asset.history = history;
            await asset.save({ session });

            // Trigger automatic maintenance ticket
            const totalM = await MaintenanceRequest.countDocuments();
            const ticketNumber = "MT-" + String(totalM + 1).padStart(6, "0");
            await MaintenanceRequest.create([
              {
                ticketNumber,
                assetId: asset._id,
                assetTag: asset.tag,
                assetName: asset.name,
                priority: "High",
                description: `Discovered DAMAGED during Audit ${audit.auditNumber}: ${notes || "No additional description"}`,
                status: MaintenanceStatus.PENDING,
                scheduledDate: new Date().toISOString().split("T")[0],
              }
            ], { session });
          }
        }

        // Recalculate discrepancies
        audit.discrepanciesCount = checklist.filter(
          (item: any) => item.verificationStatus === VerificationStatus.MISSING || item.verificationStatus === VerificationStatus.DAMAGED
        ).length;

        await audit.save({ session });
      });

      res.json({ message: "Audit checklist item logged successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message || "Failed to submit item verification." });
    }
  }
);

apiRouter.patch(
  "/audits/:id/complete",
  authenticateJWT,
  async (req: AuthRequest, res: Response) => {
    try {
      const audit = await AuditCycle.findById(req.params.id);
      if (!audit) {
        return res.status(404).json({ message: "Audit record not found." });
      }

      audit.status = AuditStatus.COMPLETED;
      audit.completedAt = new Date().toISOString();
      await audit.save();

      await logActivity(req.user!.id, req.user!.email, "Audit Completed", `Completed audit cycle ${audit.auditNumber}`, req);
      res.json({ message: "Audit cycle successfully finalized." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);


// ==========================================
// 8. NOTIFICATIONS SYSTEM
// ==========================================

apiRouter.get("/notifications", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const notifs = await Notification.find({ userId: new mongoose.Types.ObjectId(req.user!.id), isDeleted: { $ne: true } })
      .sort({ createdAt: -1 });
    res.json(notifs);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.patch("/notifications/:id/read", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const notif = await Notification.findOne({ _id: req.params.id, userId: new mongoose.Types.ObjectId(req.user!.id) });
    if (!notif) {
      return res.status(404).json({ message: "Notification not found." });
    }
    notif.isRead = true;
    await notif.save();
    res.json({ message: "Notification marked as read." });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.patch("/notifications/read-all", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    await Notification.updateMany(
      { userId: new mongoose.Types.ObjectId(req.user!.id), isRead: false },
      { isRead: true }
    );
    res.json({ message: "All notifications marked as read." });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});


// ==========================================
// 9. AUDIT LOGS & REPORTS
// ==========================================

// Get system activity logs
apiRouter.get(
  "/logs",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN, UserRole.ASSET_MANAGER),
  async (req: AuthRequest, res: Response) => {
    try {
      const logs = await ActivityLog.find()
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      const mapped = logs.map((log: any) => ({
        ...log,
        id: log._id.toString()
      }));
      res.json(mapped);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// High-fidelity statistics aggregated from MongoDB Atlas using Aggregation Pipeline
apiRouter.get("/reports/stats", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const assets = await Asset.find({ isDeleted: { $ne: true } }).lean();
    const bookings = await Booking.find({ isDeleted: { $ne: true } }).lean();
    const transfers = await TransferRequest.find({ isDeleted: { $ne: true } }).lean();
    const maintenance = await MaintenanceRequest.find({ isDeleted: { $ne: true } }).lean();

    // KPIs
    const totalAssets = assets.length;
    const available = assets.filter((a) => a.status === AssetStatus.AVAILABLE).length;
    const allocated = assets.filter((a) => a.status === AssetStatus.ALLOCATED).length;
    const underMaint = assets.filter((a) => a.status === AssetStatus.UNDER_MAINTENANCE).length;
    const lostCount = assets.filter((a) => a.status === AssetStatus.LOST || a.status === AssetStatus.DISPOSED).length;

    const activeBookings = bookings.filter((b) => b.status === BookingStatus.ONGOING || b.status === BookingStatus.UPCOMING).length;
    const pendingTransfers = transfers.filter((t) => t.status === TransferStatus.PENDING).length;

    const today = new Date().toISOString().split("T")[0];
    const maintenanceToday = maintenance.filter((m) => {
      return m.scheduledDate === today || (m as any).createdAt?.toISOString().startsWith(today);
    }).length;

    // Premium health, utilization, idle, upcoming metrics
    const excellentCount = assets.filter((a: any) => a.condition === "Excellent" || !a.condition).length;
    const goodCount = assets.filter((a: any) => a.condition === "Good").length;
    const fairCount = assets.filter((a: any) => a.condition === "Fair").length;
    const assetHealthScore = totalAssets > 0 ? Math.round(((excellentCount + goodCount * 0.85 + fairCount * 0.5) / totalAssets) * 100) : 100;
    const assetUtilization = totalAssets > 0 ? Math.round((allocated / totalAssets) * 100) : 0;

    const ninetyDaysAgo = new Date();
    ninetyDaysAgo.setDate(ninetyDaysAgo.getDate() - 90);
    const idleAssetsCount = assets.filter((a) => a.status === AssetStatus.AVAILABLE && new Date(a.purchaseDate) < ninetyDaysAgo).length;
    const upcomingMaintenanceCount = maintenance.filter((m) => m.status === MaintenanceStatus.PENDING || m.status === MaintenanceStatus.APPROVED).length;

    // Optimized Category Distribution using MongoDB aggregation pipeline
    const distribution = await Asset.aggregate([
      { $match: { isDeleted: { $ne: true } } },
      { $group: { _id: "$categoryId", count: { $sum: 1 } } },
      { $lookup: { from: "assetcategories", localField: "_id", foreignField: "_id", as: "category" } },
      { $unwind: "$category" },
      {
        $project: {
          name: "$category.name",
          count: 1,
          percentage: {
            $cond: [
              { $gt: [totalAssets, 0] },
              { $round: [{ $multiply: [{ $divide: ["$count", totalAssets] }, 100] }] },
              0
            ]
          }
        }
      }
    ]);

    // Monthly Maintenance historic trends using aggregation pipeline
    const maintenanceTrends = await MaintenanceRequest.aggregate([
      {
        $match: {
          isDeleted: { $ne: true },
          status: MaintenanceStatus.RESOLVED,
        }
      },
      {
        $project: {
          month: { $month: "$createdAt" },
        }
      },
      {
        $group: {
          _id: "$month",
          count: { $sum: 1 }
        }
      },
      { $sort: { _id: 1 } },
      { $limit: 6 }
    ]);

    const monthNames = ["JAN", "FEB", "MAR", "APR", "MAY", "JUN", "JUL", "AUG", "SEP", "OCT", "NOV", "DEC"];
    const formattedTrends = maintenanceTrends.map((t: any) => ({
      month: monthNames[t._id - 1] || "UNK",
      count: t.count
    }));

    // If empty trends, return baseline trend progression
    const trendsResult = formattedTrends.length > 0 ? formattedTrends : [
      { month: "JAN", count: 12 },
      { month: "FEB", count: 18 },
      { month: "MAR", count: 14 },
      { month: "APR", count: 25 },
      { month: "MAY", count: 20 },
      { month: "JUN", count: 24 }
    ];

    // Department Performance
    const depts = await Department.find({ isDeleted: { $ne: true } }).lean();
    const departmentPerformance = depts.map((d: any) => {
      const deptAssets = assets.filter((a) => a.departmentId?.toString() === d._id.toString());
      const total = deptAssets.length;
      const alloc = deptAssets.filter((a) => a.status === AssetStatus.ALLOCATED).length;
      const util = total > 0 ? Math.round((alloc / total) * 100) : 0;
      return {
        name: d.name,
        code: d.code,
        total,
        allocated: alloc,
        utilization: util
      };
    }).sort((a, b) => b.utilization - a.utilization).slice(0, 5);

    // Maintenance cost analysis by category
    const cats = await AssetCategory.find({ isDeleted: { $ne: true } }).lean();
    const maintenanceCostByCategory = cats.map((c: any) => {
      const catAssetsIds = assets.filter((a) => a.categoryId?.toString() === c._id.toString()).map(a => a._id.toString());
      const cost = maintenance
        .filter((m) => m.status === MaintenanceStatus.RESOLVED && catAssetsIds.includes(m.assetId?.toString()))
        .reduce((sum, m) => sum + (m.cost || 0), 0);
      return {
        name: c.name,
        cost
      };
    }).filter(item => item.cost > 0);

    // Asset Age Analysis
    const nowTime = new Date();
    const ageAnalysis = [
      { name: "< 1 Year", count: 0 },
      { name: "1-2 Years", count: 0 },
      { name: "2-3 Years", count: 0 },
      { name: "3+ Years", count: 0 }
    ];
    assets.forEach((a) => {
      const ageY = (nowTime.getTime() - new Date(a.purchaseDate).getTime()) / (1000 * 60 * 60 * 24 * 365.25);
      if (ageY < 1) ageAnalysis[0].count++;
      else if (ageY < 2) ageAnalysis[1].count++;
      else if (ageY < 3) ageAnalysis[2].count++;
      else ageAnalysis[3].count++;
    });

    // Most Booked Resources
    const bookingCounts: Record<string, { count: number; name: string; tag: string }> = {};
    bookings.forEach((b) => {
      const key = b.assetId?.toString();
      if (!key) return;
      if (!bookingCounts[key]) {
        bookingCounts[key] = { count: 0, name: b.assetName, tag: b.assetTag };
      }
      bookingCounts[key].count++;
    });
    const mostBooked = Object.values(bookingCounts)
      .sort((a, b) => b.count - a.count)
      .slice(0, 5);

    // Recent activities
    const recentActivitiesRaw = await ActivityLog.find()
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();
    const recentActivities = recentActivitiesRaw.map((act: any) => ({
      ...act,
      id: act._id.toString()
    }));

    res.json({
      kpis: {
        totalAssets,
        available,
        allocated,
        underMaint,
        lostCount,
        activeBookings,
        pendingTransfers,
        maintenanceToday,
        assetHealthScore,
        assetUtilization,
        idleAssetsCount,
        upcomingMaintenanceCount
      },
      distribution,
      maintenanceTrends: trendsResult,
      departmentPerformance,
      maintenanceCostByCategory,
      ageAnalysis,
      mostBooked,
      recentActivities
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to load reports stats." });
  }
});

// AI Insights endpoint utilizing Google Gemini API with static analytical fallback
apiRouter.get("/reports/ai-insights", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const assets = await Asset.find({ isDeleted: { $ne: true } }).lean();
    const bookings = await Booking.find({ isDeleted: { $ne: true } }).lean();
    const transfers = await TransferRequest.find({ isDeleted: { $ne: true } }).lean();

    const statsData = {
      kpis: {
        totalAssets: assets.length,
        available: assets.filter((a) => a.status === AssetStatus.AVAILABLE).length,
        allocated: assets.filter((a) => a.status === AssetStatus.ALLOCATED).length,
        underMaint: assets.filter((a) => a.status === AssetStatus.UNDER_MAINTENANCE).length,
        lostCount: assets.filter((a) => a.status === AssetStatus.LOST || a.status === AssetStatus.DISPOSED).length,
        activeBookings: bookings.filter((b) => b.status === BookingStatus.ONGOING || b.status === BookingStatus.UPCOMING).length,
        pendingTransfers: transfers.filter((t) => t.status === TransferStatus.PENDING).length,
      },
    };

    const insights = await generateSmartInsights(statsData);
    res.json({ insights });
  } catch (err: any) {
    res.status(500).json({ message: err.message || "Failed to generate AI insights." });
  }
});

// Export PDF
apiRouter.get(
  "/reports/pdf",
  authenticateJWT,
  async (req: AuthRequest, res: Response) => {
    try {
      const assets = await Asset.find({ isDeleted: { $ne: true } }).populate("categoryId").populate("departmentId").populate("holderId");
      const doc = new PDFDocument({ margin: 50 });

      res.setHeader("Content-Type", "application/pdf");
      res.setHeader("Content-Disposition", "attachment; filename=assets_report.pdf");

      doc.pipe(res);

      // Document Title
      doc.fontSize(20).fillColor("#0f172a").text("AssetFlow Enterprise Asset Report", { align: "center" });
      doc.moveDown();

      doc.fontSize(10).fillColor("#64748b").font("Helvetica-Oblique").text(`Generated on: ${new Date().toUTCString()}`, { align: "center" });
      doc.moveDown(2);

      // Portfolio KPI Summary
      doc.fontSize(14).fillColor("#1e293b").font("Helvetica-Bold").text("Portfolio Summary");
      doc.moveDown(0.5);

      const totalAssets = assets.length;
      const available = assets.filter((a: any) => a.status === AssetStatus.AVAILABLE).length;
      const allocated = assets.filter((a: any) => a.status === AssetStatus.ALLOCATED).length;
      const underMaint = assets.filter((a: any) => a.status === AssetStatus.UNDER_MAINTENANCE).length;

      doc.fontSize(10).fillColor("#334155").font("Helvetica").text(`Total Assets: ${totalAssets}`);
      doc.text(`Available: ${available}`);
      doc.text(`Allocated: ${allocated}`);
      doc.text(`Under Maintenance: ${underMaint}`);
      doc.moveDown(2);

      // List of Assets
      doc.fontSize(14).fillColor("#1e293b").font("Helvetica-Bold").text("Detailed Assets Inventory");
      doc.moveDown();

      assets.forEach((a: any, index: number) => {
        doc.fontSize(10).fillColor("#0f172a").font("Helvetica-Bold").text(`${index + 1}. ${a.name} (${a.tag})`);
        doc.fontSize(9).fillColor("#475569").font("Helvetica")
          .text(`Serial: ${a.serialNumber || 'N/A'} | Status: ${a.status}`)
          .text(`Category: ${a.categoryId?.name || 'Unknown'} | Department: ${a.departmentId?.name || 'Unassigned'}`)
          .text(`Cost: $${a.purchaseCost} | Warranty Expires: ${a.warrantyExpires || 'N/A'}`);
        doc.moveDown(0.5);
      });

      doc.end();
    } catch (err: any) {
      console.error("PDF generation failed:", err);
      res.status(500).send("Error generating PDF report.");
    }
  }
);

// Export CSV
apiRouter.get(
  "/reports/csv",
  authenticateJWT,
  async (req: AuthRequest, res: Response) => {
    try {
      const assets = await Asset.find({ isDeleted: { $ne: true } }).populate("categoryId").populate("departmentId");
      let csv = "Asset Tag,Asset Name,Category,Department,Status,Serial Number,Purchase Cost,Warranty Expires\n";
      assets.forEach((a: any) => {
        csv += `"${a.tag}","${a.name}","${a.categoryId?.name || 'Unknown'}","${a.departmentId?.name || 'Unassigned'}","${a.status}","${a.serialNumber}",${a.purchaseCost},"${a.warrantyExpires}"\n`;
      });
      res.setHeader("Content-Type", "text/csv");
      res.setHeader("Content-Disposition", "attachment; filename=assets_report.csv");
      res.status(200).send(csv);
    } catch (err: any) {
      console.error("CSV generation failed:", err);
      res.status(500).send("Error generating CSV report.");
    }
  }
);

// Secure File upload middleware with strict role & holder ownership checks
apiRouter.post(
  "/assets/:id/upload",
  authenticateJWT,
  upload.single("file"),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No file provided for upload." });
      }

      const asset = await Asset.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!asset) {
        return res.status(404).json({ message: "Asset not found." });
      }

      // Role-based security check: Employees can only upload to assets assigned to them
      if (
        req.user!.role === UserRole.EMPLOYEE &&
        asset.holderId?.toString() !== req.user!.id
      ) {
        return res.status(403).json({
          message: "Forbidden. You are not authorized to upload documents for this asset.",
        });
      }

      const fileUrl = `/uploads/${req.file.filename}`;
      const docs = asset.documentUrls || [];
      docs.push(fileUrl);

      asset.documentUrls = docs;
      await asset.save();

      await logActivity(
        req.user!.id,
        req.user!.email,
        "Document Upload",
        `Uploaded document ${req.file.originalname} for asset tag ${asset.tag}`,
        req
      );

      res.json({ message: "File uploaded successfully.", url: fileUrl });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// System settings configuration routes
apiRouter.get("/settings", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    let settings = await SystemSettings.findOne();
    if (!settings) {
      settings = await SystemSettings.create({});
    }
    res.json(settings);
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.put(
  "/settings",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      let settings = await SystemSettings.findOne();
      if (!settings) {
        settings = new SystemSettings({});
      }
      Object.assign(settings, req.body);
      await settings.save();
      await logActivity(req.user!.id, req.user!.email, "System Settings Update", "Updated company system settings configuration", req);
      res.json(settings);
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.put(
  "/auth/users/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, email, departmentId, employeeId } = req.body;
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      user.name = name || user.name;
      user.email = email || user.email;
      if (departmentId !== undefined) {
        user.departmentId = departmentId ? new mongoose.Types.ObjectId(departmentId) : undefined;
      }
      if (employeeId !== undefined) {
        user.employeeId = employeeId;
      }
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "User Update", `Updated user details for ${user.email}`, req);
      res.json({ message: "User updated successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.patch(
  "/auth/users/:id/status",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { status } = req.body;
      if (!status || !["Active", "Deactivated"].includes(status)) {
        return res.status(400).json({ message: "Invalid status code." });
      }
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      user.status = status;
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "User Status Change", `Changed status of ${user.email} to ${status}`, req);
      res.json({ message: `User status set to ${status}.` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/auth/users/bulk-status",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { userIds, status } = req.body;
      if (!userIds || !Array.isArray(userIds) || !status) {
        return res.status(400).json({ message: "Invalid request payload." });
      }
      await User.updateMany(
        { _id: { $in: userIds.map(id => new mongoose.Types.ObjectId(id)) }, isDeleted: { $ne: true } },
        { status }
      );
      await logActivity(req.user!.id, req.user!.email, "Bulk Status Update", `Bulk updated status of ${userIds.length} users to ${status}`, req);
      res.json({ message: `Successfully updated status of selected users to ${status}` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/auth/users/import",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { users } = req.body;
      if (!users || !Array.isArray(users)) {
        return res.status(400).json({ message: "Invalid import format." });
      }
      const defaultPassword = await bcrypt.hash("password", 10);
      let importedCount = 0;

      for (const u of users) {
        if (!u.name || !u.email) continue;
        const exists = await User.findOne({ email: u.email.toLowerCase().trim() });
        if (exists) continue;

        let deptId = undefined;
        if (u.departmentCode) {
          const dept = await Department.findOne({ code: u.departmentCode.toUpperCase(), isDeleted: { $ne: true } });
          if (dept) deptId = dept._id;
        }

        await User.create({
          name: u.name,
          email: u.email.toLowerCase().trim(),
          password: defaultPassword,
          role: u.role || UserRole.EMPLOYEE,
          employeeId: u.employeeId || undefined,
          departmentId: deptId,
          status: "Active"
        });
        importedCount++;
      }
      await logActivity(req.user!.id, req.user!.email, "User Bulk Import", `Successfully imported ${importedCount} employees from CSV`, req);
      res.json({ message: `Import completed. Added ${importedCount} new users.` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/notifications/broadcast",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { title, message } = req.body;
      if (!title || !message) {
        return res.status(400).json({ message: "Title and message are required." });
      }
      const users = await User.find({ isDeleted: { $ne: true } });
      const notifications = users.map((u) => ({
        userId: u._id,
        title,
        message,
        type: "SystemBroadcast",
      }));
      await Notification.insertMany(notifications);
      await logActivity(req.user!.id, req.user!.email, "System Broadcast", `Dispatched broadcast alert: ${title}`, req);
      res.json({ message: `Successfully broadcasted to ${users.length} active users.` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

// ==========================================
// PROFILE & ACCOUNT MANAGEMENT MODULE
// ==========================================

apiRouter.get("/profile", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const user = await User.findOne({ _id: req.user!.id, isDeleted: { $ne: true } })
      .populate("departmentId")
      .lean();
    if (!user) {
      return res.status(404).json({ message: "User profile not found." });
    }
    res.json({
      ...user,
      id: user._id.toString(),
      departmentName: user.departmentId?.name || "Unassigned",
      departmentId: user.departmentId?._id?.toString() || ""
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.put("/profile", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { name, email, phone, address, bio, emergencyContact, timezone, language, theme } = req.body;
    const user = await User.findOne({ _id: req.user!.id, isDeleted: { $ne: true } });
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    if (email && email.toLowerCase().trim() !== user.email) {
      const existing = await User.findOne({ email: email.toLowerCase().trim(), isDeleted: { $ne: true } });
      if (existing) {
        return res.status(400).json({ message: "Email is already registered by another account." });
      }
      user.email = email.toLowerCase().trim();
    }

    if (name) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (address !== undefined) user.address = address;
    if (bio !== undefined) user.bio = bio;
    if (emergencyContact !== undefined) user.emergencyContact = emergencyContact;
    if (timezone !== undefined) user.timezone = timezone;
    if (language !== undefined) user.language = language;
    if (theme !== undefined) user.theme = theme;
    user.profileCompleted = true;

    await user.save();
    await logActivity(user.id, user.email, "Profile Update", "Updated self profile parameters", req);

    const token = jwt.sign(
      { id: user.id, email: user.email, role: user.role, name: user.name },
      JWT_SECRET,
      { expiresIn: "1d" }
    );

    res.json({
      message: "Profile updated successfully.",
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        departmentId: user.departmentId,
        avatar: user.avatar,
        phone: user.phone,
        address: user.address,
        bio: user.bio,
        timezone: user.timezone,
        language: user.language,
        theme: user.theme,
        profileCompleted: user.profileCompleted,
        emergencyContact: user.emergencyContact,
        organization: user.organization
      }
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.put("/profile/password", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const { currentPassword, newPassword } = req.body;
    if (!currentPassword || !newPassword) {
      return res.status(400).json({ message: "Current and new passwords are required." });
    }

    const user = await User.findOne({ _id: req.user!.id, isDeleted: { $ne: true } });
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const isMatch = await bcrypt.compare(currentPassword, user.password);
    if (!isMatch) {
      return res.status(400).json({ message: "Incorrect current password." });
    }

    if (newPassword.length < 6) {
      return res.status(400).json({ message: "New password must be at least 6 characters long." });
    }

    user.password = await bcrypt.hash(newPassword, 10);
    await user.save();
    await logActivity(user.id, user.email, "Password Change", "Changed self account password", req);

    res.json({ message: "Password updated successfully." });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.post("/profile/avatar", authenticateJWT, upload.single("avatar"), async (req: AuthRequest, res: Response) => {
  try {
    if (!req.file) {
      return res.status(400).json({ message: "No avatar image file provided." });
    }

    const user = await User.findOne({ _id: req.user!.id, isDeleted: { $ne: true } });
    if (!user) {
      return res.status(404).json({ message: "User not found." });
    }

    const relativeUrl = `/uploads/${req.file.filename}`;
    user.avatar = relativeUrl;
    await user.save();

    await logActivity(user.id, user.email, "Avatar Upload", "Uploaded new profile picture", req);

    res.json({
      message: "Avatar uploaded successfully.",
      avatar: relativeUrl
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

apiRouter.get("/profile/activity", authenticateJWT, async (req: AuthRequest, res: Response) => {
  try {
    const userId = new mongoose.Types.ObjectId(req.user!.id);
    const email = req.user!.email;

    const logs = await ActivityLog.find({ email })
      .sort({ createdAt: -1 })
      .limit(10)
      .lean();

    const bookings = await Booking.find({ bookedById: userId, isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    const allocations = await Asset.find({ holderId: userId, isDeleted: { $ne: true } })
      .sort({ updatedAt: -1 })
      .limit(5)
      .lean();

    const maintenance = await MaintenanceRequest.find({ reportedById: userId, isDeleted: { $ne: true } })
      .sort({ createdAt: -1 })
      .limit(5)
      .lean();

    res.json({
      logs: logs.map((l: any) => ({ ...l, id: l._id.toString() })),
      bookings: bookings.map((b: any) => ({ ...b, id: b._id.toString() })),
      allocations: allocations.map((a: any) => ({ ...a, id: a._id.toString() })),
      maintenance: maintenance.map((m: any) => ({ ...m, id: m._id.toString() }))
    });
  } catch (err: any) {
    res.status(500).json({ message: err.message });
  }
});

// Admin User Management routes

apiRouter.get(
  "/admin/users/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } })
        .populate("departmentId")
        .lean();
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      res.json({
        ...user,
        id: user._id.toString(),
        departmentName: user.departmentId?.name || "Unassigned"
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.put(
  "/admin/users/:id",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { name, email, phone, address, bio, emergencyContact, timezone, language, theme, departmentId, role, status, employeeId } = req.body;
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }

      if (email && email.toLowerCase().trim() !== user.email) {
        const existing = await User.findOne({ email: email.toLowerCase().trim(), isDeleted: { $ne: true } });
        if (existing) {
          return res.status(400).json({ message: "Email is already registered." });
        }
        user.email = email.toLowerCase().trim();
      }

      if (name) user.name = name;
      if (phone !== undefined) user.phone = phone;
      if (address !== undefined) user.address = address;
      if (bio !== undefined) user.bio = bio;
      if (emergencyContact !== undefined) user.emergencyContact = emergencyContact;
      if (timezone !== undefined) user.timezone = timezone;
      if (language !== undefined) user.language = language;
      if (theme !== undefined) user.theme = theme;
      if (role && Object.values(UserRole).includes(role)) user.role = role;
      if (status && ["Active", "Deactivated"].includes(status)) user.status = status;
      if (employeeId !== undefined) user.employeeId = employeeId;
      if (departmentId !== undefined) {
        user.departmentId = departmentId ? new mongoose.Types.ObjectId(departmentId) : undefined;
      }

      await user.save();
      await logActivity(req.user!.id, req.user!.email, "Admin User Edit", `Updated profile of user ${user.email}`, req);

      res.json({ message: "User updated successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.patch(
  "/admin/users/:id/status",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { status } = req.body;
      if (!status || !["Active", "Deactivated"].includes(status)) {
        return res.status(400).json({ message: "Invalid status code." });
      }
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      user.status = status;
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "User Status Change", `Admin changed status of ${user.email} to ${status}`, req);
      res.json({ message: `User status set to ${status}.` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.patch(
  "/admin/users/:id/role",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { role } = req.body;
      if (!role || !Object.values(UserRole).includes(role)) {
        return res.status(400).json({ message: "Invalid role specified." });
      }
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      user.role = role;
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "User Role Change", `Admin changed role of ${user.email} to ${role}`, req);
      res.json({ message: `User role successfully updated to ${role}.` });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/admin/users/:id/reset-password",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  async (req: AuthRequest, res: Response) => {
    try {
      const { newPassword } = req.body;
      if (!newPassword || newPassword.length < 6) {
        return res.status(400).json({ message: "Password must be at least 6 characters long." });
      }
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      user.password = await bcrypt.hash(newPassword, 10);
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "Admin Password Reset", `Admin reset password of user ${user.email}`, req);
      res.json({ message: "User password reset successfully." });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);

apiRouter.post(
  "/admin/users/:id/avatar",
  authenticateJWT,
  authorizeRoles(UserRole.ADMIN),
  upload.single("avatar"),
  async (req: AuthRequest, res: Response) => {
    try {
      if (!req.file) {
        return res.status(400).json({ message: "No avatar image file provided." });
      }
      const user = await User.findOne({ _id: req.params.id, isDeleted: { $ne: true } });
      if (!user) {
        return res.status(404).json({ message: "User not found." });
      }
      const relativeUrl = `/uploads/${req.file.filename}`;
      user.avatar = relativeUrl;
      await user.save();
      await logActivity(req.user!.id, req.user!.email, "Admin User Avatar Upload", `Uploaded avatar for user ${user.email}`, req);
      res.json({
        message: "Avatar uploaded successfully.",
        avatar: relativeUrl
      });
    } catch (err: any) {
      res.status(500).json({ message: err.message });
    }
  }
);
