import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { User, Department, AssetCategory, Asset, AssetAllocation, TransferRequest, Booking, MaintenanceRequest, AuditCycle, Notification, ActivityLog } from "./models";
import { connectDB } from "./db";
import { UserRole, AssetStatus, BookingStatus, MaintenanceStatus, AuditStatus, VerificationStatus, TransferStatus } from "./types";

export async function seedDatabase() {
  await connectDB();

  // Force seed if we have less than 10 users (original simple seed)
  const userCount = await User.countDocuments();
  if (userCount > 10) {
    console.log("Database already seeded with enterprise data. Skipping seeder.");
    return;
  }

  console.log("Seeding Premium Enterprise Dataset...");

  // 1. Clean existing collections to ensure absolute consistency
  await Promise.all([
    User.deleteMany({}),
    Department.deleteMany({}),
    AssetCategory.deleteMany({}),
    Asset.deleteMany({}),
    AssetAllocation.deleteMany({}),
    TransferRequest.deleteMany({}),
    Booking.deleteMany({}),
    MaintenanceRequest.deleteMany({}),
    AuditCycle.deleteMany({}),
    Notification.deleteMany({}),
    ActivityLog.deleteMany({})
  ]);

  const hashedPassword = await bcrypt.hash("password", 10);

  // 2. Define Departments
  const deptData = [
    { name: "Information Technology", code: "IT", budget: 650000, location: "Bangalore HQ - Floor 4" },
    { name: "Human Resources", code: "HR", budget: 140000, location: "Bangalore HQ - Floor 2" },
    { name: "Finance", code: "FIN", budget: 320000, location: "Bangalore HQ - Floor 3" },
    { name: "Operations", code: "OPS", budget: 450000, location: "Mumbai Hub - Wing A" },
    { name: "Research & Development", code: "RND", budget: 800000, location: "Pune Tech Park" },
    { name: "Sales", code: "SAL", budget: 280000, location: "Delhi Regional Office" },
    { name: "Marketing", code: "MKT", budget: 190000, location: "Mumbai Hub - Wing B" },
    { name: "Administration", code: "ADM", budget: 110000, location: "Bangalore HQ - Floor 1" },
    { name: "Facilities", code: "FAC", budget: 150000, location: "Chennai Operations Center" },
    { name: "Legal", code: "LGL", budget: 95000, location: "Bangalore HQ - Floor 5" },
    { name: "Quality Assurance", code: "QA", budget: 210000, location: "Hyderabad QA Lab" }
  ];

  // 3. Indian Employee Names List
  const indianNames = [
    "Aarav Sharma", "Vihaan Patel", "Aditya Verma", "Arjun Rao", "Kabir Gupta",
    "Ishaan Malhotra", "Sai Reddy", "Rohit Nair", "Anand Joshi", "Krishna Kumar",
    "Priya Sharma", "Ananya Patel", "Diya Verma", "Sai Nair", "Aanya Rao",
    "Riya Gupta", "Kiara Malhotra", "Ishani Joshi", "Neha Reddy", "Kavya Kumar",
    "Rohan Mehta", "Dev Shah", "Siddharth Roy", "Kunal Sen", "Nikhil Bose",
    "Manish Das", "Varun Chawla", "Amit Mishra", "Sanjay Tiwari", "Rajeev Kapoor",
    "Meera Sen", "Ritu Das", "Nisha Chawla", "Pooja Roy", "Shreya Bose",
    "Sneha Mehta", "Divya Shah", "Aditi Mishra", "Tanvi Tiwari", "Preeti Kapoor",
    "Sameer Saxena", "Vicky Singhal", "Harish Goel", "Vikrant Bansal", "Tarun Agarwal",
    "Sandeep Jindal", "Rajiv Mittal", "Alok Garg", "Manish Gupta", "Pranav Shah",
    "Neeta Saxena", "Aarti Singhal", "Kiran Goel", "Sunita Bansal", "Shalini Agarwal"
  ];

  // 4. Create master user lists
  const usersToCreate: any[] = [];

  // Seed existing default admin so login works
  usersToCreate.push({
    name: "Alexander Pierce",
    email: "aadupatil30@gmail.com",
    password: hashedPassword,
    role: UserRole.ADMIN,
    employeeId: "EMP-1000",
    createdAt: new Date(Date.now() - 180 * 24 * 60 * 60 * 1000).toISOString()
  });

  // Assign roles: 2 Admins, 4 Asset Managers, 11 Department Heads, the rest Employees
  indianNames.forEach((name, idx) => {
    let role = UserRole.EMPLOYEE;
    if (idx < 2) {
      role = UserRole.ADMIN;
    } else if (idx < 6) {
      role = UserRole.ASSET_MANAGER;
    } else if (idx < 17) {
      role = UserRole.DEPARTMENT_HEAD;
    }

    const nameParts = name.toLowerCase().split(" ");
    const email = `${nameParts[0]}.${nameParts[1]}@company.com`;
    const empNum = 1001 + idx;

    usersToCreate.push({
      name,
      email,
      password: hashedPassword,
      role,
      employeeId: `EMP-${empNum}`,
      createdAt: new Date(Date.now() - (150 - idx) * 24 * 60 * 60 * 1000).toISOString()
    });
  });

  const createdUsers = await User.insertMany(usersToCreate);

  // 5. Create Departments
  const deptMap: Record<string, any> = {};
  const deptsToCreate: any[] = [];
  const deptHeads = createdUsers.filter(u => u.role === UserRole.DEPARTMENT_HEAD);

  for (let i = 0; i < deptData.length; i++) {
    const d = deptData[i];
    const head = deptHeads[i % deptHeads.length];
    deptsToCreate.push({
      ...d,
      managerId: head._id,
      managerName: head.name,
      status: "Active"
    });
  }

  const createdDepts = await Department.insertMany(deptsToCreate);
  createdDepts.forEach(d => {
    deptMap[d.code] = d;
  });

  // Map users to departments uniformly
  for (let i = 0; i < createdUsers.length; i++) {
    const u = createdUsers[i];
    const dept = createdDepts[i % createdDepts.length];
    await User.updateOne({ _id: u._id }, { departmentId: dept._id });
    u.departmentId = dept._id; // Keep in memory
  }

  // 6. Create Asset Categories
  const categoryData = [
    { name: "Computing", code: "COMP", type: "Hardware" },
    { name: "Peripherals", code: "PERI", type: "Hardware" },
    { name: "Media Gear", code: "MEDI", type: "Hardware" },
    { name: "Network Infrastructure", code: "NET", type: "Hardware" },
    { name: "Office Furniture", code: "FURN", type: "Office" },
    { name: "Software Licenses", code: "SW", type: "Software" },
    { name: "Mobile Devices", code: "MOB", type: "Hardware" },
    { name: "Facilities Equipment", code: "FAC", type: "Other" }
  ];
  const createdCats = await AssetCategory.insertMany(categoryData);

  // 7. Generate 220+ distinct assets
  const assetSpecs = [
    { model: 'MacBook Pro 16" M3 Pro', categoryCode: "COMP", cost: 2499 },
    { model: "Dell Latitude 7440", categoryCode: "COMP", cost: 1299 },
    { model: "HP EliteBook 840 G10", categoryCode: "COMP", cost: 1399 },
    { model: "Lenovo ThinkPad T14s", categoryCode: "COMP", cost: 1199 },
    { model: 'Dell UltraSharp 32" 4K Monitor', categoryCode: "PERI", cost: 799 },
    { model: 'LG UltraFine 27" Monitor', categoryCode: "PERI", cost: 499 },
    { model: "Logitech MX Master 3S Mouse", categoryCode: "PERI", cost: 99 },
    { model: "Keychron K6 Mechanical Keyboard", categoryCode: "PERI", cost: 89 },
    { model: "HP LaserJet Enterprise Printer", categoryCode: "PERI", cost: 450 },
    { model: "Sony Alpha 7 IV Camera", categoryCode: "MEDI", cost: 2499 },
    { model: "Canon EOS R6 Mark II", categoryCode: "MEDI", cost: 2299 },
    { model: "Sennheiser Accentum Headphones", categoryCode: "MEDI", cost: 179 },
    { model: "Cisco Catalyst 9300 Switch", categoryCode: "NET", cost: 3500 },
    { model: "Ubiquiti UniFi Dream Machine", categoryCode: "NET", cost: 499 },
    { model: "Herman Miller Aeron Ergonomic Chair", categoryCode: "FURN", cost: 1450 },
    { model: "Steelcase Gesture Task Chair", categoryCode: "FURN", cost: 1200 },
    { model: "Height-Adjustable Standing Desk", categoryCode: "FURN", cost: 550 },
    { model: "iPhone 15 Pro Max 256GB", categoryCode: "MOB", cost: 1199 },
    { model: "Samsung Galaxy S24 Ultra", categoryCode: "MOB", cost: 1299 },
    { model: "iPad Pro 12.9 M2", categoryCode: "MOB", cost: 1099 },
    { model: "Adobe Creative Cloud Pro (1 Yr)", categoryCode: "SW", cost: 599 },
    { model: "Microsoft 365 E5 License (1 Yr)", categoryCode: "SW", cost: 420 },
    { model: "APC Smart-UPS 1500VA", categoryCode: "FAC", cost: 650 },
    { model: "Server Cabinet 42U Enclosure", categoryCode: "FAC", cost: 1200 }
  ];

  const assetsToInsert: any[] = [];
  const baseDate = new Date();

  for (let i = 1; i <= 225; i++) {
    const spec = assetSpecs[i % assetSpecs.length];
    const cat = createdCats.find(c => c.code === spec.categoryCode)!;
    
    // Distribute departments
    const dept = createdDepts[i % createdDepts.length];
    
    // Lifecycles distribution: 140 Available, 65 Allocated, 10 Reserved, 7 Under Maintenance, 3 Lost
    let status = AssetStatus.AVAILABLE;
    if (i <= 65) {
      status = AssetStatus.ALLOCATED;
    } else if (i <= 75) {
      status = AssetStatus.RESERVED;
    } else if (i <= 82) {
      status = AssetStatus.UNDER_MAINTENANCE;
    } else if (i <= 85) {
      status = AssetStatus.LOST;
    }

    // Condition distribution: Excellent, Good, Fair, Damaged, Broken
    let condition = "Excellent";
    if (i % 7 === 0) condition = "Good";
    else if (i % 13 === 0) condition = "Fair";
    else if (i % 25 === 0) condition = "Damaged";
    else if (i % 45 === 0) condition = "Broken";

    const tag = "AF-" + String(i).padStart(6, "0");
    const serial = `SN-${spec.categoryCode}-${100000 + i}-${Math.random().toString(36).substring(2, 5).toUpperCase()}`;
    
    // Purchase date over last 2 years
    const daysAgo = Math.floor(Math.random() * 700) + 30;
    const purchase = new Date(baseDate.getTime() - daysAgo * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const warranty = new Date(new Date(purchase).getTime() + 3 * 365 * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    assetsToInsert.push({
      tag,
      name: spec.model,
      categoryId: cat._id,
      departmentId: dept._id,
      status,
      condition,
      serialNumber: serial,
      purchaseDate: purchase,
      purchaseCost: spec.cost,
      warrantyExpires: warranty,
      photoUrl: "",
      documentUrls: [],
      history: [
        {
          date: new Date(new Date(purchase).getTime() + 2 * 60 * 60 * 1000).toISOString(),
          action: "Asset Registered",
          performedBy: "Alexander Pierce",
          notes: `Successfully registered asset ${spec.model} in workspace database.`
        }
      ],
      createdAt: new Date(purchase).toISOString()
    });
  }

  const createdAssets = await Asset.insertMany(assetsToInsert);

  // Assign holderIds to Allocated assets
  const employees = createdUsers.filter(u => u.role === UserRole.EMPLOYEE || u.role === UserRole.DEPARTMENT_HEAD);
  
  for (let i = 0; i < createdAssets.length; i++) {
    const a = createdAssets[i];
    if (a.status === AssetStatus.ALLOCATED) {
      // Find employee in matching department
      let possibleHolders = employees.filter(e => e.departmentId.toString() === a.departmentId.toString());
      if (possibleHolders.length === 0) possibleHolders = employees;
      
      const holder = possibleHolders[i % possibleHolders.length];
      
      await Asset.updateOne(
        { _id: a._id },
        { 
          holderId: holder._id,
          $push: {
            history: {
              date: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
              action: "Allocated",
              performedBy: "Alexander Pierce",
              notes: `Assigned usage holding directly to ${holder.name} (${holder.employeeId}).`
            }
          }
        }
      );
      
      // Seed an active allocation record
      const allocator = createdUsers.find(u => u.role === UserRole.ADMIN || u.role === UserRole.ASSET_MANAGER)!;
      await AssetAllocation.create({
        assetId: a._id,
        assetTag: a.tag,
        assetName: a.name,
        assignedToId: holder._id,
        assignedToName: holder.name,
        assignedById: allocator._id,
        assignedByName: allocator.name,
        departmentId: a.departmentId,
        conditionCheck: a.condition || "Excellent",
        expectedReturnDate: new Date(Date.now() + 180 * 24 * 60 * 60 * 1000).toISOString().split("T")[0],
        status: "Active",
        createdBy: allocator._id,
        createdAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString()
      });
    }
  }

  // 8. Generate historical completed allocations
  const pastAllocators = createdUsers.filter(u => u.role === UserRole.ASSET_MANAGER);
  for (let i = 0; i < 45; i++) {
    const asset = createdAssets[i % createdAssets.length];
    const emp = employees[i % employees.length];
    const allocator = pastAllocators[i % pastAllocators.length] || createdUsers[0];
    
    const daysAgo = 120 - i;
    const start = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().split("T")[0];
    const end = new Date(Date.now() - (daysAgo - 45) * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    await AssetAllocation.create({
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      assignedToId: emp._id,
      assignedToName: emp.name,
      assignedById: allocator._id,
      assignedByName: allocator.name,
      departmentId: emp.departmentId || asset.departmentId,
      conditionCheck: "Good",
      expectedReturnDate: end,
      returnedDate: end,
      status: "Returned",
      createdBy: allocator._id,
      createdAt: new Date(start).toISOString()
    });
  }

  // 9. Generate Transfer requests
  for (let i = 0; i < 15; i++) {
    const asset = createdAssets[(i * 7) % createdAssets.length];
    const requester = employees[i % employees.length];
    const toDept = createdDepts[(i + 2) % createdDepts.length];
    const fromDept = createdDepts.find(d => d._id.toString() === asset.departmentId.toString()) || createdDepts[0];

    let status = TransferStatus.PENDING;
    if (i < 8) status = TransferStatus.APPROVED;
    else if (i < 12) status = TransferStatus.REJECTED;

    const request = await TransferRequest.create({
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      requestedById: requester._id,
      requestedByName: requester.name,
      fromDepartmentId: asset.departmentId,
      fromDepartmentName: fromDept.name,
      toDepartmentId: toDept._id,
      toDepartmentName: toDept.name,
      reason: `Resource redistribution to support expansion in department ${toDept.name}.`,
      status,
      createdAt: new Date(Date.now() - (45 - i) * 24 * 60 * 60 * 1000).toISOString()
    });

    if (status === TransferStatus.APPROVED) {
      await Asset.updateOne(
        { _id: asset._id },
        { 
          departmentId: toDept._id,
          $push: {
            history: {
              date: request.createdAt,
              action: "Department Relocated",
              performedBy: "Alexander Pierce",
              notes: `Transferred department assignment from ${fromDept.name} to ${toDept.name}.`
            }
          }
        }
      );
    }
  }

  // 10. Generate Maintenance requests
  for (let i = 1; i <= 30; i++) {
    const asset = createdAssets[(i * 3) % createdAssets.length];
    let priority = "Medium";
    if (i % 5 === 0) priority = "Urgent";
    else if (i % 3 === 0) priority = "High";
    else if (i % 11 === 0) priority = "Low";

    let status = MaintenanceStatus.RESOLVED;
    if (i === 28) status = MaintenanceStatus.IN_PROGRESS;
    else if (i === 29) status = MaintenanceStatus.TECHNICIAN_ASSIGNED;
    else if (i === 30) status = MaintenanceStatus.PENDING;

    const daysAgo = 90 - i * 2.5;
    const sched = new Date(Date.now() - daysAgo * 24 * 60 * 60 * 1000).toISOString().split("T")[0];

    const maint = await MaintenanceRequest.create({
      ticketNumber: "MT-" + String(100000 + i),
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      priority,
      description: `Hardware diagnostic sweep. User reported performance degradation.`,
      status,
      scheduledDate: sched,
      completedDate: status === MaintenanceStatus.RESOLVED ? new Date(new Date(sched).getTime() + 3 * 24 * 60 * 60 * 1000).toISOString().split("T")[0] : undefined,
      technicianName: i % 2 === 0 ? "Global Tech Support Ltd" : "Prashant Kumar (Field Tech)",
      cost: status === MaintenanceStatus.RESOLVED ? (i % 5 === 0 ? 350 : 120) : 0,
      createdAt: new Date(Date.now() - (daysAgo + 2) * 24 * 60 * 60 * 1000).toISOString()
    });

    if (status === MaintenanceStatus.RESOLVED) {
      await Asset.updateOne(
        { _id: asset._id },
        { 
          $push: {
            history: {
              date: new Date(maint.completedDate!).toISOString(),
              action: "Maintenance Completed",
              performedBy: "Alexander Pierce",
              notes: `Resolved diagnostics issue ticket ${maint.ticketNumber}. Final charge: $${maint.cost}.`
            }
          }
        }
      );
    }
  }

  // 11. Generate Bookings
  for (let i = 1; i <= 25; i++) {
    const asset = createdAssets[(i * 9) % createdAssets.length];
    const user = employees[i % employees.length];
    
    let status = BookingStatus.COMPLETED;
    let daysDiff = -30 + i;
    if (i > 20) {
      status = BookingStatus.UPCOMING;
      daysDiff = i - 20;
    } else if (i === 20) {
      status = BookingStatus.ONGOING;
      daysDiff = 0;
    }

    const startStr = new Date(Date.now() + daysDiff * 24 * 60 * 60 * 1000 + 4 * 60 * 60 * 1000).toISOString();
    const endStr = new Date(Date.now() + daysDiff * 24 * 60 * 60 * 1000 + 8 * 60 * 60 * 1000).toISOString();

    await Booking.create({
      assetId: asset._id,
      assetTag: asset.tag,
      assetName: asset.name,
      bookedById: user._id,
      bookedByName: user.name,
      startDate: startStr,
      endDate: endStr,
      purpose: i % 2 === 0 ? "Client Boardroom Presentation" : "Offsite Engineering Testing",
      status,
      createdAt: new Date(Date.now() - 40 * 24 * 60 * 60 * 1000).toISOString()
    });
  }

  // 12. Generate Audit cycles
  const auditors = createdUsers.filter(u => u.role === UserRole.ASSET_MANAGER);
  
  // Audit 1: Completed
  const auditAssets1 = createdAssets.slice(0, 50);
  const checklist1 = auditAssets1.map(a => ({
    assetId: a._id,
    assetTag: a.tag,
    assetName: a.name,
    expectedHolderName: "None",
    expectedDepartmentName: "Information Technology",
    verificationStatus: VerificationStatus.VERIFIED,
    notes: "Inspected and confirmed in vault location.",
    verifiedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString()
  }));

  await AuditCycle.create({
    auditNumber: "AUD-000001",
    title: "Q1 Computing Devices Security Audit",
    assignedAuditorId: auditors[0]._id,
    assignedAuditorName: auditors[0].name,
    status: AuditStatus.COMPLETED,
    checklist: checklist1,
    discrepanciesCount: 0,
    completedAt: new Date(Date.now() - 59 * 24 * 60 * 60 * 1000).toISOString(),
    createdAt: new Date(Date.now() - 65 * 24 * 60 * 60 * 1000).toISOString()
  });

  // Audit 2: In Progress
  const auditAssets2 = createdAssets.slice(50, 100);
  const checklist2 = auditAssets2.map((a, idx) => {
    let verificationStatus = VerificationStatus.VERIFIED;
    let notes = "Verified physically at desk.";
    if (idx === 12) {
      verificationStatus = VerificationStatus.MISSING;
      notes = "Item not present at allocated office workstation.";
    } else if (idx === 24) {
      verificationStatus = VerificationStatus.DAMAGED;
      notes = "Device screen is cracked. Issued urgent replacement.";
    }

    return {
      assetId: a._id,
      assetTag: a.tag,
      assetName: a.name,
      expectedHolderName: "None",
      expectedDepartmentName: "Human Resources",
      verificationStatus,
      notes,
      verifiedAt: idx < 35 ? new Date(Date.now() - 2 * 24 * 60 * 60 * 1000).toISOString() : undefined
    };
  });

  await AuditCycle.create({
    auditNumber: "AUD-000002",
    title: "Q2 Operations Assets Verification Review",
    assignedAuditorId: (auditors[1] || auditors[0])._id,
    assignedAuditorName: (auditors[1] || auditors[0]).name,
    status: AuditStatus.IN_PROGRESS,
    checklist: checklist2,
    discrepanciesCount: 2,
    createdAt: new Date(Date.now() - 5 * 24 * 60 * 60 * 1000).toISOString()
  });

  // 13. Generate system notifications
  const primaryAdmin = createdUsers.find(u => u.role === UserRole.ADMIN)!;
  await Notification.create([
    {
      userId: primaryAdmin._id,
      title: "New Transfer Request",
      message: `${employees[0].name} requested transfer of Dell Monitor to department HR.`,
      type: "OverdueReturn",
      isRead: false,
      createdAt: new Date().toISOString()
    },
    {
      userId: primaryAdmin._id,
      title: "Maintenance Alert",
      message: "Diagnostics ticket issued for Server Rack 42U (Damaged cooling fan).",
      type: "MaintenanceApproved",
      isRead: false,
      createdAt: new Date(Date.now() - 4 * 60 * 60 * 1000).toISOString()
    },
    {
      userId: primaryAdmin._id,
      title: "Audit Overdue Warning",
      message: "Audit Cycle AUD-000002 has 15 pending uninspected checklist devices.",
      type: "OverdueReturn",
      isRead: true,
      createdAt: new Date(Date.now() - 24 * 60 * 60 * 1000).toISOString()
    }
  ]);

  // 14. Activity Logs
  const logData = [
    { action: "Admin promoted department", details: "Alexander Pierce created Finance department with code FIN." },
    { action: "Allocated Asset", details: "Asset tag AF-000012 allocated directly to Priya Sharma." },
    { action: "Asset Relocation Approved", details: "Transfer request for HP EliteBook to HR department approved by Alexander Pierce." },
    { action: "Compliance Audit Completed", details: "Audit cycle AUD-000001 finalized with 0 discrepancies." },
    { action: "Maintenance Closed", details: "Diagnostics ticket MT-100005 marked resolved (Total resolution cost: $120)." },
    { action: "Resource Calendar Booking", details: "Sony Camera reserved from 2026-07-12 to 2026-07-13 by Aarav Sharma." }
  ];

  for (let i = 0; i < 120; i++) {
    const log = logData[i % logData.length];
    const user = createdUsers[i % createdUsers.length];
    await ActivityLog.create({
      userId: user._id,
      email: user.email,
      action: log.action,
      details: log.details,
      ip: `192.168.1.${10 + (i % 50)}`,
      createdAt: new Date(Date.now() - (90 - i * 0.7) * 24 * 60 * 60 * 1000)
    });
  }

  console.log("Database seeded successfully with Premium Enterprise Dataset.");
}
