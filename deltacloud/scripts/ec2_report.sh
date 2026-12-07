#!/bin/bash
# ec2_report.sh - skrip bash sederhana untuk Linux (EC2): mencatat kondisi server dan memeriksa API DeltaCloud.
# Pakai: chmod +x ec2_report.sh && ./ec2_report.sh        (opsional: API_URL=http://localhost:5000 ./ec2_report.sh)
API_URL="${API_URL:-http://localhost:5000}"
OUT="$HOME/ec2_report_$(date +%Y%m%d_%H%M%S).txt"

# Metadata EC2 (IMDSv2). Jika dijalankan di luar EC2, nilainya "n/a".
TOKEN=$(curl -sf -m 2 -X PUT "http://169.254.169.254/latest/api/token" -H "X-aws-ec2-metadata-token-ttl-seconds: 60")
meta() { curl -sf -m 2 -H "X-aws-ec2-metadata-token: $TOKEN" "http://169.254.169.254/latest/meta-data/$1" || echo "n/a"; }
[ -z "$TOKEN" ] && meta() { echo "n/a (bukan di EC2)"; }

{
echo "===== DeltaCloud EC2 Report - $(date '+%Y-%m-%d %H:%M:%S %Z') ====="
echo "Hostname      : $(hostname)"
echo "OS            : $(. /etc/os-release && echo "$PRETTY_NAME")"
echo "Kernel        : $(uname -r)"
echo "Instance ID   : $(meta instance-id)"
echo "Instance type : $(meta instance-type)"
echo "Availability Z: $(meta placement/availability-zone)"
echo "Public IP     : $(meta public-ipv4)"
echo "Uptime        : $(uptime -p)"
echo "Load average  : $(cut -d' ' -f1-3 /proc/loadavg)"
echo "CPU cores     : $(nproc)"
free -m | awk '/Mem:/ {printf "Memory        : %s MB used / %s MB total (%.0f%%)\n", $3, $2, $3*100/$2}'
df -h / | awk 'NR==2 {printf "Disk (/)      : %s used / %s total (%s)\n", $3, $2, $5}'
if code=$(curl -s -m 5 -o /dev/null -w "%{http_code}" "$API_URL/api/health"); [ "$code" = "200" ]; then
  echo "API health    : OK (HTTP $code) -> $API_URL/api/health"
else
  echo "API health    : DOWN (HTTP ${code:-000}) -> $API_URL/api/health"
fi
} | tee "$OUT"
echo "Laporan disimpan di: $OUT"
