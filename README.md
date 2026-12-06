# Event Ticketing & QR Check-in (Track C: Serverless)

Sistem manajemen reservasi dan *check-in* tiket acara kampus yang dibangun di AWS Sandbox menggunakan arsitektur **Track C (Serverless)**: **Lambda Function URL (HTTPS) + AWS Lambda (Python 3.12) + Amazon S3**.

## Arsitektur

![Arsitektur Track C (Serverless)](docs/architecture.png)

### Daftar Layanan AWS yang Digunakan

| Layanan AWS | Peran dalam Arsitektur | Konfigurasi Utama |
|---|---|---|
| **Lambda Function URL** | Endpoint HTTPS publik & routing HTTP | `AuthType: NONE`, CORS aktif, `InvokeFunctionUrl` & `InvokeFunction` |
| **AWS Lambda (`ticket-api-fn`)** | API handler (4 CRUD + `/health` + *list*) | Python 3.12, `LabRole`, tanpa VPC, `timeout 10s` |
| **AWS Lambda (`ticket-audit-fn`)** | Consumer asinkron *event* perubahan tiket | Python 3.12, `LabRole`, dipicu *S3 Event Notification* |
| **Amazon S3** | Penyimpanan persisten entitas `Ticket` & audit | Private bucket (*Block Public Access* + SSE-S3 AES256) |
| **Amazon CloudWatch Logs** | Pencatatan log eksekusi API & audit asinkron | Log group `/aws/lambda/ticket-api-fn` & `ticket-audit-fn` |
| **AWS IAM (`LabRole`)** | Execution role kedua fungsi Lambda | Akses baca/tulis S3 & penulisan log CloudWatch |

### Keamanan, Entitas Data, dan *Sandbox Trade-offs*

- **Entitas tunggal:** `Ticket` disimpan sebagai objek JSON di Amazon S3 pada key `tickets/{eventId}/{ticketId}.json` (akses langsung **O(1)**).
- **Keamanan & Kontrol Akses:**
  - Bucket S3 bersifat *private* (*Block Public Access* aktif + enkripsi SSE-S3); akses publik langsung ditolak (`403 AccessDenied`).
  - Aksi panitia (`paid`, `checked-in`) dilindungi header `X-API-Key`, dan token tiket dilindungi **HMAC-SHA256 signature**.
  - Seluruh kredensial & rahasia (`ADMIN_API_KEY`, `HMAC_SECRET`) disuntikkan via *Lambda Environment Variables* (tidak pernah disimpan di Git).
- **Alasan Pemilihan Layanan (*Sandbox Restrictions*):**
  - Pada *sandbox* AWS yang digunakan, `dynamodb:CreateTable` serta `apigateway:POST` (HTTP API v2 & REST API v1) diblokir oleh policy (`AccessDeniedException`), dan pembuatan IAM role baru dibatasi sehingga harus memakai `LabRole`.
  - Sebagai solusi Serverless murni, **Lambda Function URL** menggantikan API Gateway untuk endpoint HTTPS, dan **Amazon S3 Conditional Writes** (`IfNoneMatch='*'` & `IfMatch=etag`) menggantikan DynamoDB untuk operasi atomik.

## Fitur & Aturan Bisnis Utama

- **Kuota & Idempotensi:** Pengecekan `EVENT_QUOTA` sebelum pembuatan tiket, serta S3 conditional write `IfNoneMatch='*'` dengan header `Idempotency-Key` untuk mencegah tiket ganda.
- **Anti-Double Check-in:** Pembaruan status memakai S3 conditional write `IfMatch=etag` (*optimistic locking*), sehingga dua *scan* bersamaan tidak dapat melakukan *check-in* dua kali (`409 CONCURRENT_MODIFICATION`).
- **Siklus Status & Auto-Expire:** `reserved → paid → checked-in`, pembatalan *soft delete* (`cancelled`), dan otomatis berubah ke `expired` (`409 TICKET_EXPIRED`) saat `PUT` (`paid`) melewati `expiresAt`.
- **Event-Driven Audit:** *S3 Event Notification* (`s3:ObjectCreated:*` pada `tickets/*.json`) memicu `ticket-audit-fn` secara asinkron untuk mencatat log audit ke `audit/` dan CloudWatch Logs.

## Endpoint API

| Method & Path | Fungsi | Keterangan |
|---|---|---|
| `GET /health` | Cek API & akses bucket S3 | Mengembalikan `ok` jika `HeadBucket` berhasil |
| `POST /events/{eventId}/tickets` | Pesan tiket baru (`reserved`) | Mendukung `Idempotency-Key` & cek `EVENT_QUOTA` |
| `GET /events/{eventId}/tickets` | Daftar tiket satu acara | Mendukung query parameter `limit` (`1`–`100`) |
| `GET /events/{eventId}/tickets/{ticketId}` | Detail satu tiket | `404` jika tidak ditemukan |
| `PUT /events/{eventId}/tickets/{ticketId}` | Ubah `holderName` atau status (`paid`, `checked-in`) | Transisi status wajib `X-API-Key`; `checked-in` wajib `signature` |
| `DELETE /events/{eventId}/tickets/{ticketId}` | Batalkan tiket (`cancelled`) | *Soft delete*, `409` jika sudah berstatus akhir |

## Dependensi & Environment Variables

- **Dependensi Backend:** Lihat [requirements.txt](requirements.txt) (runtime Lambda Python 3.12 sudah menyertakan `boto3` dan `botocore` secara bawaan).
- **Dependensi Frontend:** Lihat [frontend/package.json](frontend/package.json) (Next.js 15, React 19, Tailwind CSS v4, `lucide-react`, `qrcode.react`).
- **Environment Variables** (disuntikkan saat deployment, tidak disimpan di Git):

```env
BUCKET_NAME=ticketing-serverless-<account-id>
EVENT_OPEN=true
EVENT_QUOTA=50
PAY_WINDOW_MINUTES=30
ADMIN_API_KEY=<secret-admin-key>
HMAC_SECRET=<secret-hmac-key>
```

## Struktur Repositori

```
microservices/
├── README.md
├── requirements.txt
├── .gitignore
├── docs/
│   ├── architecture.png             # Diagram arsitektur Track C (as-built)
│   ├── demo-script.md               # Panduan alur video demo (3-5 menit)
│   ├── event-ticketing-design.md    # Rancangan teknis backend
│   └── frontend-design.md           # Rancangan antarmuka Next.js + Tailwind
├── src/
│   ├── __init__.py
│   ├── api_handler.py               # Lambda API router + S3 conditional writes
│   ├── audit_handler.py             # Lambda consumer S3 Event Notification
│   └── ticket_crypto.py             # Helper HMAC-SHA256 signature
├── frontend/                        # Aplikasi web CloudTix (Next.js + Tailwind)
│   ├── package.json
│   └── src/app/                     # Halaman /, /tiket, dan /admin
├── scripts/
│   ├── aws_setup.sh                 # Provisioning S3, 2 Lambda, Function URL (CORS), & S3 trigger
│   └── cleanup.sh                   # Hapus seluruh resource AWS & artefak lokal
├── tests/
│   ├── test_api.sh                  # Pengujian curl fungsionalitas API end-to-end
│   └── test_resilience.sh           # Pengujian persistensi, keamanan S3, & failure/recovery
└── evidence/                        # Screenshot AWS Console & output pengujian
```

## Rencana Deployment, Pengujian, dan Cleanup (AWS Sandbox)

Provisioning dapat diulang dalam hitungan detik dengan satu perintah:

```bash
# 1. Deploy S3 bucket, Lambda audit + trigger, dan Lambda API + Function URL (CORS aktif)
ADMIN_API_KEY='kunci-panitia-rahasia' HMAC_SECRET='rahasia-hmac-2026' ./scripts/aws_setup.sh

# 2. Jalankan uji fungsionalitas API & uji ketahanan (persistensi, keamanan S3, failure/recovery)
./tests/test_api.sh | tee evidence/test-api-output.txt
./tests/test_resilience.sh | tee evidence/resilience-output.txt

# 3. Jalankan frontend CloudTix (opsional untuk demo web)
grep FUNCTION_URL .env | sed 's/FUNCTION_URL=/NEXT_PUBLIC_API_URL=/' > frontend/.env.local
cd frontend && npm install && npm run dev

# 4. Bersihkan seluruh resource AWS setelah selesai pengujian / demo
./scripts/cleanup.sh
```
