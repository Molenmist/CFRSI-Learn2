import type { Metadata } from "next";
import "./globals.css";
import { Sidebar } from "@/components/sidebar";
import { Topbar } from "@/components/topbar";
export const metadata: Metadata = {
  title: "CFRSI Learn — Learn. Practice. Master.",
  description: "CFRSI Learn, the Center for Future Ready Skilling and Innovation by Dr. Reddy’s Foundation. A completely free place to learn programming, practice coding, build projects and prepare for developer careers."
};
export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><div className="min-h-screen md:flex"><Sidebar/><div className="min-w-0 flex-1"><Topbar/><main className="mx-auto max-w-[1440px] p-5 md:p-8">{children}</main></div></div></body></html>;
}