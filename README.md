# Bible Study Website

Website học Kinh Thánh tập trung vào trải nghiệm đọc và suy ngẫm tối giản (*Editorial Calm / Quiet Reading Sanctuary*), gồm 2 trang cốt lõi:

1. **Side-by-Side Bible Study (`/study`)** — Chia đôi màn hình:
   - **Bên trái:** Đọc Kinh Thánh (chọn sách/chương, chuyển bản dịch VI / EN / Song song, highlight 4 màu, ghi chú, chỉnh font/cỡ chữ/theme).
   - **Bên phải:** Câu hỏi & trả lời học Kinh Thánh (gợi ý suy ngẫm dạng accordion, khung OIA, cross-reference hai chiều với câu Kinh Thánh, tự động lưu offline-first).
2. **Video Study (`/video`)** — Nhúng video YouTube kèm phụ đề CC chạy animation phía dưới:
   - Đồng bộ thời gian thực qua **YouTube IFrame Player API** (`cc_load_policy: 0` để tắt CC mặc định).
   - Hiệu ứng karaoke highlight mượt theo dòng/từ, smart auto-scroll (tự tạm dừng khi người dùng cuộn lên), click để tua, A–B loop, song ngữ EN/VI, và lưu trích dẫn `[mm:ss]` vào sổ ghi chú.

## Tài liệu & Sketches (Google Stitch)

- Ý tưởng UI/UX, bảng màu, typography, kiến trúc kỹ thuật và lộ trình MVP: [docs/CONCEPT.md](docs/CONCEPT.md)
- Frontier UI/UX Blueprint (benchmark từ Readwise Reader, Dwell, BibleProject, Apple Music Lyrics, Descript & Snipd): [docs/FRONTIER_UX_BLUEPRINT.md](docs/FRONTIER_UX_BLUEPRINT.md)
- Sketch Trang 1 v1 (`/study` — bản đầy đủ): [docs/sketches/study-side-by-side.png](docs/sketches/study-side-by-side.png)
- Sketch Trang 2 v1 (`/video` — bản đầy đủ): [docs/sketches/video-animated-cc.png](docs/sketches/video-animated-cc.png)
- Sketch Trang 1 **v2 Tối giản** (`/study` — khuyến nghị): [docs/sketches/v2-study-minimal.png](docs/sketches/v2-study-minimal.png)
- Sketch Trang 2 **v2 Tối giản** (`/video` — khuyến nghị): [docs/sketches/v2-video-minimal.png](docs/sketches/v2-video-minimal.png)

## Tech stack đề xuất

- **Frontend:** Next.js (App Router) hoặc Vite + React + TypeScript
- **Styling & UI:** Tailwind CSS v4, Radix UI / shadcn/ui, Lucide Icons
- **Animation:** CSS transitions (karaoke highlight 60fps) + Framer Motion (indicator, popover, bottom sheet)
- **State & Storage:** Zustand + `localStorage` / IndexedDB (mở rộng Supabase cho Cloud Sync)
- **Dữ liệu Kinh Thánh:** [Free Use Bible API (`bible.helloao.org`)](https://bible.helloao.org) (có bản `vie_1934`, miễn phí, không cần API key) hoặc JSON static (`thiagobodruk/bible`, `MaatheusGois/bible`)

## Cấu trúc dự kiến

```text
BibleStudyWebsite/
├── docs/
│   └── CONCEPT.md          # Nghiên cứu UI/UX, kiến trúc & roadmap
├── public/data/
│   ├── bible/              # JSON Kinh Thánh (VI / EN)
│   ├── studies/            # Câu hỏi & cross-reference theo sách/chương
│   └── videos/             # Danh sách bài học + phụ đề (.json/.vtt)
└── src/                    # (sẽ khởi tạo ở bước scaffold)
```

## Lộ trình MVP

1. **Giai đoạn 1 — Design System:** Khởi tạo app, fonts (`Source Serif 4`, `Be Vietnam Pro`, `JetBrains Mono`), 3 theme (`Light / Sepia / Dark`).
2. **Giai đoạn 2 — Trang 1 (`/study`):** Resizable split-pane, đọc song ngữ, highlight/note, câu hỏi + autosave + cross-reference 2 chiều.
3. **Giai đoạn 3 — Trang 2 (`/video`):** YouTube IFrame API, Animated CC karaoke, smart auto-scroll, import `.srt/.vtt`, lưu trích dẫn.
4. **Giai đoạn 4 — Polish:** Mobile responsive, phím tắt, Focus Mode, Export Markdown/Print PDF.
