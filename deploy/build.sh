#!/usr/bin/env bash
# 服务器拉取 GitHub Actions 构建好的版本并发布，由 Actions 以 deploy 用户身份调用：
#   build.sh <40 位 commit sha> <压缩包 sha256>
# 为什么不直接上传：GitHub 到服务器的上传只有约 13KB/s；服务器 glibc 2.28 也跑不了 Next 的原生构建工具。
# 所以由 Actions 构建、挂到仓库的 deploy 预发布版本上，服务器下载（约 280KB/s）并校验 sha256 后发布。
set -euo pipefail

SHA=${1:?用法: build.sh <commit sha> <sha256>}
SUM=${2:?用法: build.sh <commit sha> <sha256>}
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "commit sha 格式不对" >&2; exit 1; }
[[ "$SUM" =~ ^[0-9a-f]{64}$ ]] || { echo "sha256 格式不对" >&2; exit 1; }

REPO=zombie-egg/Zudui
ROOT=/opt/zudui

exec 9>"$ROOT/build.lock"
flock -n 9 || { echo "已有发布在进行" >&2; exit 1; }

find "$ROOT/incoming" -name '*.tar.gz' -mmin +30 -delete
OUT="$ROOT/incoming/release-$SHA.tar.gz"
echo "下载构建产物 $SHA"
curl -fsSL --retry 3 --max-time 600 -o "$OUT" "https://github.com/$REPO/releases/download/deploy/release-$SHA.tar.gz"
echo "$SUM  $OUT" | sha256sum -c - || { rm -f "$OUT"; echo "sha256 校验失败，放弃发布" >&2; exit 1; }
exec "$ROOT/bin/release.sh" "$OUT"
