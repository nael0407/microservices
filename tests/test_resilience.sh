#!/usr/bin/env bash
# Pengujian Persistensi Data, Keamanan S3, dan Failure/Recovery untuk Track C:
#   ./tests/test_resilience.sh | tee evidence/resilience-output.txt
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
if [[ -f "$ROOT_DIR/.env" ]]; then
  set -a
  # shellcheck disable=SC1091
  source "$ROOT_DIR/.env"
  set +a
fi

REGION="${AWS_REGION:-us-east-1}"
API_FN="${API_FN:-ticket-api-fn}"
ADMIN_KEY="${ADMIN_API_KEY:-dev-admin-key}"
BASE_URL="${1:-${FUNCTION_URL:-}}"
BASE_URL="${BASE_URL%/}"

if [[ -z "$BASE_URL" || -z "${BUCKET_NAME:-}" ]]; then
  echo "Error: pastikan .env tersedia (jalankan ./scripts/aws_setup.sh terlebih dahulu)" >&2
  exit 1
fi

ORIG_ENV_JSON=$(aws lambda get-function-configuration --function-name "$API_FN" --query 'Environment' --output json --region "$REGION")
restore_env() {
  aws lambda update-function-configuration --function-name "$API_FN" --environment "$ORIG_ENV_JSON" --region "$REGION" >/dev/null 2>&1 || true
  aws lambda wait function-updated-v2 --function-name "$API_FN" --region "$REGION" >/dev/null 2>&1 || true
}
trap restore_env EXIT

EVENT_PERSIST="res-persist-$(date +%s)"
TICKET_PERSIST="tix-persist-1"

echo "=========================================="
echo "1. UJI PERSISTENSI DATA (Cold Start Lambda)"
echo "=========================================="
echo "==> Membuat tiket sebelum Lambda di-restart..."
curl -sf -X POST "$BASE_URL/events/$EVENT_PERSIST/tickets" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: $TICKET_PERSIST" \
  -d '{"holderName":"Natanael Persist","holderContact":"081234567890","tier":"VIP"}' | python3 -m json.tool

echo "==> Memaksa container Lambda baru (update-function-configuration)..."
aws lambda update-function-configuration \
  --function-name "$API_FN" \
  --description "persistence-check-$(date +%s)" \
  --region "$REGION" >/dev/null
aws lambda wait function-updated-v2 --function-name "$API_FN" --region "$REGION"

echo "==> Membaca ulang tiket setelah Lambda cold start:"
curl -sf "$BASE_URL/events/$EVENT_PERSIST/tickets/$TICKET_PERSIST" | python3 -m json.tool

echo ""
echo "=========================================="
echo "2. UJI KEAMANAN (Akses Langsung URL S3)"
echo "=========================================="
S3_URL="https://${BUCKET_NAME}.s3.${REGION}.amazonaws.com/tickets/${EVENT_PERSIST}/${TICKET_PERSIST}.json"
echo "==> Mengakses langsung $S3_URL (harus 403 Forbidden):"
curl -s -o /dev/null -w "HTTP %{http_code}\n" "$S3_URL"

echo ""
echo "=========================================="
echo "3. UJI FAILURE & RECOVERY (Kuota + Concurrency)"
echo "=========================================="
echo "==> Set EVENT_QUOTA=1 sementara untuk simulasi kuota penuh..."
UPDATED_ENV=$(echo "$ORIG_ENV_JSON" | python3 -c 'import sys,json; d=json.load(sys.stdin); d["Variables"]["EVENT_QUOTA"]="1"; print(json.dumps(d))')
aws lambda update-function-configuration \
  --function-name "$API_FN" \
  --environment "$UPDATED_ENV" \
  --region "$REGION" >/dev/null
aws lambda wait function-updated-v2 --function-name "$API_FN" --region "$REGION"

EVENT_QUOTA_ID="res-quota-$(date +%s)"
echo "==> Pesan tiket #1 (harus 201):"
curl -s -o /dev/null -w "Tiket #1: HTTP %{http_code}\n" -X POST "$BASE_URL/events/$EVENT_QUOTA_ID/tickets" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: q-1" \
  -d '{"holderName":"Peserta 1","holderContact":"081111111111","tier":"REG"}'

echo "==> Pesan tiket #2 saat kuota penuh (harus 409 QUOTA_EXCEEDED):"
curl -s -w "\nHTTP %{http_code}\n" -X POST "$BASE_URL/events/$EVENT_QUOTA_ID/tickets" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: q-2" \
  -d '{"holderName":"Peserta 2","holderContact":"082222222222","tier":"REG"}'

echo "==> Batalkan tiket #1 untuk memulihkan kuota (harus 200):"
curl -s -o /dev/null -w "Cancel #1: HTTP %{http_code}\n" -X DELETE "$BASE_URL/events/$EVENT_QUOTA_ID/tickets/q-1"

echo "==> Pesan ulang tiket #2 setelah kuota pulih (harus 201):"
Q2_JSON=$(curl -sf -X POST "$BASE_URL/events/$EVENT_QUOTA_ID/tickets" \
  -H "Content-Type: application/json" \
  -H "Idempotency-Key: q-2" \
  -d '{"holderName":"Peserta 2","holderContact":"082222222222","tier":"REG"}')
Q2_SIG=$(echo "$Q2_JSON" | python3 -c "import sys, json; print(json.load(sys.stdin)['signature'])")
echo "Tiket #2 berhasil dibuat setelah recovery (signature: ${Q2_SIG:0:16}...)"

echo "==> Konfirmasi paid tiket #2 lalu kirim 2 check-in bersamaan (1 harus 200, 1 harus 409):"
curl -sf -X PUT "$BASE_URL/events/$EVENT_QUOTA_ID/tickets/q-2" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $ADMIN_KEY" \
  -d '{"status":"paid"}' >/dev/null

TMP1=$(mktemp)
TMP2=$(mktemp)
curl -s -o /dev/null -w "%{http_code}" -X PUT "$BASE_URL/events/$EVENT_QUOTA_ID/tickets/q-2" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $ADMIN_KEY" \
  -d "{\"status\":\"checked-in\",\"signature\":\"$Q2_SIG\"}" >"$TMP1" &
PID1=$!
curl -s -o /dev/null -w "%{http_code}" -X PUT "$BASE_URL/events/$EVENT_QUOTA_ID/tickets/q-2" \
  -H "Content-Type: application/json" \
  -H "X-API-Key: $ADMIN_KEY" \
  -d "{\"status\":\"checked-in\",\"signature\":\"$Q2_SIG\"}" >"$TMP2" &
PID2=$!
wait "$PID1" "$PID2"
echo "Concurrent Check-in #1: HTTP $(cat "$TMP1")"
echo "Concurrent Check-in #2: HTTP $(cat "$TMP2")"
rm -f "$TMP1" "$TMP2"

echo ""
echo "==> Semua uji persistensi, keamanan S3, dan failure/recovery selesai!"

