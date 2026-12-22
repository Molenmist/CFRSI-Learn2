import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "LearnWeave — Learn with structure",
  description: "An AI-assisted learning platform connecting courses, practice and progress.",
  applicationName: "LearnWeave",
};

export const viewport: Viewport = {
  themeColor: "#16466b",
  width: "device-width",
  initialScale: 1,
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
