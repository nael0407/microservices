# Event Ticketing & QR Check-in: Rancangan Teknis (Track C, Serverless)

Dokumen ini menjelaskan rancangan teknis sistem reservasi dan *check-in* tiket acara kampus secara utuh: aturan bisnis, model data S3, mekanisme konkurensi *conditional write*, kontrak API, arsitektur Track C (`Lambda Function URL + AWS Lambda + Amazon S3`), rencana pengujian, dan struktur repositori.

---

## 1. Ringkasan

- **Use case:** Reservasi tiket acara/seminar kampus (*ticket war*) dan validasi *check-in* di pintu masuk menggunakan token bertanda tangan (*HMAC signature*).
- **Kategori tugas:** *Ticketing*.
- **Track:** C (Serverless), yaitu **Lambda Function URL (HTTPS) + AWS Lambda (Python 3.12) + Amazon S3** di region **`us-east-1`**.
- **Alasan arsitektur:**
  - Traffic *ticketing* bersifat *bursty* (ramai saat pembukaan tiket & *check-in*, nol traffic di luar jam acara), sehingga Serverless lebih efisien daripada VM EC2 yang menyala 24 jam.
  - Pada *sandbox* AWS Learner Lab (`voclabs`), layanan `dynamodb:CreateTable` dan `apigateway:POST` diblokir (`AccessDeniedException`), sedangkan **Lambda**, **Lambda Function URL**, **Amazon S3**, dan **`LabRole`** diizinkan. Oleh karena itu, endpoint HTTPS dilayani langsung oleh **Lambda Function URL** dan penyimpanan memakai **Amazon S3** dengan *conditional writes*.
- **Entitas data:** Satu entitas utama (**`Ticket`**) yang disimpan sebagai objek JSON di bucket S3 pada prefix `tickets/{eventId}/{ticketId}.json`. Konfigurasi acara (`EVENT_OPEN`, `EVENT_QUOTA`, `PAY_WINDOW_MINUTES`, `HMAC_SECRET`, `ADMIN_API_KEY`) disimpan sebagai *Lambda Environment Variables*.

---

## 2. Aktor

| Aktor | Peran | Otorisasi |
|---|---|---|
| Peserta | Memesan tiket (`reserved`), melihat detail/kode tiket, dan membatalkan tiket | Publik (tanpa login) |
| Panitia / Gatekeeper | Mengonfirmasi pembayaran (`paid`) dan melakukan *check-in* (`checked-in`) | Header `X-API-Key` (`ADMIN_API_KEY`) |
| Auditor Asinkron (Lambda 2) | Mencatat log audit otomatis setiap tiket dibuat/diubah di S3 | Dipicu oleh *S3 Event Notification* |

---

## 3. Aturan bisnis

| No | Aturan |
|---|---|
| R1 | Tiket hanya bisa dipesan saat penjualan dibuka (`EVENT_OPEN=true`) dan jumlah tiket aktif (`reserved`, `paid`, `checked-in`) pada suatu acara belum mencapai `EVENT_QUOTA` (jika penuh, ditolak dengan `409 QUOTA_EXCEEDED`). |
| R2 | Mengirim ulang `POST` dengan header `Idempotency-Key` yang sama tidak boleh membuat tiket ganda; penulisan ke S3 memakai `IfNoneMatch='*'` dan jika objek sudah ada, server mengembalikan tiket yang sudah tersimpan. |
| R3 | Setiap tiket yang dibuat mendapatkan `ticketCode` + `signature` (HMAC-SHA256 dari `eventId:ticketId:holderContact`) agar kode tiket/QR tidak bisa dipalsukan. |
| R4 | Tiket `reserved` memiliki `expiresAt` (`UTC_NOW + PAY_WINDOW_MINUTES`, default `30` menit). Jika sudah melewati `expiresAt` saat `PUT` (`paid`), Lambda otomatis meng-update status tiket menjadi `expired` di S3 (`IfMatch=etag`) lalu membalas `409 TICKET_EXPIRED` agar kuota acara kembali tersedia. |
| R5 | Peserta hanya dapat mengubah data `holderName` saat status tiket masih `reserved`. |
| R6 | Transisi ke `paid` dan `checked-in` hanya boleh dilakukan oleh panitia (wajib header `X-API-Key` valid). |
| R7 | Proses *check-in* (`paid → checked-in`) wajib menyertakan `signature` yang valid dan menggunakan **S3 Conditional Write (`IfMatch=etag`)** agar dua *gatekeeper* yang *scan* bersamaan tidak bisa melakukan *double check-in* (`409 CONCURRENT_MODIFICATION`). |
| R8 | `checked-in`, `cancelled`, dan `expired` adalah status akhir dan tidak bisa diubah lagi. |
| R9 | Pembatalan (`DELETE`) bersifat *soft delete* (`status = 'cancelled'`) dengan `IfMatch=etag`. Memanggil `DELETE` pada tiket berstatus akhir ditolak dengan `409 INVALID_TRANSITION`. |
| R10 | Setiap perubahan objek pada prefix `tickets/` di S3 memicu **Audit Lambda** secara asinkron untuk menulis ringkasan kejadian ke `audit/{eventId}/...` dan CloudWatch Logs. |

---

## 4. State machine `Ticket`

```
              ┌──► expired     (lewat expiresAt saat belum paid)
              │
(baru) ──► reserved ──► paid ──► checked-in
              │          │
              └────┬─────┘
                   ▼
               cancelled       (DELETE, soft delete)
```

| Transisi | Pemicu | Syarat |
|---|---|---|
| `(baru) → reserved` | `POST` | `EVENT_OPEN=true`, `IfNoneMatch='*'` di S3 berhasil |
| `reserved → paid` | Panitia (`PUT` + `X-API-Key`) | `status = 'reserved'`, `now <= expiresAt`, `IfMatch=etag` |
| `paid → checked-in` | Panitia (`PUT` + `X-API-Key`) | `status = 'paid'`, `signature` valid, `IfMatch=etag` |
| `reserved / paid → cancelled` | `DELETE` | Status belum akhir, `IfMatch=etag` |
| `reserved → expired` | Otomatis saat `PUT` (`paid`) | `status = 'reserved'` dan `now > expiresAt` (update `IfMatch=etag` lalu balas `409`) |

---

## 5. Model data (Amazon S3)

Satu bucket S3 (`ticketing-serverless-<account-id>`), dengan satu entitas `Ticket` disimpan sebagai file JSON per objek:

- **Key objek:** `tickets/{eventId}/{ticketId}.json`
- **Struktur JSON:**
```json
{
  "ticketId": "3f5c8f0e-9a8b-4f6d-8a1e-2c7d1b5a9e10",
  "eventId": "seminar-cloud-2026",
  "holderName": "Natanael",
  "holderContact": "081234567890",
  "tier": "VIP",
  "status": "reserved",
  "signature": "a94a8fe5ccb19ba61c4c0873d391e987982fbbd3...",
  "expiresAt": "2026-11-26T09:00:00Z",
  "checkedInAt": null,
  "createdAt": "2026-11-26T08:30:00Z",
  "updatedAt": "2026-11-26T08:30:00Z"
}
```
- **Keuntungan model key `tickets/{eventId}/{ticketId}.json`:** pembacaan dan pembaruan satu tiket bersifat **O(1)** (`GetObject` / `PutObject` langsung ke key spesifik tanpa *scan*).

---

## 6. Mekanisme konkurensi & Event-Driven (S3)

### 6.1 Membuat tiket (`POST`, Idempotency & Kuota)
1. Validasi input (`tier` dalam `REG`/`VIP`, `holderName` dan `holderContact` tidak kosong) dan pastikan `EVENT_OPEN=true`.
2. Tentukan `ticketId` dari header `Idempotency-Key` (atau UUID baru jika kosong). Jika objek `tickets/{eventId}/{ticketId}.json` sudah ada, langsung kembalikan (`200 OK`) tanpa menghitung ulang kuota (R2).
3. Periksa kuota acara via `list_objects_v2(Prefix=f"tickets/{eventId}/")`: hitung tiket berstatus aktif (`reserved`, `paid`, `checked-in`); jika jumlahnya `>= EVENT_QUOTA`, balas `409 QUOTA_EXCEEDED` (R1).
4. Bangun payload JSON + `signature = HMAC_SHA256(HMAC_SECRET, f"{eventId}:{ticketId}:{holderContact}")`.
5. Simpan ke S3 dengan **`put_object(..., IfNoneMatch='*')`**.
   - Jika S3 mengembalikan `412 PreconditionFailed` akibat request paralel dengan `Idempotency-Key` sama, baca objek yang sudah ada via `get_object` dan kembalikan (`200 OK`) tanpa duplikasi.

### 6.2 Mengubah data / Check-in (`PUT`, Optimistic Locking)
1. Jika mengubah `status` (`paid` atau `checked-in`), wajib cek `X-API-Key == ADMIN_API_KEY` (`401`).
2. Ambil objek dari S3 beserta **`ETag`**-nya (`get_object`). Jika tidak ada, balas `404 NOT_FOUND`.
3. Jika target status `paid` namun `status == 'reserved'` dan `now > expiresAt`, ubah `status = 'expired'` lalu simpan dengan **`put_object(..., IfMatch=etag)`** agar kuota terbebas, kemudian balas `409 TICKET_EXPIRED` (R4).
4. Validasi aturan *state machine* dan `signature` (khusus `checked-in`).
5. Simpan perubahan ke S3 dengan **`put_object(..., IfMatch=etag)`**.
   - Jika dua request *check-in* masuk bersamaan, request pertama sukses (`200`) dan mengubah `ETag`; request kedua gagal dengan `412 PreconditionFailed` → dipetakan menjadi `409 CONCURRENT_MODIFICATION` (mencegah *double check-in*).

### 6.3 Membatalkan tiket (`DELETE`, Soft Delete)
1. `get_object` untuk mengambil data + `ETag` (`404` jika tidak ada).
2. Jika status sudah akhir (`checked-in`, `cancelled`, `expired`), balas `409 INVALID_TRANSITION`.
3. Ubah `status = 'cancelled'`, simpan dengan `IfMatch=etag`.

### 6.4 Event-Driven Audit (`S3 Event Notification → Lambda Audit`)
Bucket S3 dikonfigurasi mengirim event `s3:ObjectCreated:*` pada prefix `tickets/` ke **Lambda kedua (`ticket-audit-fn`)**, yang membaca metadata tiket dan mencatat log terstruktur ke CloudWatch Logs serta ringkasan event ke prefix `audit/`.

---

## 7. Kontrak API

Seluruh endpoint dilayani melalui **Lambda Function URL** (`https://<url-id>.lambda-url.us-east-1.on.aws`):

| Endpoint | Fungsi | Sukses | Error |
|---|---|---|---|
| `GET /health` | Cek status Lambda & akses bucket S3 (`HeadBucket`) | `200` | `503` |
| `POST /events/{eventId}/tickets` | Pesan tiket baru (`reserved`) + *HMAC signature* | `201` | `400`, `409` |
| `GET /events/{eventId}/tickets` | Daftar tiket per acara (`limit` via `MaxKeys`) | `200` | `400` |
| `GET /events/{eventId}/tickets/{ticketId}` | Lihat detail & validasi tiket | `200` | `404` |
| `PUT /events/{eventId}/tickets/{ticketId}` | Ubah `holderName` atau status (`paid`, `checked-in`) | `200` | `400`, `401`, `403`, `404`, `409` |
| `DELETE /events/{eventId}/tickets/{ticketId}` | Batalkan tiket (`cancelled`, *soft delete*) | `200` | `404`, `409` |

Kode error standar: `VALIDATION_ERROR` (`400`), `UNAUTHORIZED` (`401`), `INVALID_SIGNATURE` (`403`), `NOT_FOUND` (`404`), `EVENT_CLOSED` (`409`), `QUOTA_EXCEEDED` (`409`), `TICKET_EXPIRED` (`409`), `INVALID_TRANSITION` (`409`), `CONCURRENT_MODIFICATION` (`409`).

---

## 8. Arsitektur, IAM, dan keamanan

- **Region & Compute:** `us-east-1`, **AWS Lambda** (`python3.12`, tanpa VPC agar tidak butuh NAT Gateway).
- **HTTPS Endpoint:** **Lambda Function URL** (`AuthType: NONE` dengan izin `lambda:InvokeFunctionUrl`) menyediakan TLS/HTTPS resmi dari AWS.
- **IAM & Storage Permissions:**
  - Kedua fungsi Lambda (`ticket-api-fn` dan `ticket-audit-fn`) berjalan menggunakan **`LabRole`** (`arn:aws:iam::<account>:role/LabRole`).
  - Bucket S3 dibuat **private** (`BlockPublicAcls`, `BlockPublicPolicy`, *server-side encryption* SSE-S3 aktif); hanya Lambda melalui IAM role yang dapat membaca/menulis objek.
  - S3 mengizinkan `lambda:InvokeFunction` pada `ticket-audit-fn` melalui *resource-based policy* (`aws lambda add-permission`).
- **Rahasia Aplikasi:** `ADMIN_API_KEY` dan `HMAC_SECRET` disuntikkan melalui *Lambda Environment Variables* saat deployment, tidak di-hardcode di Git.

---

## 9. Rencana pengujian

| No | Skenario | Hasil yang diharapkan | Aturan |
|---|---|---|---|
| T1 | `GET /health` dan `POST` → `GET` satu tiket & `GET` daftar tiket | Lambda & S3 terhubung, tiket tersimpan dengan `signature` | — |
| T2 | Set `EVENT_QUOTA=2`, kirim 3 pesanan valid | Dua `201 reserved`, yang ketiga `409 QUOTA_EXCEEDED` | R1 |
| T3 | Kirim `POST` dua kali dengan `Idempotency-Key` sama | Hanya 1 objek di S3 (`IfNoneMatch='*'`), response konsisten | R2 |
| T4 | `PUT` status `paid` tanpa/salah `X-API-Key` vs key benar | `401` jika salah, `200 paid` jika benar & belum lewat `expiresAt` | R4, R6 |
| T5 | `PUT` `checked-in` dengan `signature` palsu | `403 INVALID_SIGNATURE` | R3, R7 |
| T6 | Dua request `PUT` `checked-in` dikirim bersamaan | Satu `200 checked-in`, satu ditolak `409` (`IfMatch=etag`) | R7 |
| T7 | `DELETE` dua kali pada tiket yang sama | Panggilan pertama `200 cancelled`, panggilan kedua `409` | R9 |
| T8 | `PUT` ke `paid` atau `checked-in` pada tiket `cancelled` | `409 INVALID_TRANSITION` | R8 |
| T9 | Cek CloudWatch Logs `ticket-audit-fn` setelah `POST`/`PUT` | Log audit asinkron dari S3 Event Notification tercatat | R10 |

---

## 10. Struktur repo yang direncanakan

```
microservices/
├── README.md
├── .gitignore
├── docs/
│   ├── architecture.png
│   ├── design-brief.md
│   └── event-ticketing-design.md
├── src/
│   ├── __init__.py
│   ├── api_handler.py      # Lambda 1: Router Function URL + 4 CRUD + /health + S3 conditional writes
│   ├── audit_handler.py    # Lambda 2: Consumer S3 Event Notification untuk audit log
│   └── ticket_crypto.py    # Helper HMAC-SHA256 signature & verifikasi
├── scripts/
│   ├── aws_setup.sh        # Provisioning S3 bucket, 2 Lambda, Function URL, & S3 trigger (us-east-1)
│   └── cleanup.sh          # Hapus resource setelah pengujian
├── tests/
│   └── test_api.sh         # Uji curl end-to-end T1-T8 ke Lambda Function URL
└── evidence/               # Screenshot AWS Console (Lambda, Function URL, S3, CloudWatch) & output tes
```

