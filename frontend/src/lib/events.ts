export interface EventInfo {
  id: string;
  title: string;
  category: string;
  dateLabel: string;
  timeLabel: string;
  venue: string;
  organizer: string;
  summary: string;
  highlights: string[];
  schedule: { time: string; topic: string; speaker: string }[];
  tiers: {
    REG: { name: string; priceLabel: string; perks: string };
    VIP: { name: string; priceLabel: string; perks: string };
  };
}

export const EVENTS: EventInfo[] = [
  {
    id: "seminar-cloud-2026",
    title: "Seminar Cloud Computing 2026: Arsitektur Serverless Modern",
    category: "Teknologi & Cloud",
    dateLabel: "Sabtu, 12 Desember 2026",
    timeLabel: "09:00 – 15:30 WIB",
    venue: "Auditorium Grha Sabha Kampus & Live Stream",
    organizer: "Himpunan Mahasiswa Teknologi Informasi",
    summary:
      "Pelajari cara membangun layanan cloud berskala tinggi tanpa mengelola server secara langsung. Mulai dari desain event-driven, keamanan IAM, hingga studi kasus penanganan lonjakan traffic saat ticket war.",
    highlights: [
      "E-Sertifikat resmi untuk seluruh peserta yang melakukan check-in",
      "Sesi live architecture walkthrough & tanya jawab langsung",
      "Materi slide dan repositori studi kasus siap pakai",
    ],
    schedule: [
      {
        time: "09:00 – 09:45",
        topic: "Registrasi Ulang & Check-in QR di Pintu Masuk",
        speaker: "Panitia Gatekeeper",
      },
      {
        time: "10:00 – 11:30",
        topic: "Merancang Sistem Event-Driven Tanpa Server",
        speaker: "Tim Arsitektur Cloud",
      },
      {
        time: "13:00 – 14:30",
        topic: "Keamanan API, Optimistic Locking & Anti-Fraud Check-in",
        speaker: "Praktisi Cloud Security",
      },
      {
        time: "14:30 – 15:30",
        topic: "Panel Diskusi & Networking",
        speaker: "Seluruh Pembicara",
      },
    ],
    tiers: {
      REG: {
        name: "Regular Pass",
        priceLabel: "Gratis",
        perks: "Akses seluruh sesi utama & E-Sertifikat",
      },
      VIP: {
        name: "VIP Pass",
        priceLabel: "Rp 50.000",
        perks: "Kursi barisan depan, modul eksklusif & prioritas check-in",
      },
    },
  },
  {
    id: "workshop-serverless-2026",
    title: "Workshop Hands-On: Microservices & Cloud Storage",
    category: "Workshop Praktik",
    dateLabel: "Minggu, 20 Desember 2026",
    timeLabel: "13:00 – 17:00 WIB",
    venue: "Lab Komputasi Terpadu Lt. 3",
    organizer: "Komunitas Cloud Kampus",
    summary:
      "Sesi praktik langsung membangun REST API skalabel, validasi tanda tangan digital, dan mekanisme audit asinkron untuk aplikasi web modern.",
    highlights: [
      "Praktik langsung deploy layanan dari nol",
      "Pendampingan mentor selama sesi berlangsung",
      "Snack sore dan sertifikat keikutsertaan",
    ],
    schedule: [
      {
        time: "13:00 – 13:30",
        topic: "Check-in Peserta & Persiapan Environment",
        speaker: "Tim Mentor",
      },
      {
        time: "13:30 – 15:30",
        topic: "Implementasi Endpoint CRUD & Atomic Conditional Writes",
        speaker: "Lead Cloud Engineer",
      },
      {
        time: "15:30 – 17:00",
        topic: "Uji Ketahanan Sistem & Pemulihan Layanan",
        speaker: "Tim Mentor",
      },
    ],
    tiers: {
      REG: {
        name: "Regular Seat",
        priceLabel: "Rp 25.000",
        perks: "Akses workshop & repositori latihan",
      },
      VIP: {
        name: "VIP Seat",
        priceLabel: "Rp 75.000",
        perks: "Review kode 1-on-1 & paket merchandise",
      },
    },
  },
];

