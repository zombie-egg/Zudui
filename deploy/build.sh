#!/usr/bin/env bash
# 服务器上的发布入口，由 GitHub Actions 以 deploy 用户身份调用：
#   build.sh <40 位 commit sha>
# Actions 已经把 app.tar.gz（不含 node_modules，约 2MB）、package.json、package-lock.json
# 传到 /opt/zudui/incoming/<sha>/。GitHub 到服务器只有十几 KB/s，所以依赖不随包上传，
# 而是在服务器上用腾讯云 npm 镜像安装，按 package-lock.json 的哈希缓存，依赖没变就直接复用。
set -euo pipefail

SHA=${1:?用法: build.sh <commit sha>}
[[ "$SHA" =~ ^[0-9a-f]{40}$ ]] || { echo "commit sha 格式不对" >&2; exit 1; }

ROOT=/opt/zudui
IN="$ROOT/incoming/$SHA"
NODE_BIN=$(dirname "$(readlink -f /usr/local/bin/node)")
export PATH="$NODE_BIN:$PATH"

exec 9>"$ROOT/build.lock"
flock -n 9 || { echo "已有发布在进行" >&2; exit 1; }

for f in app.tar.gz package.json package-lock.json; do
  [ -f "$IN/$f" ] || { echo "缺少 $IN/$f" >&2; exit 1; }
done

HASH=$(sha256sum "$IN/package-lock.json" | cut -c1-16)
DEPS="$ROOT/deps/$HASH"
if [ ! -d "$DEPS/node_modules" ]; then
  echo "依赖有变化，安装生产依赖 $HASH"
  TMP="$ROOT/deps/.tmp-$HASH"
  rm -rf -- "$TMP"
  mkdir -p "$TMP"
  cp "$IN/package.json" "$IN/package-lock.json" "$TMP/"
  (cd "$TMP" && npm ci --omit=dev --no-audit --no-fund --registry=https://mirrors.cloud.tencent.com/npm/)
  mv -T "$TMP" "$DEPS"
else
  echo "依赖没变，复用 $HASH"
fi

"$ROOT/bin/release.sh" "$IN/app.tar.gz" "$DEPS"
rm -rf -- "$IN"

# 清理没有任何版本在用的依赖缓存（回滚时旧版本还要用自己的依赖）
cd "$ROOT/deps"
USED=$(for r in "$ROOT"/releases/*/node_modules; do readlink "$r" 2>/dev/null; done | xargs -r -n1 dirname | sort -u)
for d in "$ROOT"/deps/*; do
  [ -d "$d" ] || continue
  echo "$USED" | grep -qxF "$d" || rm -rf -- "$d"
done
find "$ROOT/incoming" -mindepth 1 -maxdepth 1 -mmin +60 -exec rm -rf -- {} +
