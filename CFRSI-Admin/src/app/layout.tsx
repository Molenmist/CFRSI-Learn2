import type { Metadata } from "next";
import "./globals.css";
import { auth } from "@/auth";
import { AdminShell } from "@/components/admin/admin-shell";

export const metadata: Metadata = { title: "CFRSI Admin", description: "Staff console for CFRSI Learn: users, content, moderation, enrollments, documents and certificates." };
export const dynamic = "force-dynamic";

export default async function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  const session = await auth();
  const user = session?.user;
  const learnUrl = (process.env.LEARN_URL || "http://localhost:3000").replace(/\/+$/, "");
  return (
    <html lang="en">
      <body>
        {user?.id && user.role !== "STUDENT" ? (
          <AdminShell role={user.role} name={user.name || user.email || "Staff"} learnUrl={learnUrl}>{children}</AdminShell>
        ) : (
          <main className="mx-auto max-w-[1440px]">{children}</main>
        )}
      </body>
    </html>
  );
}
