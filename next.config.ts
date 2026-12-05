import type { NextConfig } from "next";

const isWindows = process.platform === "win32";
if (isWindows && process.env.NODE_ENV === "production") {
  // 让本地构建工作进程串行写入静态目录，避免 Windows 沙箱的 mkdir 竞争。
  process.env.UV_THREADPOOL_SIZE ??= "1";
}

const nextConfig: NextConfig = {
  /* config options here */
  devIndicators: false,
  // Linux 交付继续生成 standalone。Windows 本地构建使用标准输出，避免目录联接。
  output: isWindows ? undefined : "standalone",
  serverExternalPackages: isWindows ? [] : ["nodemailer"],
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
