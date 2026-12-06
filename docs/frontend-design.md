# Event Ticketing & QR Check-in: Rancangan Frontend (Next.js + Tailwind CSS)

Dokumen ini menjelaskan rancangan antarmuka web (*frontend*) untuk sistem **Event Ticketing & QR Check-in** menggunakan **Next.js + Tailwind CSS**, yang berkomunikasi langsung dengan backend Serverless (**Lambda Function URL + AWS Lambda + Amazon S3**).

---

## 1. Ringkasan & Prinsip Arsitektur

- **Stack Frontend:** Next.js (App Router) + Tailwind CSS di direktori `frontend/`.
- **Prinsip *Decoupled* (Tidak Merusak Arsitektur Backend):**
  - Frontend **hanya** bertindak sebagai *client* yang mengirim request HTTP (`fetch`) ke `NEXT_PUBLIC_API_URL` (**Lambda Function URL**).
  - Frontend **tidak** mengakses Amazon S3 secara langsung dan **tidak** menyimpan `ADMIN_API_KEY` maupun `HMAC_SECRET` di dalam kode atau Next.js API Routes.
  - Dengan pola ini, seluruh logika kuota, *idempotency*, *optimistic locking* (`IfMatch=etag`), validasi `HMAC-SHA256`, dan *event-driven audit* tetap berjalan 100% di AWS Lambda.
- **Konfigurasi CORS Backend:** `Lambda Function URL` diaktifkan CORS (`AllowOrigins: ["*"]`, `AllowMethods: ["GET", "POST", "PUT", "DELETE"]`, `AllowHeaders: ["Content-Type", "Idempotency-Key", "X-API-Key"]`) agar browser dapat memanggil API secara langsung.

---

## 2. Daftar Halaman & Komponen UI

### 2.1 Halaman Peserta (`/`)
Halaman utama untuk peserta acara memesan dan mengelola tiketnya sendiri:
1. **Header & Status Koneksi Backend:**
   - Menampilkan badge status API dari `GET /health` (*Connected to S3* hijau jika `200`, merah jika `503`).
   - Pemilih `eventId` (default: `seminar-cloud-2026`).
2. **Form Pemesanan Tiket (`POST /events/{eventId}/tickets`):**
   - Input `holderName` (nama lengkap), `holderContact` (nomor HP 6–32 digit), dan pilihan `tier` (`REG` / `VIP`).
   - Browser otomatis membuat `Idempotency-Key` (UUID) per percobaan submit agar klik ganda tidak menghasilkan tiket duplikat.
   - Menampilkan pesan error yang jelas jika gagal (misalnya `409 QUOTA_EXCEEDED` atau `409 EVENT_CLOSED`).
3. **Kartu E-Ticket & QR Code (`GET /events/{eventId}/tickets/{ticketId}`):**
   - Muncul setelah pemesanan berhasil atau melalui form *Cari Tiket* (`ticketId`).
   - Menampilkan `ticketId`, `holderName`, `tier`, badge `status` (`reserved`, `paid`, `checked-in`, `cancelled`, `expired`), dan `expiresAt`.
   - Menampilkan **QR Code** (berisi JSON `{"eventId", "ticketId", "signature"}`) serta tombol salin `ticketId` dan `signature` untuk simulasi *check-in*.
   - **Aksi Peserta:**
     - **Ubah Nama** (`PUT` `{"holderName": "..."}`) — aktif hanya saat status `reserved`.
     - **Batalkan Tiket** (`DELETE`) — aktif saat status `reserved` atau `paid` (*soft delete* menjadi `cancelled`).

### 2.2 Halaman Panitia / Gatekeeper (`/admin`)
Halaman khusus panitia untuk verifikasi pembayaran dan *check-in* di pintu masuk acara:
1. **Panel Otorisasi Panitia:**
   - Input `X-API-Key` yang disimpan di *state / sessionStorage* browser (tidak di-hardcode di kode sumber).
2. **Ringkasan & Daftar Tiket Acara (`GET /events/{eventId}/tickets`):**
   - Menampilkan statistik ringkas jumlah tiket per status (`reserved`, `paid`, `checked-in`, `cancelled`).
   - Tabel daftar tiket beserta tombol *Refresh* dan filter status.
3. **Aksi Panitia:**
   - **Confirm Paid:** tombol pada tiket berstatus `reserved` untuk memanggil `PUT` `{"status": "paid"}` dengan header `X-API-Key`. Jika tiket melewati `expiresAt`, UI menampilkan pesan `409 TICKET_EXPIRED` dan status tiket terbarui menjadi `expired`.
   - **Scanner / Form Check-in:** input `ticketId` dan `signature` (atau tombol isi otomatis dari baris tabel/hasil QR) untuk memanggil `PUT` `{"status": "checked-in", "signature": "..."}`.
   - Menampilkan umpan balik spesifik untuk uji keamanan & konkurensi: `401 Unauthorized` (API Key salah), `403 Invalid Signature` (tiket palsu), atau `409 Concurrent Modification` (*double check-in* ditolak).

---

## 3. Alur Pengguna (*User Flow*)

### Alur 1: Pemesanan & Pembatalan oleh Peserta
1. User membuka `/` → frontend memanggil `GET /health` untuk memastikan Lambda & S3 aktif.
2. User mengisi `holderName`, `holderContact`, dan `tier`, lalu klik **Pesan Tiket** → `POST /events/{eventId}/tickets` dengan `Idempotency-Key`.
3. Backend mengembalikan `201 Created` → frontend menampilkan **Kartu E-Ticket + QR Code + Signature**.
4. Jika perlu, user dapat mengubah `holderName` (`PUT`) selama masih `reserved`, atau membatalkan tiket (`DELETE`) sehingga status berubah ke `cancelled`.

### Alur 2: Konfirmasi Bayar & Check-in oleh Panitia
1. Panitia membuka `/admin` dan memasukkan `X-API-Key`.
2. Frontend memuat daftar tiket via `GET /events/{eventId}/tickets`.
3. Untuk tiket `reserved`, panitia klik **Confirm Paid** → `PUT` `{"status": "paid"}` → status berubah menjadi `paid`.
4. Di pintu masuk, panitia memasukkan/memindai `ticketId` & `signature` peserta lalu klik **Check-in** → `PUT` `{"status": "checked-in", "signature": "..."}` → status berubah menjadi `checked-in` dan `checkedInAt` tercatat.
5. Di belakang layar, perubahan objek di S3 memicu `ticket-audit-fn` secara asinkron untuk mencatat log ke `audit/`.

---

## 4. Pemetaan Aksi UI ke Endpoint Backend

| Aksi di Frontend | Halaman | Method & Endpoint | Header Khusus | Status Sukses / Error Utama |
|---|---|---|---|---|
| Cek status sistem | `/` | `GET /health` | — | `200` / `503` |
| Pesan tiket baru | `/` | `POST /events/{eventId}/tickets` | `Idempotency-Key` | `201`, `200` / `400`, `409` |
| Cari / lihat detail tiket | `/` | `GET /events/{eventId}/tickets/{ticketId}` | — | `200` / `404` |
| Ubah `holderName` | `/` | `PUT /events/{eventId}/tickets/{ticketId}` | — | `200` / `400`, `409` |
| Batalkan tiket | `/` | `DELETE /events/{eventId}/tickets/{ticketId}` | — | `200` / `404`, `409` |
| Muat daftar tiket acara | `/admin` | `GET /events/{eventId}/tickets?limit=50` | — | `200` / `400` |
| Konfirmasi `paid` | `/admin` | `PUT /events/{eventId}/tickets/{ticketId}` | `X-API-Key` | `200` / `401`, `409` |
| Validasi `checked-in` | `/admin` | `PUT /events/{eventId}/tickets/{ticketId}` | `X-API-Key` | `200` / `401`, `403`, `409` |

---

## 5. Konfigurasi Environment & Struktur Folder

Konfigurasi frontend disimpan di `frontend/.env.local` (tidak di-commit ke Git):

```env
NEXT_PUBLIC_API_URL=https://<id>.lambda-url.us-east-1.on.aws
```

Struktur folder yang direncanakan:

```
frontend/
├── package.json
├── next.config.ts
├── .env.local                  # Berisi NEXT_PUBLIC_API_URL (gitignored)
└── src/
    ├── app/
    │   ├── layout.tsx          # Layout & navigasi Peserta (/) / Panitia (/admin)
    │   ├── page.tsx            # Halaman Peserta: pesan, lihat QR, ubah nama, batal
    │   └── admin/
    │       └── page.tsx        # Halaman Panitia: daftar tiket, confirm paid, check-in
    └── lib/
        └── api.ts              # Wrapper fetch() ke Lambda Function URL
```

