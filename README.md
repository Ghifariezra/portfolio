# Flokas Portfolio API

API backend untuk Flokas (portfolio) yang dibangun dengan menggunakan arsitektur Cloudflare Workers dan Hono framework.

## Tech Stack
- **Framework**: Hono
- **Environment**: Cloudflare Workers
- **Database / Auth**: Supabase
- **Validation**: Zod
- **JWT**: jose
- **Linter & Formatter**: Biome
- **Language**: TypeScript

## Fitur Utama & Modul
Proyek ini mengadopsi struktur modular (`lib/modules/`) untuk maintainability:
- **User**: Otentikasi dan manajemen user (Login bypass, proteksi JWT).
- **Projects & Blogs**: Manajemen konten portofolio.
- **Schedules, Resume, & Taxonomies**: Pengelolaan data referensi dan jadwal.
- **Messages & Collaborators**: Menangani kontak & rekan kerja.
- **Batch Jobs & Locks**: Sistem job background.

**Keamanan**: 
Endpoint mutasi data (POST, PUT, DELETE) diamankan dengan JWT Authentication, kecuali untuk beberapa public bypass seperti Contact Form (`PUT /api/v1/messages`) dan Authentication (`/api/v1/user/login`). Semua permintaan GET dibuat dengan read-only bypass di router utama.

## Scripts

```bash
# Install seluruh dependency
pnpm install

# Menjalankan development server lokal lewat Wrangler
pnpm run dev

# Format, Lint, dan Check Code menggunakan Biome
pnpm run format
pnpm run lint
pnpm run check
pnpm run fix

# Deploy ke Cloudflare Workers
pnpm run deploy

# Generate/Sync tipe data untuk bindings lingkungan Cloudflare
pnpm run cf-typegen
```

## Struktur Proyek

```
lib/
├── config/     # Konfigurasi Supabase & Environment variables
├── core/       # Core app contexts & standar response Controllers / Services
├── middleware/ # Auth, CORS, Logger, Secure Headers
├── modules/    # Modul API (Batch Job, Blog, dsb.)
└── shared/     # Skema Zod & Global Types 
src/
└── index.ts    # Main entry point Cloudflare Worker + Hono
```
