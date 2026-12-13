import type { Metadata, Viewport } from "next";
import "./globals.css";
import "./campus.css";
import "./hall.css";
import { TeamProvider } from "@/lib/store";
import { TeamPanels } from "@/components/team/panels";
import { Toaster } from "@/registry/new-york-v4/ui/sonner";

export const metadata: Metadata = {
  title: "黎安组队 · 校际组队大厅",
  description: "发现黎安校园搭子，约饭、自习、运动、拼车和周末出发。",
};

export const viewport: Viewport = { width: "device-width", initialScale: 1, viewportFit: "cover" };

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      className="h-full antialiased"
    >
      <body className="min-h-full flex flex-col">
        <TeamProvider>
          {children}
          <TeamPanels />
        </TeamProvider>
        <Toaster richColors position="top-center" />
      </body>
    </html>
  );
}
