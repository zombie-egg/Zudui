#!/usr/bin/env bash
# 服务器上构建并发布指定提交，由 GitHub Actions 以 deploy 用户身份调用：
#   build.sh <40 位 commit sha>
# GitHub 到服务器的上传很慢（约 13KB/s），所以改为服务器自己下载源码、用腾讯云 npm 镜像装依赖、本机构建
set -euo pipefail

SHA=${1:?用法: build.sh <commit sha>}
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "commit sha 格式不对" >&2; exit 1; }

REPO=zombie-egg/Zudui
ROOT=/opt/zudui
NODE_BIN=$(dirname "$(readlink -f /usr/local/bin/node)")
export PATH="$NODE_BIN:$PATH"
export NEXT_TELEMETRY_DISABLED=1
export NODE_OPTIONS=--max-old-space-size=2048

# 同一时间只跑一个构建
exec 9>"$ROOT/build.lock"
flock -n 9 || { echo "已有构建在进行" >&2; exit 1; }

WORK="$ROOT/build/$SHA"
rm -rf -- "$ROOT/build"
mkdir -p "$WORK"
find "$ROOT/incoming" -name '*.tar.gz' -mmin +30 -delete

echo "下载源码 $SHA"
curl -fsSL --retry 3 "https://codeload.github.com/$REPO/tar.gz/$SHA" | tar -xz -C "$WORK" --strip-components=1
cd "$WORK"

echo "安装依赖"
npm ci --no-audit --no-fund --registry=https://mirrors.cloud.tencent.com/npm/

echo "构建"
npm run build

cp -R public .next/standalone/
cp -R .next/static .next/standalone/.next/
OUT="$ROOT/incoming/release-$SHA.tar.gz"
tar -czf "$OUT" -C .next/standalone .

cd /
rm -rf -- "$ROOT/build"
exec "$ROOT/bin/release.sh" "$OUT"
