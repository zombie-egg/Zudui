#!/usr/bin/env bash
# 服务器上的发布脚本，由 GitHub Actions 以 deploy 用户身份调用：
#   release.sh /opt/zudui/incoming/<名字>.tar.gz
# 解压到新的 releases 目录 → 切换 current 软链接 → 重启服务 → 健康检查，失败自动回滚到上一个版本
set -euo pipefail

ROOT=/opt/zudui
TARBALL=${1:?用法: release.sh <tar.gz>}
case "$TARBALL" in
  "$ROOT"/incoming/*.tar.gz) ;;
  *) echo "只接受 $ROOT/incoming 下的压缩包" >&2; exit 1 ;;
esac

NAME=$(date +%Y%m%d%H%M%S)
DEST="$ROOT/releases/$NAME"
mkdir -p "$DEST"
tar -xzf "$TARBALL" -C "$DEST"
rm -f "$TARBALL"

PREV=$(readlink -f "$ROOT/current" 2>/dev/null || true)
ln -sfn "$DEST" "$ROOT/current.tmp"
mv -Tf "$ROOT/current.tmp" "$ROOT/current"
sudo /usr/bin/systemctl restart zudui

healthy() {
  for _ in $(seq 1 20); do
    if curl -fsS -o /dev/null http://127.0.0.1:3000/api/state; then return 0; fi
    sleep 1
  done
  return 1
}

if healthy; then
  echo "发布成功：$NAME"
else
  echo "新版本健康检查失败，回滚" >&2
  if [ -n "$PREV" ] && [ -d "$PREV" ]; then
    ln -sfn "$PREV" "$ROOT/current.tmp"
    mv -Tf "$ROOT/current.tmp" "$ROOT/current"
    sudo /usr/bin/systemctl restart zudui
  fi
  exit 1
fi

# 只保留最近 5 个版本
cd "$ROOT/releases"
ls -1t | tail -n +6 | while read -r old; do
  [ -n "$old" ] && [ "$ROOT/releases/$old" != "$(readlink -f "$ROOT/current")" ] && rm -rf -- "$ROOT/releases/$old"
done
