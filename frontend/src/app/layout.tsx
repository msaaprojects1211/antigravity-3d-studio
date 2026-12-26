import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "Antigravity 3D Studio — Hybrid Local & Colab T4 Render Farm",
  description:
    "Self-hosted dark-mode 3D studio for Blender, SketchUp, 3ds Max & V-Ray with PBR texture studio and free Google Colab GPU offloading.",
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en" className="dark">
      <body className="font-sans studio-bg text-[#EEF2F8] antialiased">{children}</body>
    </html>
  );
}
