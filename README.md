# CloudTix — Event Ticketing & QR Check-in (Track C: Serverless)

Sistem reservasi tiket acara kampus dan validasi *check-in* QR Code berbasis **Track C (Serverless)** di AWS: **Lambda Function URL (HTTPS) + AWS Lambda (Python 3.12) + Amazon S3**, dilengkapi antarmuka web **Next.js + Tailwind CSS**.

---

## Arsitektur Sistem

![Arsitektur Track C (Serverless)](docs/architecture.png)

### Daftar Layanan AWS yang Digunakan

| Layanan AWS | Peran dalam Arsitektur | Konfigurasi Utama |
|---|---|---|
| **Lambda Function URL** | Endpoint HTTPS publik & routing HTTP | `AuthType: NONE`, CORS aktif, `InvokeFunctionUrl` & `InvokeFunction` |
| **AWS Lambda (`ticket-api-fn`)** | API handler (4 CRUD + `/health` + *list*) | Python 3.12, `LabRole`, tanpa VPC, `timeout 10s`, `256 MB` |
| **AWS Lambda (`ticket-audit-fn`)** | Consumer asinkron *event* perubahan tiket | Python 3.12, `LabRole`, dipicu *S3 Event Notification* |
| **Amazon S3** | Penyimpanan persisten entitas `Ticket` & audit | Private bucket (*Block Public Access: On* + SSE-S3 AES256) |
| **Amazon CloudWatch Logs** | Pencatatan log eksekusi API & audit asinkron | `/aws/lambda/ticket-api-fn` & `/aws/lambda/ticket-audit-fn` |
| **AWS IAM (`LabRole`)** | Execution role kedua fungsi Lambda | Akses baca/tulis S3 & penulisan log CloudWatch |

### Keamanan, Entitas Data, dan *Sandbox Trade-offs*

- **Entitas tunggal (`Ticket`):** Disimpan sebagai objek JSON di Amazon S3 pada key `tickets/{eventId}/{ticketId}.json` untuk akses langsung **O(1)**.
- **Keamanan & Kontrol Akses:**
  - Bucket S3 bersifat *private* (*Block Public Access* aktif + enkripsi SSE-S3); akses langsung URL objek S3 ditolak (`HTTP 403 AccessDenied`).
  - Aksi panitia (`paid`, `checked-in`) dilindungi header `X-API-Key`, dan token tiket dilindungi **HMAC-SHA256 signature** (*constant-time verification*).
  - Rahasia (`ADMIN_API_KEY`, `HMAC_SECRET`) disuntikkan melalui *Lambda Environment Variables* dan tidak disimpan di Git.
- **Alasan Pemilihan Layanan (*Sandbox Trade-offs*):**
  1. **Lambda Function URL vs API Gateway:** Karena `apigateway:POST` diblokir oleh policy sandbox (`AccessDeniedException`), **Lambda Function URL** dipilih untuk menyediakan endpoint HTTPS resmi AWS dengan CORS bawaan tanpa biaya gateway tambahan; konsekuensinya, validasi skema JSON dan autentikasi `X-API-Key` ditangani di dalam kode Lambda.
  2. **Amazon S3 Conditional Writes vs DynamoDB/RDS:** Karena `dynamodb:CreateTable` diblokir oleh policy sandbox dan pembuatan IAM role baru dibatasi (`LabRole`), **Amazon S3** dipilih dengan `IfNoneMatch='*'` (*idempotency*) dan `IfMatch=etag` (*optimistic locking*); konsekuensinya, tidak tersedia query relasional SQL sehingga pengecekan kuota membaca daftar objek pada prefix acara.
  3. **Serverless vs Cloud VM Always-On:** Lambda memiliki jeda *cold start* singkat setelah idle, namun ditukar dengan nol biaya idle dan waktu provisioning penuh hanya ~20 detik.

---

## Fitur & Aturan Bisnis Utama

- **Kuota & Idempotensi:** Pengecekan `EVENT_QUOTA` sebelum pembuatan tiket (`409 QUOTA_EXCEEDED`), serta S3 conditional write `IfNoneMatch='*'` dengan header `Idempotency-Key` agar klik/request ulang tidak membuat tiket ganda.
- **Anti-Double Check-in:** Pembaruan status memakai S3 conditional write `IfMatch=etag` (*optimistic locking*), sehingga dua *scan* bersamaan tidak dapat melakukan *check-in* dua kali (`409 CONCURRENT_MODIFICATION`).
- **Siklus Status & Auto-Expire:** `reserved → paid → checked-in`, pembatalan *soft delete* (`cancelled`), dan otomatis berubah ke `expired` (`409 TICKET_EXPIRED`) saat `PUT` (`paid`) melewati `expiresAt`.
- **Event-Driven Audit:** *S3 Event Notification* (`s3:ObjectCreated:*` pada `tickets/*.json`) memicu `ticket-audit-fn` secara asinkron untuk mencatat log terstruktur ke `audit/` dan CloudWatch Logs.
- **Frontend Decoupled (`frontend/`):** Aplikasi web **CloudTix** (Next.js + Tailwind CSS) menyediakan halaman Jelajah Acara & Checkout (`/`), E-Ticket QR & Cetak (`/tiket`), dan Portal Panitia (`/admin`).

---

## Endpoint API

| Method & Path | Fungsi | Sukses | Error |
|---|---|---|---|
| `GET /health` | Cek status API & akses bucket S3 (`HeadBucket`) | `200` | `503` |
| `POST /events/{eventId}/tickets` | Pesan tiket baru (`reserved`) + *HMAC signature* | `201`, `200` | `400`, `409` |
| `GET /events/{eventId}/tickets` | Daftar tiket satu acara (`limit` `1`–`100`) | `200` | `400` |
| `GET /events/{eventId}/tickets/{ticketId}` | Detail satu tiket | `200` | `404` |
| `PUT /events/{eventId}/tickets/{ticketId}` | Ubah `holderName` atau status (`paid`, `checked-in`) | `200` | `400`, `401`, `403`, `404`, `409` |
| `DELETE /events/{eventId}/tickets/{ticketId}` | Batalkan tiket (`cancelled`, *soft delete*) | `200` | `404`, `409` |

Validasi input: `tier` harus `REG` atau `VIP`; `holderName` wajib diisi (maksimal 100 karakter); `holderContact` harus berupa angka (6–32 digit).

---

## Dependensi & Environment Variables

- **Dependensi Backend:** [requirements.txt](requirements.txt) (runtime Lambda Python 3.12 sudah menyertakan `boto3` dan `botocore` bawaan).
- **Dependensi Frontend:** [frontend/package.json](frontend/package.json) (Next.js 15, React 19, Tailwind CSS v4, `lucide-react`, `qrcode.react`).
- **Environment Variables Backend** (disuntikkan otomatis oleh `scripts/aws_setup.sh`, tidak disimpan di Git):

```env
BUCKET_NAME=ticketing-serverless-<account-id>
EVENT_OPEN=true
EVENT_QUOTA=50
PAY_WINDOW_MINUTES=30
ADMIN_API_KEY=<secret-admin-key>
HMAC_SECRET=<secret-hmac-key>
```

---

## Struktur Repositori

```
microservices/
├── README.md
├── requirements.txt
├── .gitignore
├── docs/
│   ├── architecture.png             # Diagram arsitektur Track C (as-built)
│   └── demo-script.md               # Panduan alur video demo (3-5 menit)
├── src/
│   ├── __init__.py
│   ├── api_handler.py               # Lambda API router + S3 conditional writes
│   ├── audit_handler.py             # Lambda consumer S3 Event Notification
│   └── ticket_crypto.py             # Helper HMAC-SHA256 signature
├── frontend/                        # Aplikasi web CloudTix (Next.js + Tailwind)
│   ├── package.json
│   └── src/
│       ├── app/                     # Halaman /, /tiket, /admin, dan not-found
│       ├── components/              # TopNav & TicketCard (QR Code)
│       └── lib/                     # API client, katalog acara, & storage
├── scripts/
│   ├── aws_setup.sh                 # Provisioning S3, 2 Lambda, Function URL (CORS), & S3 trigger
│   └── cleanup.sh                   # Hapus seluruh resource AWS & artefak lokal
├── tests/
│   ├── test_api.sh                  # Pengujian fungsionalitas API end-to-end
│   └── test_resilience.sh           # Pengujian persistensi, keamanan S3, & failure/recovery
└── evidence/                        # Screenshot AWS Console & output pengujian
```

---

## Panduan Deployment, Pengujian, dan Cleanup

### Prasyarat
- **AWS CLI v2** terkonfigurasi dengan sesi AWS aktif (`us-east-1`)
- **Python 3.12**, **`zip`**, dan **`curl`**
- **Node.js 20+** dan **`npm`** (untuk menjalankan frontend)

### 1. Verifikasi Kredensial AWS
Pastikan kredensial sesi sandbox aktif di `~/.aws/credentials`:
```bash
aws sts get-caller-identity --region us-east-1
```

### 2. Deploy Infrastruktur Serverless (~20 detik)
Jalankan skrip provisioning di root repositori. Skrip ini otomatis membuat S3 bucket *private* (SSE-S3), memaketkan `src/`, mendeploy `ticket-audit-fn` + *S3 Event Notification*, mendeploy `ticket-api-fn` + **Lambda Function URL** (CORS aktif), serta menyimpan konfigurasi ke `.env`:
```bash
ADMIN_API_KEY='kunci-panitia-rahasia' HMAC_SECRET='rahasia-hmac-2026' ./scripts/aws_setup.sh
```

### 3. Jalankan Pengujian Otomatis
Jalankan pengujian fungsionalitas API serta pengujian persistensi, keamanan S3, dan *failure/recovery*:
```bash
# Uji endpoint CRUD, idempotensi, X-API-Key, HMAC signature, & audit asinkron
./tests/test_api.sh | tee evidence/test-api-output.txt

# Uji persistensi (cold start Lambda), akses S3 publik (403), kuota recovery, & concurrent check-in
./tests/test_resilience.sh | tee evidence/resilience-output.txt
```

### 4. Jalankan Frontend Web (CloudTix)
Sinkronkan **Lambda Function URL** dari `.env` ke `frontend/.env.local`, lalu jalankan Next.js:
```bash
grep FUNCTION_URL .env | sed 's/FUNCTION_URL=/NEXT_PUBLIC_API_URL=/' > frontend/.env.local
cd frontend
npm install
npm run dev
```
- **Halaman Peserta (`/`):** `http://localhost:3000`
- **Halaman Tiket Saya (`/tiket`):** `http://localhost:3000/tiket`
- **Portal Panitia (`/admin`):** `http://localhost:3000/admin` (masukkan nilai `ADMIN_API_KEY` yang diset pada langkah 2)

### 5. Cleanup Resource AWS
Setelah pengujian atau demo selesai, hapus seluruh resource AWS (kedua Lambda, Function URL, S3 bucket beserta isinya) dan file lokal sementara (`.env`, `dist/`):
```bash
./scripts/cleanup.sh
```
