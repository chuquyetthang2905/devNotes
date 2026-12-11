# DevNotes

Ứng dụng web ghi chú kiến thức kỹ thuật (self-host, hỗ trợ nhiều người dùng tách biệt dữ liệu) xây dựng bằng Next.js App Router, TypeScript strict, Tailwind CSS, shadcn/ui, BlockNote, Shiki, Mermaid, React Flow + dagre và SQLite (WAL + FTS5).

## 1. Chạy ở môi trường phát triển (Local / WSL)

Yêu cầu: Node.js LTS (>= 22 / 24) và `pnpm`.

```bash
cp .env.example .env.local
# Chỉnh .env.local cho local:
# DATABASE_PATH=./data/devnotes.db
# UPLOAD_DIR=./data/uploads
# APP_URL=http://localhost:3000
# NODE_ENV=development

pnpm install
pnpm db:migrate
pnpm user:create --username admin --password matkhaumanh
pnpm dev
```

Mở `http://localhost:3000` và đăng nhập bằng tài khoản vừa tạo.

---

## 2. Deploy lên VPS Linux (1 GB RAM) bằng Docker Compose

### 2.1 Tạo Swap 2 GB trước khi build (bắt buộc trên VPS 1 GB RAM)

```bash
sudo fallocate -l 2G /swapfile
sudo chmod 600 /swapfile
sudo mkswap /swapfile
sudo swapon /swapfile
echo '/swapfile none swap sw 0 0' | sudo tee -a /etc/fstab
free -h
```

### 2.2 Trỏ DNS & cấu hình domain

1. Tạo bản ghi **A** trỏ `notes.example.com` về IPv4 của VPS.
2. Sửa `docker/Caddyfile` thay `notes.example.com` bằng subdomain của bạn.
3. Tạo file `.env` trong thư mục `docker/` (hoặc export biến `APP_URL=https://notes.example.com`).

### 2.3 Khởi chạy lần đầu & tạo tài khoản

```bash
cd /opt/devnotes
docker compose -f docker/docker-compose.yml up -d --build

# Tạo tài khoản người dùng duy nhất (hoặc đổi mật khẩu)
docker compose -f docker/docker-compose.yml exec app \
  node /app/scripts/create-user.ts --username admin --password 'mat-khau-rat-manh'
```

### 2.4 Deploy & Rollback từ máy cá nhân

```bash
chmod +x deploy.sh
VPS_HOST=dev@your-vps-ip VPS_DIR=/opt/devnotes ./deploy.sh
```

Mỗi lần deploy, image được gắn tag theo commit SHA (`devnotes:<sha>`). Để rollback về bản cũ:

```bash
IMAGE_TAG=<commit-sha-cu> docker compose -f docker/docker-compose.yml up -d
```

---

## 3. Backup 3-2-1 & Khôi phục

### 3.1 Cấu hình rclone + crypt lên Google Drive

```bash
# Cài rclone & sqlite3 trên VPS
sudo apt-get update && sudo apt-get install -y rclone sqlite3

# Tạo remote gốc tên "gdrive" (chọn Google Drive)
rclone config

# Tạo remote mã hóa tên "gdrive-crypt" (chọn Crypt, trỏ tới gdrive:devnotes-encrypted)
rclone config
```

### 3.2 Lập lịch cron chạy backup hằng ngày (02:00)

```bash
chmod +x /opt/devnotes/docker/backup.sh
crontab -e
# Thêm dòng sau:
0 2 * * * DATA_DIR=/opt/devnotes/data BACKUP_DIR=/opt/devnotes/backups RCLONE_REMOTE=gdrive-crypt:devnotes-backups /opt/devnotes/docker/backup.sh >> /var/log/devnotes-backup.log 2>&1
```

### 3.3 Đồng bộ bản backup về máy cá nhân bằng Syncthing

1. Cài Syncthing trên VPS và máy cá nhân.
2. Chia sẻ thư mục `/opt/devnotes/backups` ở chế độ **Send Only** trên VPS và **Receive Only** trên máy cá nhân.
3. Chỉ truy cập UI Syncthing qua SSH tunnel (`ssh -L 8384:127.0.0.1:8384 user@vps`), không mở port 8384 ra Internet.

### 3.4 Quy trình khôi phục từ file backup (Restore Drill)

```bash
# 1. Tải bản backup mới nhất từ Google Drive (nếu mất VPS)
rclone copy gdrive-crypt:devnotes-backups/devnotes-YYYYMMDD.tar.gz /tmp/

# 2. Dừng container app
cd /opt/devnotes
docker compose -f docker/docker-compose.yml stop app

# 3. Giải nén và thay thế dữ liệu
mkdir -p /tmp/restore && tar -xzf /tmp/devnotes-YYYYMMDD.tar.gz -C /tmp/restore
rm -f data/devnotes.db data/devnotes.db-wal data/devnotes.db-shm
cp /tmp/restore/backup.db data/devnotes.db
if [ -d /tmp/restore/uploads ]; then
  rm -rf data/uploads && cp -r /tmp/restore/uploads data/uploads
fi
chown -R 1001:1001 data

# 4. Khởi động lại và kiểm tra
docker compose -f docker/docker-compose.yml up -d app
```

---

## 4. Bảo mật VPS Linux

1. **SSH chỉ dùng khóa (tắt password & root login):**
   - Chép SSH public key vào `~/.ssh/authorized_keys` của user thường (có quyền `sudo`).
   - Sửa `/etc/ssh/sshd_config`:
     ```text
     PermitRootLogin no
     PasswordAuthentication no
     PubkeyAuthentication yes
     ```
   - Khởi động lại SSH: `sudo systemctl reload ssh`.
2. **Tường lửa `ufw` chỉ mở 22, 80, 443:**
   ```bash
   sudo apt-get install -y ufw
   sudo ufw default deny incoming
   sudo ufw default allow outgoing
   sudo ufw allow 22/tcp
   sudo ufw allow 80/tcp
   sudo ufw allow 443/tcp
   sudo ufw enable
   ```
3. **Chống brute-force với `fail2ban`:**
   ```bash
   sudo apt-get install -y fail2ban
   sudo systemctl enable --now fail2ban
   ```
4. **Tự động cập nhật bản vá bảo mật:**
   ```bash
   sudo apt-get install -y unattended-upgrades
   sudo dpkg-reconfigure --priority=low unattended-upgrades
   ```
