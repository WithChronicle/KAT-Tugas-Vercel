#!/bin/bash
# ec2_deploy.sh - memasang dan menjalankan DeltaCloud di Amazon Linux 2023 (bisa dipakai sebagai "User data" saat launch EC2).
# Ganti REPO_URL dengan repository GitHub kelompok.
set -e
REPO_URL="${REPO_URL:-https://github.com/<username>/deltacloud.git}"
APP_DIR=/opt/deltacloud

dnf install -y git python3-pip
git clone "$REPO_URL" "$APP_DIR" || (cd "$APP_DIR" && git pull)
python3 -m venv "$APP_DIR/venv"
"$APP_DIR/venv/bin/pip" install -r "$APP_DIR/backend/requirements.txt"

cat > /etc/systemd/system/deltacloud.service <<UNIT
[Unit]
Description=DeltaCloud Lab Borrowing System
After=network.target
[Service]
WorkingDirectory=$APP_DIR/backend
ExecStart=$APP_DIR/venv/bin/gunicorn -w 2 -b 0.0.0.0:5000 app:app
Restart=always
[Install]
WantedBy=multi-user.target
UNIT

systemctl daemon-reload
systemctl enable --now deltacloud
echo "DeltaCloud berjalan di port 5000"
