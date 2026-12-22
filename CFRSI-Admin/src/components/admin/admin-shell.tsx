"use client";

import Link from "next/link";
import Image from "next/image";
import { usePathname } from "next/navigation";
import { useState } from "react";
import {
  Bell,
  ClipboardCheck,
  FileText,
  FolderKanban,
  LayoutDashboard,
  Menu,
  ScrollText,
  Settings,
  ShieldAlert,
  Users,
  Award,
  GraduationCap,
  X,
} from "lucide-react";
import { can, type Permission } from "@/lib/permissions";
import { SignOutButton } from "@/components/auth/sign-out-button";

type NavItem = {
  href: string;
  label: string;
  icon: typeof Users;
  permission?: Permission;
};

const GROUPS: { label: string; items: NavItem[] }[] = [
  {
    label: "ADMINISTRATION",
    items: [
      {
        href: "/admin",
        label: "Overview",
        icon: LayoutDashboard,
        permission: "admin.access",
      },
      {
        href: "/admin/users",
        label: "Users",
        icon: Users,
        permission: "users.view",
      },
      {
        href: "/admin/content",
        label: "Content",
        icon: FolderKanban,
        permission: "content.manage",
      },
      {
        href: "/admin/moderation",
        label: "Moderation",
        icon: ShieldAlert,
        permission: "moderation.queue",
      },
      {
        href: "/admin/documents",
        label: "Document approvals",
        icon: FileText,
        permission: "documents.review",
      },
      {
        href: "/admin/certificates",
        label: "Certificates",
        icon: Award,
        permission: "certificates.manage",
      },
      {
        href: "/admin/audit",
        label: "Audit log",
        icon: ScrollText,
        permission: "audit.view",
      },
      {
        href: "/admin/settings",
        label: "Settings",
        icon: Settings,
        permission: "settings.view",
      },
    ],
  },
  {
    label: "INSTRUCTOR",
    items: [
      {
        href: "/instructor",
        label: "Instructor home",
        icon: GraduationCap,
        permission: "instructor.courses",
      },
      {
        href: "/instructor/approvals",
        label: "Enrollment approvals",
        icon: ClipboardCheck,
        permission: "enrollments.review",
      },
      {
        href: "/instructor/materials",
        label: "Upload materials",
        icon: FileText,
        permission: "documents.upload",
      },
      {
        href: "/instructor/content",
        label: "Course content",
        icon: FolderKanban,
        permission: "instructor.courses",
      },
      {
        href: "/projects/review",
        label: "Project reviews",
        icon: ClipboardCheck,
        permission: "projects.review",
      },
    ],
  },
  {
    label: "ACCOUNT",
    items: [{ href: "/notifications", label: "Notifications", icon: Bell }],
  },
];

/** Staff navigation. Links are filtered by the role's permissions; the server still enforces every permission on each page and API. */
export function AdminShell({
  role,
  name,
  learnUrl,
  children,
}: {
  role: string;
  name: string;
  learnUrl: string;
  children: React.ReactNode;
}) {
  const path = usePathname();
  const [open, setOpen] = useState(false);

  const groups = GROUPS.map((g) => ({
    ...g,
    items: g.items.filter((i) => !i.permission || can(role, i.permission)),
  })).filter((g) => g.items.length > 0);

  return (
    <div className="min-h-screen md:flex">
      <button
        aria-label="Toggle navigation"
        onClick={() => setOpen(!open)}
        className="fixed bottom-5 left-5 z-50 rounded-full bg-brand p-3 text-white shadow-lg md:hidden"
      >
        {open ? <X size={20} /> : <Menu size={20} />}
      </button>

      <aside
        className={`${open ? "translate-x-0" : "-translate-x-full"} fixed inset-y-0 left-0 z-40 w-64 overflow-y-auto border-r border-slate-200 bg-white p-5 transition-transform md:sticky md:top-0 md:h-screen md:translate-x-0`}
      >
        <Link
          href="/"
          onClick={() => setOpen(false)}
          aria-label="CFRSI Admin home"
          className="mb-6 block px-2"
        >
          <Image
            src="/images/cfrsi-logo.jpg"
            alt="CFRSI"
            width={615}
            height={210}
            priority
            className="h-auto w-36"
          />
          <strong className="mt-2 block text-lg tracking-tight text-navy">
            Admin
          </strong>
          <small className="block text-[10px] leading-tight text-slate-500">
            Staff console for CFRSI Learn
          </small>
        </Link>

        {groups.map((g) => (
          <div className="mb-6" key={g.label}>
            <p className="mb-2 px-3 text-[10px] font-bold tracking-[.18em] text-slate-400">
              {g.label}
            </p>

            <nav className="space-y-1">
              {g.items.map((item) => {
                const Icon = item.icon;

                const active =
                  path === item.href ||
                  (item.href !== "/admin" &&
                    item.href !== "/instructor" &&
                    path.startsWith(item.href + "/"));

                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    aria-current={active ? "page" : undefined}
                    className={`flex items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium ${
                      active
                        ? "bg-emerald-50 text-brand"
                        : "text-slate-600 hover:bg-slate-50"
                    }`}
                  >
                    <Icon size={17} />
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>
        ))}

        <a
          href={learnUrl}
          className="mt-2 block rounded-xl px-3 py-2.5 text-sm font-medium text-slate-600 hover:bg-slate-50"
        >
          Open learner app
        </a>
      </aside>

      <div className="min-w-0 flex-1">
        <header className="flex items-center justify-between gap-3 border-b border-slate-200 bg-white px-5 py-3 md:px-8">
          <p className="text-sm text-slate-600">
            Signed in as <strong className="text-slate-900">{name}</strong>{" "}
            <span className="ml-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600">
              {role.replace("_", " ")}
            </span>
          </p>

          <SignOutButton />
        </header>

        <main className="mx-auto max-w-[1440px] p-5 md:p-8">{children}</main>
      </div>
    </div>
  );
}
