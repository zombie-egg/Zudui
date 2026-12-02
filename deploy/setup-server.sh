#!/usr/bin/env bash
# 一次性初始化服务器（TencentOS 3 / RHEL 8 系），以 root 运行，可重复执行：
#   bash setup-server.sh <deploy 公钥文件>
# 做的事：装 Node 24 和 nginx，建 zudui（运行服务）和 deploy（只能发布）两个用户，
# 配 systemd 服务、nginx 反向代理和 Let's Encrypt 证书。
# 密钥文件 /etc/zudui.env 需要另外创建，见文件末尾说明。
set -euo pipefail

DOMAIN=zudui.lianxiaoji.cn
NODE_VER=v24.9.0
NODE_SHA=f52ec50e959d72d5c680d9731420b2661cd2a8070e94c7369b6ddfcd8b7278be
PUBKEY=${1:?用法: setup-server.sh <deploy 公钥文件>}
HERE=$(cd "$(dirname "$0")" && pwd)

# 1. 基础软件
dnf install -y nginx tar xz curl socat cronie util-linux
systemctl enable --now crond

# 2. Node.js（国内镜像，校验 sha256）
if [ "$(/usr/local/bin/node -v 2>/dev/null || true)" != "$NODE_VER" ]; then
  cd /tmp
  curl -fsSLO "https://npmmirror.com/mirrors/node/$NODE_VER/node-$NODE_VER-linux-x64.tar.xz"
  echo "$NODE_SHA  node-$NODE_VER-linux-x64.tar.xz" | sha256sum -c -
  tar -xJf "node-$NODE_VER-linux-x64.tar.xz" -C /opt
  ln -sfn "/opt/node-$NODE_VER-linux-x64/bin/node" /usr/local/bin/node
  rm -f "node-$NODE_VER-linux-x64.tar.xz"
fi

# 3. 用户和目录：zudui 只能写数据目录；deploy 只能上传新版本并重启服务
id zudui >/dev/null 2>&1 || useradd --system --no-create-home --shell /sbin/nologin zudui
id deploy >/dev/null 2>&1 || useradd --create-home --shell /bin/bash deploy
install -d -o deploy -g deploy -m 755 /opt/zudui /opt/zudui/releases /opt/zudui/incoming /opt/zudui/deps
install -d -o root -g root -m 755 /opt/zudui/bin
install -d -o zudui -g zudui -m 700 /var/lib/zudui
install -o root -g root -m 755 "$HERE/release.sh" /opt/zudui/bin/release.sh
install -o root -g root -m 755 "$HERE/build.sh" /opt/zudui/bin/build.sh

install -d -o deploy -g deploy -m 700 /home/deploy/.ssh
# 限制这把公钥只能从 SSH 做发布相关的事，不能端口转发
echo "no-port-forwarding,no-agent-forwarding,no-X11-forwarding $(cat "$PUBKEY")" > /home/deploy/.ssh/authorized_keys
chown deploy:deploy /home/deploy/.ssh/authorized_keys
chmod 600 /home/deploy/.ssh/authorized_keys

cat > /etc/sudoers.d/zudui-deploy <<'SUDO'
deploy ALL=(root) NOPASSWD: /usr/bin/systemctl restart zudui
SUDO
chmod 440 /etc/sudoers.d/zudui-deploy
visudo -cf /etc/sudoers.d/zudui-deploy

# 4. systemd 服务
install -o root -g root -m 644 "$HERE/zudui.service" /etc/systemd/system/zudui.service
systemctl daemon-reload
systemctl enable zudui

# 5. nginx：先用只有 80 端口的临时配置申请证书
install -d -m 755 /var/www/acme /etc/nginx/ssl
if [ ! -f "/etc/nginx/ssl/$DOMAIN.key" ]; then
  cat > /etc/nginx/conf.d/zudui.conf <<NGX
server {
    listen 80;
    server_name $DOMAIN;
    location /.well-known/acme-challenge/ { root /var/www/acme; }
    location / { return 503; }
}
NGX
  nginx -t && systemctl enable --now nginx && systemctl reload nginx
  if [ ! -x /root/.acme.sh/acme.sh ]; then
    curl -fsSL https://raw.githubusercontent.com/acmesh-official/acme.sh/master/acme.sh | sh -s -- --install-online
  fi
  /root/.acme.sh/acme.sh --set-default-ca --server letsencrypt
  /root/.acme.sh/acme.sh --issue -d "$DOMAIN" -w /var/www/acme --keylength ec-256
  /root/.acme.sh/acme.sh --install-cert -d "$DOMAIN" --ecc \
    --key-file "/etc/nginx/ssl/$DOMAIN.key" \
    --fullchain-file "/etc/nginx/ssl/$DOMAIN.fullchain.pem" \
    --reloadcmd "systemctl reload nginx"
fi
install -o root -g root -m 644 "$HERE/nginx.conf" /etc/nginx/conf.d/zudui.conf
nginx -t && systemctl enable --now nginx && systemctl reload nginx

echo
echo "初始化完成。还需要创建 /etc/zudui.env（root:zudui，权限 640），内容示例："
echo "  DEEPSEEK_API_KEY=...  DEEPSEEK_MODEL=deepseek-flash"
echo "  SMTP_HOST=smtp.qq.com  SMTP_PORT=465  SMTP_USER=...  SMTP_PASS=..."
echo "  OWNER_EMAILS=站长邮箱（自动关联全部演示账号）"
