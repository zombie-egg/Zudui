import type { Metadata } from "next";
import { Geist, Geist_Mono } from "next/font/google";
import "./globals.css";
import { TeamProvider } from "@/lib/store";
import { TeamPanels } from "@/components/team/panels";
import { Toaster } from "@/registry/new-york-v4/ui/sonner";

const geistSans = Geist({
  variable: "--font-geist-sans",
  subsets: ["latin"],
});

const geistMono = Geist_Mono({
  variable: "--font-geist-mono",
  subsets: ["latin"],
});

export const metadata: Metadata = {
  title: "组队大厅",
  description: "找到志同道合的搭子：语言、考研、运动、娱乐，一键匹配",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html
      lang="zh-CN"
      className={`${geistSans.variable} ${geistMono.variable} h-full antialiased`}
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
