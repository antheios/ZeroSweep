import type { ReactNode } from "react";
import { DM_Sans } from "next/font/google";
import { AdminShell } from "@/components/admin/admin-shell";
import "./admin.css";

// The plane's text face (a soft geometric sans; admin.css reads the variable). It is declared here, not in the root layout,
// so the pages outside /admin do not download it.
const adminSans = DM_Sans({ subsets: ["latin"], weight: ["400", "500", "600"], variable: "--font-zs-sans", display: "swap" });

/**
 * Admin section layout: the plane's own frame (a sidebar from 1024 px up, a top bar and menu below that; see
 * components/admin/admin-shell.tsx) around the screens. The console's own sidebar steps aside on /admin
 * (components/Shell.tsx), so the plane fills the window. Dark by default and white in light mode, one blue accent;
 * the tokens live in ./admin.css.
 *
 * Seven screens in two groups. Queues and Workers share one screen (two tabs); the old /admin/platform/workers URL
 * keeps working and opens on the Workers tab.
 *
 * Text wraps with `text-pretty` throughout the plane (the property is inherited); headings opt into `text-balance`.
 */
export default function AdminLayout({ children }: { children: ReactNode }) {
  // `contents`: the wrapper only carries the font variable and takes no part in the layout
  return <div className={`${adminSans.variable} contents`}><AdminShell>{children}</AdminShell></div>;
}
