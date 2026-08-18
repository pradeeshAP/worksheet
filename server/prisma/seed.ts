/**
 * Real Ascending Software team — replaces the earlier fictional demo roster.
 * Personal details (phone, DOB, address, etc.) are placeholders until the
 * user supplies them; everything else (names, titles, reporting hierarchy,
 * permissions) reflects the real org structure as given.
 *
 * Every seeded account shares one password so the team can log in
 * immediately for UAT — see DEMO_PASSWORD below. This is explicitly a
 * pre-launch/UAT convenience, not a production posture: real per-person
 * passwords should replace it via the activation flow (or a forced reset)
 * before this goes live to anyone outside the founding team.
 */
import { PrismaClient } from "@prisma/client";
import * as argon2 from "argon2";

const prisma = new PrismaClient();

export const DEMO_PASSWORD = "Ascending@2026";

interface PermissionsShape {
  canViewOtherEmployees: boolean;
  canEditOwnWork: boolean;
  canDeleteOwnWork: boolean;
  canUploadAttachments: boolean;
  canComment: boolean;
  canManageEmployees: boolean;
  canReviewWork: boolean;
  canExportReports: boolean;
}

const EMPLOYEE_DEFAULT_PERMISSIONS: PermissionsShape = {
  canViewOtherEmployees: false,
  canEditOwnWork: true,
  canDeleteOwnWork: false,
  canUploadAttachments: true,
  canComment: true,
  canManageEmployees: false,
  canReviewWork: false,
  canExportReports: false,
};

const FULL_ADMIN_PERMISSIONS: PermissionsShape = {
  canViewOtherEmployees: true,
  canEditOwnWork: true,
  canDeleteOwnWork: true,
  canUploadAttachments: true,
  canComment: true,
  canManageEmployees: true,
  canReviewWork: true,
  canExportReports: true,
};

interface SeedEmployee {
  id: string;
  employeeId: string;
  name: string;
  email: string;
  department: string;
  designation: string;
  role: "SUPER_ADMIN" | "EMPLOYEE";
  reportingManagerId: string | null;
  permissions: PermissionsShape;
  workVisibilityScope: "self" | "team" | "custom" | "all";
  teamRole: "head" | "lead" | "member";
}

const TEAM_ID = "ascending_core";

const EMPLOYEES: SeedEmployee[] = [
  {
    id: "e_firstlin",
    employeeId: "ASC-0001",
    name: "Firstlin Joseph",
    email: "firstlin@ascendingsoftware.in",
    department: "Engineering",
    designation: "Chief Technology Officer",
    role: "SUPER_ADMIN",
    reportingManagerId: null,
    permissions: FULL_ADMIN_PERMISSIONS,
    workVisibilityScope: "all",
    teamRole: "head",
  },
  {
    id: "e_sivan",
    employeeId: "ASC-0002",
    name: "Sivan Tharmamoorthy",
    email: "sivan@ascendingsoftware.in",
    department: "Engineering",
    designation: "Technical Project Manager",
    role: "EMPLOYEE",
    reportingManagerId: "e_firstlin",
    permissions: FULL_ADMIN_PERMISSIONS,
    workVisibilityScope: "team",
    teamRole: "lead",
  },
  {
    id: "e_goldwin",
    employeeId: "ASC-0003",
    name: "Goldwin Samuel",
    email: "goldwin@ascendingsoftware.in",
    department: "Engineering",
    designation: "Tech Lead",
    role: "EMPLOYEE",
    reportingManagerId: "e_sivan",
    permissions: { ...EMPLOYEE_DEFAULT_PERMISSIONS, canReviewWork: true },
    workVisibilityScope: "self",
    teamRole: "member",
  },
  {
    id: "e_ramya",
    employeeId: "ASC-0004",
    name: "Ramya Deva Pitchai",
    email: "ramya@ascendingsoftware.in",
    department: "Design",
    designation: "UI/UX Lead",
    role: "EMPLOYEE",
    reportingManagerId: "e_sivan",
    permissions: { ...EMPLOYEE_DEFAULT_PERMISSIONS, canViewOtherEmployees: true, canReviewWork: true },
    workVisibilityScope: "team",
    teamRole: "member",
  },
  {
    id: "e_praisy",
    employeeId: "ASC-0005",
    name: "Praisy Onyx",
    email: "praisy@ascendingsoftware.in",
    department: "Product",
    designation: "Business Analyst",
    role: "EMPLOYEE",
    reportingManagerId: "e_ramya",
    permissions: EMPLOYEE_DEFAULT_PERMISSIONS,
    workVisibilityScope: "self",
    teamRole: "member",
  },
  {
    id: "e_pradeesh",
    employeeId: "ASC-0006",
    name: "Pradeesh A P",
    email: "pradeesh@ascendingsoftware.in",
    department: "Engineering",
    designation: "Junior Software Developer",
    role: "EMPLOYEE",
    reportingManagerId: "e_ramya",
    permissions: EMPLOYEE_DEFAULT_PERMISSIONS,
    workVisibilityScope: "self",
    teamRole: "member",
  },
  {
    id: "e_nikesh",
    employeeId: "ASC-0007",
    name: "Nikesh",
    email: "nikesh@ascendingsoftware.in",
    department: "Engineering",
    designation: "Junior Software Developer",
    role: "EMPLOYEE",
    reportingManagerId: "e_ramya",
    permissions: EMPLOYEE_DEFAULT_PERMISSIONS,
    workVisibilityScope: "self",
    teamRole: "member",
  },
];

async function main() {
  const passwordHash = await argon2.hash(DEMO_PASSWORD, { type: argon2.argon2id });

  // Pass 1: create every employee first, without a teamId — the Team row
  // below needs their ids for its own headId/leadId, so it can't exist yet.
  for (const e of EMPLOYEES) {
    await prisma.employee.create({
      data: {
        id: e.id,
        employeeId: e.employeeId,
        name: e.name,
        email: e.email,
        phone: "",
        department: e.department,
        designation: e.designation,
        role: e.role,
        joiningDate: new Date(),
        reportingManagerId: e.reportingManagerId,
        status: "active",
        location: "",
        permissions: { ...e.permissions },
        workVisibility: { scope: e.workVisibilityScope, employeeIds: [] },
        passwordHash,
        activatedAt: new Date(),
      },
    });
  }

  // Pass 2: now the team can reference real employee ids.
  await prisma.team.create({
    data: {
      id: TEAM_ID,
      name: "Ascending Core Team",
      code: "CORE",
      type: "product",
      color: "#6d5cff",
      description: "The founding product & engineering team at Ascending Software.",
      focus: "Building and shipping the Daily Work Management System.",
      headId: "e_firstlin",
      leadId: "e_firstlin",
    },
  });

  // Pass 3: attach every employee to the team, with their real teamRole.
  for (const e of EMPLOYEES) {
    await prisma.employee.update({
      where: { id: e.id },
      data: { teamId: TEAM_ID, teamRole: e.teamRole },
    });
  }

  console.log(`Seeded ${EMPLOYEES.length} employees and 1 team. Shared password: ${DEMO_PASSWORD}`);
}

main()
  .catch((err) => {
    console.error(err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
