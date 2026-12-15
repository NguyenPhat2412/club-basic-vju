<div align="center">
  <img src="frontend/public/images/vju-logo.png" alt="VJU ClubHub Logo" width="72" />
  <h1>VJU ClubHub — Frontend Service</h1>
  <p><strong>Nhánh dịch vụ Frontend (<code>frontend</code>) — Next.js 16 · React 19 · TypeScript · Tailwind CSS 4 · TanStack Query 5 · STOMP WebSocket</strong></p>

  <p>
    <img src="https://img.shields.io/badge/Next.js-16_App_Router-111827?style=flat-square" alt="Next.js 16" />
    <img src="https://img.shields.io/badge/React-19_·_TypeScript-2563eb?style=flat-square" alt="React 19 · TypeScript" />
    <img src="https://img.shields.io/badge/Tailwind_CSS-4_·_60%2F30%2F10-b8031e?style=flat-square" alt="Tailwind CSS 4" />
    <img src="https://img.shields.io/badge/i18n-VI_·_EN_·_JA-0f172a?style=flat-square" alt="VI · EN · JA" />
    <img src="https://img.shields.io/badge/CI-frontend.yml-16a34a?style=flat-square" alt="Frontend CI" />
  </p>
</div>

---

## Vai trò của nhánh `frontend`

Nhánh `frontend` chỉ chứa cây mã nguồn ứng dụng web (`frontend/` và `.github/workflows/frontend.yml`) để đội phát triển Frontend tập trung phát triển giao diện, tối ưu Responsive (Desktop + Mobile), đa ngôn ngữ `VI / EN / JA` và kiểm thử unit/build trước khi gộp sang `stagging` / `main`.

---

## Kiến trúc &amp; Chuẩn mã nguồn

```text
frontend/src/
├── app/            # Next.js App Router (/home, /dashboard, /clubs, /events, /management, /schedule, /documents, /profile...)
├── api/            # REST API client phân miền, tự đính kèm X-XSRF-TOKEN & retry khi CSRF hết hạn
├── components/     # Thành phần UI theo domain (auth, club, event, task, directive, document, management, layout, shared, ui)
├── config/         # Cấu hình điều hướng & phân nhóm không gian làm việc
├── forms/          # Schema & chuẩn hoá dữ liệu biểu mẫu
├── hooks/          # TanStack Query 5 hooks, session & STOMP WebSocket realtime
├── i18n/           # Từ điển VI / EN / JA & mẫu dịch động
├── lib/            # HTTP client, routes, query-keys, error mapping, media helpers
├── providers/      # AppProviders, I18nContext, UnitContext
└── styles/         # Token màu Đỏ Seigaiha VJU & globals.css
```

- **Quy tắc module gọn (`< 400` dòng/tệp)**: Mỗi component/helper được tách nhỏ theo domain, không dồn god-component.
- **Chuẩn màu 60/30/10 &amp; Zero hardcoded hex**: Dùng hoàn toàn CSS design tokens (`primary`, `card`, `muted`, `border`...) trong `src/components/` và `src/forms/`.
- **Zero mock data**: Toàn bộ dữ liệu đọc trực tiếp từ Backend REST API &amp; STOMP WebSocket.
- **Đa ngôn ngữ VI / EN / JA**: Mọi chuỗi UI mới phải đồng bộ từ điển tiếng Anh và tiếng Nhật trong `src/i18n/`.

---

## Chạy nhanh Frontend trên máy

> Yêu cầu: **Node.js 20+**, **pnpm**, và Backend đang chạy tại `http://localhost:8080` (hoặc trỏ `NEXT_PUBLIC_API_URL` sang Staging API).

```bash
cd frontend

# 1. Cài đặt dependencies
pnpm install

# 2. Tạo file môi trường local (nếu cần đổi API URL)
cp .env.local.example .env.local

# 3. Khởi động dev server (http://localhost:3000)
pnpm dev
```

---

## Kiểm thử &amp; CI Gate

```bash
cd frontend
pnpm run lint        # ESLint (0 errors)
pnpm run typecheck   # TypeScript strict check
pnpm test            # Unit tests (i18n, 60/30/10 palette, forms, RBAC, LOC guard)
pnpm run build       # Next.js production build
```

Workflow kiểm thử tự động: [`.github/workflows/frontend.yml`](.github/workflows/frontend.yml).

---

## Tài liệu chi tiết cho Frontend

- **Kiến trúc &amp; hướng dẫn đầy đủ Frontend**: [`frontend/README.md`](frontend/README.md)
- **Quy ước cho AI / Contributor**: [`frontend/AGENTS.md`](frontend/AGENTS.md)
- **Tổng quan sản phẩm (Production)**: Nhánh [`main`](../../tree/main)
