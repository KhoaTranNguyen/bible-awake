# Ý tưởng UI/UX & Kiến trúc — Bible Study Website

Tài liệu tổng hợp từ nghiên cứu UI/UX (Gemini Helium) và khảo sát nguồn dữ liệu / kỹ thuật web.

---

## 1. Định hướng UI/UX & Thẩm mỹ

### Phong cách tổng thể: *Editorial Calm / Quiet Reading Sanctuary*
- Lấy cảm hứng từ *Readwise Reader / Notion / Apple Books*: nhiều khoảng trắng, tương phản dịu mắt, loại bỏ mọi thành phần thừa để tập trung vào việc đọc và suy ngẫm.
- **Top Navigation** mỏng (~52px), sticky: Logo · Chuyển nhanh `Đọc & Học` | `Video Study` · Chọn sách/bài học · Cài đặt đọc (Font, Cỡ chữ, Theme).

### Bảng màu (3 chế độ: Light / Sepia / Dark)

| Token | Light (Giấy trắng ấm) | Sepia (Giấy cổ điển) | Dark (Tối dịu mắt) |
|---|---|---|---|
| `--bg-canvas` | `#FAF9F6` | `#F4ECD8` | `#121210` |
| `--bg-panel` | `#FFFFFF` | `#EFE5CD` | `#1A1916` |
| `--text-primary` | `#1F1E1A` | `#3B2F23` | `#E8E3D9` |
| `--text-muted` | `#6E6A61` | `#7A6A56` | `#9E978B` |
| `--accent` | `#7C5C38` | `#8A4F2B` | `#C9A46B` |
| `--highlight-active` | `#FBF0C4` | `#E8D49E` | `#3B311B` |
| `--border-subtle` | `#E7E3DA` | `#DFD2B5` | `#2C2A25` |

- **Highlight câu Kinh Thánh:** 4 màu pastel bán trong suốt (Vàng suy ngẫm, Xanh lá hứa hẹn, Xanh dương lẽ thật, Hồng/Cam lưu ý), đảm bảo độ tương phản chữ ≥ 4.5:1 trên cả 3 theme.

### Typography (Tối ưu dấu tiếng Việt)
- **Nội dung Kinh Thánh (Serif):** `Source Serif 4` (ưu tiên — dấu chồng tiếng Việt rõ, cân bằng), tùy chọn `Lora` hoặc `Merriweather`.
  - Cỡ chữ mặc định `18px–19px` (tùy chỉnh `15px–26px`), `line-height: 1.72`, `max-width: 62ch–68ch`.
  - Số câu dạng `superscript` nhỏ (`0.68em`), font sans-serif, màu `--text-muted`.
- **UI, Câu hỏi, Phụ đề & Ghi chú (Sans-serif):** `Be Vietnam Pro` hoặc `Inter`.
- **Timestamp / Mã tham chiếu (Mono):** `JetBrains Mono` (`tabular-nums`) để đồng bộ thời gian không bị giật ngang.

### Micro-interactions & Responsive
- **Micro-interactions:** Transition highlight mềm (`180ms ease`), autosave badge tinh tế (`Đang lưu...` → `✓ Đã lưu`), thanh chia resizable split-pane (lưu tỷ lệ vào `localStorage`), Focus Mode (`F`).
- **Mobile (< 768px):**
  - *Trang 1:* Chuyển sang **Bottom Tab Switcher** (`Kinh Thánh` | `Câu hỏi`) hoặc **Draggable Bottom Sheet**.
  - *Trang 2:* Video sticky trên cùng (`aspect-video`), phụ đề cuộn độc lập bên dưới để dễ chạm tua dòng.

---

## 2. Tính năng nổi bật

### Trang 1 — Side-by-Side Bible Study
1. **Cross-reference hai chiều:** Click câu hỏi bên phải → cuộn mượt & sáng viền câu Kinh Thánh bên trái (`Giăng 3:16–18`). Ngược lại, click câu có dấu chấm bên lề → highlight câu hỏi tương ứng.
2. **Inline Floating Selection Menu:** Bôi đen đoạn text → popover gọn gồm `Highlight (4 màu)` · `Thêm Note` · `Sao chép kèm tham chiếu` · `Đính kèm vào câu trả lời`.
3. **Bản dịch song ngữ:** `VI only`, `EN only`, hoặc `Song song` (câu VI trên, câu EN mờ nhẹ bên dưới).
4. **Guided Prompts & Khung OIA:** Nút `Xem gợi ý` dạng accordion (không lộ đáp án ngay) + gắn nhãn *Quan sát (O) – Giải nghĩa (I) – Áp dụng (A)*.
5. **Offline-first & Export:** Tự lưu `localStorage`/IndexedDB, xuất **Markdown / Print PDF** đẹp. Sẵn sàng đồng bộ Cloud (Supabase) ở giai đoạn sau.
6. **Phím tắt:** `[` / `]` chuyển chương, `Alt + T` đổi bản dịch, `Ctrl + K` nhảy nhanh sách/chương (vd: `rm 8` → Rô-ma 8), `F` bật Focus Mode.

### Trang 2 — Video Study (YouTube Embed + Animated CC)
1. **Karaoke Word/Line Highlight:** Đồng bộ theo `YouTube IFrame Player API` (`player.getCurrentTime()` qua `requestAnimationFrame`), tắt CC gốc (`cc_load_policy: 0`). Nếu phụ đề chỉ có mốc thời gian theo dòng (`.srt`/`.vtt`), tự nội suy mượt theo tỷ lệ ký tự.
2. **Smart Auto-Scroll:** Giữ dòng đang phát ở vùng 1/3 trên của khung phụ đề; tạm dừng khi người dùng tự cuộn chuột và hiện nút nổi `↓ Quay lại đoạn đang phát`.
3. **Click-to-Seek & A–B Loop:** Click bất kỳ dòng phụ đề để tua tới đúng giây; bật lặp `A–B` trên 1 câu để nghe kỹ.
4. **Song ngữ EN/VI:** Chuyển giữa `VI`, `EN`, và `Song ngữ` + tùy chọn ẩn/hiện timestamp.
5. **One-click Clip Quote:** Lưu dòng phụ đề kèm tiêu đề bài và timestamp `[04:12]` vào sổ ghi chú; click lại timestamp để mở đúng giây video.
6. **Tìm kiếm trong Transcript & Mini-player:** Lọc nhanh từ khóa; thu nhỏ video thành PiP khi kéo xuống đọc ghi chú.
7. **Import phụ đề linh hoạt:** Ngoài bài học có sẵn, hỗ trợ dán `YouTube URL` + tải/dán file `.srt` / `.vtt` / `.json` (tránh lỗi CORS khi fetch timedtext trực tiếp từ trình duyệt).

---

## 3. Nguồn dữ liệu & Lưu ý kỹ thuật

- **Kinh Thánh miễn phí (JSON):**
  - **Free Use Bible API (`bible.helloao.org`)** — không cần API key, không giới hạn rate limit; có bản tiếng Việt truyền thống **`vie_1934`** (1923/1925 / eBible.org). Endpoint danh mục: `https://bible.helloao.org/api/v1/translations.json`.
  - **Static JSON repo (offline-first):** `MaatheusGois/bible` (MIT, có hỗ trợ `vi`), `thiagobodruk/bible` (80+ ngôn ngữ).
- **YouTube Animated Subtitles:**
  - Dùng **YouTube IFrame Player API** với `playerVars: { cc_load_policy: 0 }`.
  - Track `getCurrentTime()` bằng `requestAnimationFrame` khi `YT.PlayerState.PLAYING`, dừng khi pause/buffering để tiết kiệm CPU.
  - Dùng `AnimatePresence` (Framer Motion) hoặc CSS transitions mượt cho active cue; không gọi trực tiếp YouTube timedtext từ browser (vướng CORS) — lưu JSON tĩnh trong `public/data/videos/` hoặc cho người dùng import `.srt`/`.vtt`.

---

## 4. Kiến trúc & Lộ trình MVP

```text
[Trang 1: /study]
  Bible JSON (VI/EN) + Study Questions + Cross-Ref Map
        └──> Split-Pane UI ──> Zustand Store ──> localStorage / IndexedDB ──> (v2) Supabase

[Trang 2: /video]
  YouTube URL / Lessons ──> YouTube IFrame API (getCurrentTime via rAF)
  Subtitle JSON (EN/VI) ──> Active Cue + Word Interpolator ──> Animated CC List & Saved Quotes
```

1. **Giai đoạn 1 (2–3 ngày):** Scaffold app, Tailwind v4, fonts tiếng Việt, 3 theme (`Light / Sepia / Dark`), TopNav & ReadingSettingsPopover.
2. **Giai đoạn 2 (4–5 ngày):** Trang 1 (`/study`) với 1–2 sách mẫu song ngữ, resizable split-pane, highlight 4 màu, note, cross-reference 2 chiều, autosave.
3. **Giai đoạn 3 (4–5 ngày):** Trang 2 (`/video`) với YouTube IFrame API, Animated CC karaoke, smart auto-scroll, click-to-seek, song ngữ, import `.srt`/`.vtt`, lưu trích dẫn.
4. **Giai đoạn 4 (3–4 ngày):** Responsive mobile, phím tắt, Focus Mode, tìm kiếm transcript, Export Markdown / Print PDF.
