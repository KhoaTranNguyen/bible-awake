# Frontier UI/UX Blueprint — BibleStudyWebsite

Tổng hợp nghiên cứu từ **agy2 (Gemini Helium)** dựa trên các chuẩn thiết kế frontier: **Readwise Reader**, **Dwell**, **BibleProject**, **Apple Music Synced Lyrics**, **Descript**, và **Snipd**.

Mục tiêu: Biến việc học Kinh Thánh từ cảm giác *"trang tra cứu / sách giáo khoa cũ"* thành **một không gian tĩnh lặng đẳng cấp editorial** — đọc sâu như *Readwise Reader*, tĩnh lặng ấm áp như *Dwell*, trực quan như *BibleProject*, và phụ đề video mượt như *Apple Music Lyrics + Snipd*.

---

## 1. Bảng ánh xạ Benchmark Frontier → Tính năng cụ thể

| Frontier App | Nguyên tắc vàng học hỏi | Ứng dụng vào BibleStudyWebsite |
|---|---|---|
| **Readwise Reader** | Sidenote margin (Tufte), ink-on-paper highlight, keyboard-first, action tags | Cột phải `/study` là *margin studio* cố định (không popup che chữ); 4 màu highlight mực trầm; `↑/↓` hoặc `J/K`, `H` highlight, `N` note, `[`/`]` thu mở panel; tag nhẹ (`#lẽ-thật`, `#áp-dụng`). |
| **Dwell** | Typography-first, dark-mode ấm, ambient calm, touch target rộng | Nền tối ấm (`#121210`, không dùng `#000` lạnh), padding thoáng, thanh điều khiển gọn, font serif Việt sắc nét (`Source Serif 4`). |
| **BibleProject** | Mạch truyện liên kết (narrative) thay vì danh sách câu rời rạc | Header mỗi sách/chương có dải thẻ ngữ cảnh ngắn (*Bối cảnh · Ý chính · Video giải thích*) mở nhanh sang `/video` đúng bài giảng liên quan. |
| **Apple Music Lyrics** | Depth-of-field blur, opacity falloff, spring scroll, gradient edge mask, word fill | Khung phụ đề `/video`: dòng active nét + scale `1.02`, các dòng xa mờ dần có chủ đích, cuộn spring physics, edge mask mờ 2 đầu, karaoke fill trái → phải. |
| **Descript & Snipd** | Text là bề mặt điều khiển chính, micro-chapters, one-tap "Snip" | Click bất kỳ dòng phụ đề để tua video; chip *Chapters* ngang để nhảy ý lớn; nút **Snip** một chạm lưu câu nói + timestamp `[04:12]` thành quote card liên kết ngược về sổ ghi chú `/study`. |

---

## 2. "WOW Factor" — Trang 1 (`/study`: Side-by-Side Bible Study)

### Bố cục & Visual Hierarchy (Tufte Split-Pane)
- **Tỷ lệ mặc định desktop:** `56%` Kinh Thánh (trái) | `44%` Margin Studio (phải), kéo thả mượt `40%–70%`. Có nút ẩn cột phải để vào **Sanctuary Reading Mode**.
- **Nhịp thở (Spacing):** Cột trái khóa `max-width: 64ch`, lề trong thoáng (`px-10 md:px-14 py-12`), không viền khung nặng — chỉ dùng 1 đường hairline `1px` (`--border-subtle`).
- **Sidenote anchor dots:** Chấm nhỏ `6px` (`--accent`, opacity `50%`) ở lề trái ngoài vùng chữ (*hanging gutter*) báo hiệu câu có câu hỏi/ghi chú — không chèn badge vào giữa dòng.

### Ink-on-Paper Highlight & Bi-directional Tether
- Highlight phủ `82%` chiều cao chữ (kiểu bút dạ quang trên giấy thật):
  - **Light:** Vàng ấm `rgba(243, 214, 122, 0.42)`, San hô trầm `rgba(232, 165, 146, 0.36)`, Xanh dương dịu `rgba(148, 189, 224, 0.34)`, Xanh lá sage `rgba(166, 206, 174, 0.36)`.
  - **Dark:** Alpha thấp (`0.22–0.28`) để chữ kem `#E8E3D9` luôn rõ nét.
- **Bi-directional Tether:** Hover/focus vào `QuestionCard` cột phải → các câu Kinh Thánh liên quan (`Giăng 3:16–18`) ở cột trái sáng bằng dải viền trái `2px` (`--accent`) + nền ấm rất nhẹ và cuộn mượt vào vùng nhìn.

### Keyboard-First Flow & States
- Phím tắt: `J/K` (`↓/↑`) chuyển mục · `H` highlight · `N` ghi chú · `T` đổi bản dịch `VI → EN → Song song` · `[`/`]` đóng mở panel phải · `⌘K / Ctrl+K` Command Palette (`g 3` → Giăng 3).
- **Empty / Loading / Saved states:** Hướng dẫn 2 dòng gọn gàng; skeleton đúng `line-height: 1.72` (chống CLS); micro-indicator góc phải (`Đang lưu...` → `Đã lưu` mờ dần sau 2s).

---

## 3. "WOW Factor" — Trang 2 (`/video`: YouTube + Animated CC)

### Ambient Cinema Backdrop
- Sau khung player đặt 2 radial gradient mờ (`blur(90px)`, opacity `0.18–0.28`) lấy tông màu dịu từ thumbnail bài học — cảm giác rạp chiếu tĩnh lặng, bo góc `rounded-2xl`, viền trong `1px solid rgba(255,255,255,0.08)`.

### Apple Music-Grade Depth-of-Field Synced Captions
```css
mask-image: linear-gradient(
  to bottom,
  transparent 0%,
  black 16%,
  black 82%,
  transparent 100%
);
```
Phân tầng độ sâu theo khoảng cách `d = |index - activeIndex|`:
- `d === 0` (đang phát): `opacity: 1`, `blur(0px)`, `scale(1.02)`, weight `600`, `transformOrigin: left center`.
- `d === 1`: `opacity: 0.45`, `blur(1.2px)`, `scale(0.99)`.
- `d === 2`: `opacity: 0.24`, `blur(2.8px)`, `scale(0.97)`.
- `d >= 3`: `opacity: 0.14`, `blur(4px)`, `scale(0.96)`.
- **UX Hover:** Khi người dùng rê chuột vào vùng phụ đề → tạm gỡ blur về `0px` và nâng opacity tối thiểu lên `0.55` để quét mắt và click tua cực dễ.

### Word-by-Word Karaoke Fill & One-Tap Snip
- **Karaoke fill:** Dùng `background-clip: text` với `linear-gradient` chạy ngang theo tiến độ `0% → 100%` (cập nhật qua `requestAnimationFrame` / CSS var `--progress`). Nếu `.srt/.vtt` chỉ có mốc dòng, tự chia trọng số theo `word.length`.
- **Chapter Pills:** Chip ngang gọn nhảy nhanh theo ý lớn.
- **One-Tap Snip & Loop:** Hover dòng phụ đề hiện 2 nút nổi bên phải (`Loop` + `Snip` lưu thẳng quote + `[04:12]` vào `Shared Notes Store`).
- **Smart Spring Scroll:** Giữ dòng active ở `34%` từ đỉnh container; tạm ngắt 6s khi user tự cuộn và hiện pill nổi `↓ Quay lại đoạn đang phát`.

---

## 4. Motion Language & Thông số kỹ thuật

Triết lý: **Weighted Calm** (trầm tĩnh có trọng lượng, không nảy hoạt hình).
- Easing UI/popover/highlight: `cubic-bezier(0.22, 1, 0.36, 1)`.
- Easing panel/Focus mode: `cubic-bezier(0.32, 0.72, 0, 1)`.
- Spring cuộn phụ đề / active indicator: `stiffness: 280, damping: 32, mass: 1`.
- Spring hover / popover nhỏ: `stiffness: 420, damping: 36, mass: 0.8`.
- Duration: micro-feedback `120–160ms`, ink highlight `200–240ms`, panel transition `280–360ms`, backdrop crossfade `500–650ms`.
- **GPU & A11y:** Chỉ animate `transform`, `opacity`, `background-position`/CSS var; chỉ `blur` tối đa ~6–8 dòng gần viewport; bọc `<MotionConfig reducedMotion="user">`.

---

## 5. Anti-Patterns PHẢI tránh

1. Gradient tím–xanh neon / glow chói / glassmorphism lạm dụng.
2. Card lồng card nhiều viền đậm và shadow dày.
3. Nền đen tuyệt đối `#000000` hoặc trắng gắt `#FFFFFF`.
4. Popup modal che kín văn bản khi ghi chú hoặc xem gợi ý.
5. Dòng Kinh Thánh tràn full-width (phải khóa `62–68ch`).
6. `line-height` tiếng Việt `< 1.55` làm dính dấu chồng (`ế, ắ, ổ`).
7. Auto-scroll cưỡng bức trong `/video` khi user đang cuộn đọc lại.
8. Font trang trí sến / thư pháp cho nội dung đọc chính.

---

## 6. Kiến trúc Frontend chốt: **Vite + React 19 + TypeScript**

Lý do chọn **Vite** thay vì Next.js ở giai đoạn này: cả 2 trang đều là interactive client workspace (split-pane, highlight, `rAF` sync YouTube, keyboard-first, localStorage/IndexedDB), không cần SSR nặng; HMR tức thì, bundle gọn, dễ tối ưu 60fps.

### Thư viện tối giản
- **Routing:** `react-router-dom` (`/study`, `/video`)
- **Styling:** Tailwind CSS v4 + CSS custom properties (Light / Sepia / Dark)
- **UI Primitives:** Radix UI (`Popover`, `Dialog`, `Tabs`, `Tooltip`, `Switch`) + `lucide-react` (stroke `1.5px`)
- **Split-pane:** `react-resizable-panels`
- **Motion:** `framer-motion` (`LazyMotion` + `domAnimation` + `MotionConfig`)
- **State & Local DB:** `zustand` (`persist`) + `idb-keyval`
- **Command Palette:** `cmdk`
- **Self-host Fonts:** `@fontsource/source-serif-4`, `@fontsource/be-vietnam-pro`, `@fontsource/jetbrains-mono`
