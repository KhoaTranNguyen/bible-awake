# Kiểm toán Microcopy & Voice & Tone Charter — Lời Hằng Sống

Tổng hợp từ đội sub-agent (**Microcopy Inventory Auditor** + **UX Writing Strategist**) và chuẩn **NN/g**, **Duolingo UX Writing**, **Material / Apple HIG**, **Readwise**.

---

## 1. Voice & Tone Charter (4 nguyên tắc)

1. **Bạn đồng hành, không bục giảng:** Xưng **tụi mình / mình** (ở lời thoại nhân vật), gọi người học là **bạn**. Vui nhẹ ở `Lộ trình` / `Bé Lữ Khách`, tĩnh tại & sâu sắc ở phần đọc Kinh Thánh & suy ngẫm.
2. **Rõ ràng, ngắn gọn (NN/g):** 1 nhãn = 1 ý. Nút bấm ≤ 3–4 từ, nói thẳng hành động xảy ra tiếp theo.
3. **Không giáo điều, không jargon backend:** Bỏ *"chấm điểm thủ công"*, *"đã ghi nhận lựa chọn"*, lộ route `/study`, *"chip"*, *"IBS"* chưa giải thích.
4. **Không phán xét:** Thay *"Sai"* / *"Cần xong"* bằng **`Xem lại`**, **`Chưa khớp`**, **`Còn X thẻ`**.

---

## 2. Bảng thuật ngữ chuẩn (Glossary)

| Khái niệm | Dùng thống nhất | Tránh dùng |
|---|---|---|
| Đơn vị lật trong bộ thẻ | **Thẻ** (`Thẻ trước`, `Thẻ tiếp`, `Còn 2 thẻ`) | Không trộn `thẻ câu hỏi đọc`, `câu` trong cùng màn |
| Trạng thái hoàn thành | **Xong** (nhãn ngắn) / **Hoàn thành** (tiêu đề) | `Đã hoàn thành trọn vẹn` |
| Trạng thái chưa đúng | **Xem lại** / **Chưa khớp** | `Sai`, `Không đạt` |
| Tổng kết sau 3 bài | **Nhìn lại · Chặng 1** | Chỉ ghi `Rewind` tiếng Anh |
| Bước học | **Quan sát · Giải nghĩa · Áp dụng** | `Đọc` chung chung, `Tái hiện`, `Đóng khung` |
| Tự luận chờ xem | **Đã lưu · Chờ phản hồi** / **Chờ xem** | `Chờ chấm điểm thủ công` |
| Hành động tô màu câu | **Đánh dấu** | `highlight` |
| Chế độ màu nền ấm | **Giấy cũ** (hoặc **Vàng ấm**) | `Sepia` |
| Áo xanh nhạt của nhân vật | **Xanh rêu** | `Xanh sage` |

---

## 3. Bảng đề xuất sửa trực tiếp (Trước → Sau)

### A. Nút điều hướng & CTA
| Vị trí | Hiện tại | Đề xuất |
|---|---|---|
| `StudyPage.tsx:468` | `Tiếp: Xem video` | **`Xem video →`** |
| `StudyPage.tsx:479` / `VideoPage.tsx:553` | `Xem kết quả` | **`Xem tổng kết`** |
| `VideoPage.tsx:497` | `Trang đọc` | **`Đọc lại đoạn`** |
| `VideoPage.tsx:580` | `Quay lại trang đọc (Rô-ma 10)` | **`← Rô-ma 10`** |
| `VideoPage.tsx:526,754` / `RewindPage.tsx:521,542` | `Về lộ trình` / `Quay về lộ trình` / `← Lộ trình` / `Cất vào hành trang & về Lộ trình` | **`Về lộ trình`** / **`Lưu & về lộ trình`** |
| `StudyPage.tsx:451` | `Còn X thẻ để mở Video` | **`Còn X thẻ nữa`** *(hoặc `Xong X thẻ là mở Video`)* |
| `StudyPage.tsx:400,434` / `StudyResultsView.tsx:355,369` | Trộn `Thẻ trước/tiếp` & `Trước/Tiếp` | Thống nhất **`Trước`** / **`Tiếp`** *(hoặc `Thẻ trước` / `Thẻ tiếp`)* |

### B. Trạng thái & Phản hồi (Bớt máy móc, thống nhất)
| Vị trí | Hiện tại | Đề xuất |
|---|---|---|
| `progress.ts:69` | `Cần xong X/Y thẻ quan sát để mở Video` | **`Còn X thẻ để mở Video`** |
| `progress.ts:67` | `Đã hoàn thành trọn vẹn` | **`Đã xong cả bài`** |
| `progress.ts:116` / `InteractiveQuestionCard.tsx:211` | `Suy ngẫm` vs `Chờ chấm` vs `Chờ chấm thủ công` | **`Chờ phản hồi`** (ngắn) / **`Tụi mình sẽ xem và phản hồi sớm`** (dài) |
| `StudyResultsView.tsx:29` | `...chấm điểm thủ công bởi nhóm hướng dẫn.` | **`Câu trả lời đã lưu. Tụi mình sẽ xem và phản hồi sớm.`** |
| `StudyResultsView.tsx:382` | `Câu trả lời đã được lưu cố định` | **`Đã nộp bài · Chỉ xem lại`** |
| `InteractiveQuestionCard.tsx:221` | `Đã ghi nhận lựa chọn` | **`Đã chọn`** |
| `InteractiveQuestionCard.tsx:410` / `StudyResultsView.tsx:208` | `Ghi chú IBS:` | **`Ghi chú đọc hiểu:`** *(hoặc `Điểm lưu ý:`)* |
| `InteractiveQuestionCard.tsx:444` | `Gợi ý giúp nhìn lại từ khóa, không đưa thẳng đáp án` | **`Thử để ý từ khóa trong đoạn nhé:`** |
| `InteractiveQuestionCard.tsx:133` | `Chạm chip bên dưới để điền` | **`Chạm từ bên dưới để điền`** |

### C. Lỗi ngữ cảnh, lặp nghĩa & pha tiếng Anh
| Vị trí | Hiện tại | Đề xuất |
|---|---|---|
| `ProfilePage.tsx:11` | `Hôm nay đọc Giăng 3 nhé! 😆` *(lỗi cũ)* | **`Hôm nay đọc Rô-ma 10 nhé! 😆`** *(hoặc lấy động theo bài hiện tại)* |
| `VideoPage.tsx:468` | `Từ bước Quan sát (/study)` *(lộ route)* | **`Câu hỏi bạn viết ở bước Quan sát`** |
| `StudyPage.tsx:232` | `Bấm để highlight câu này` | **`Bấm để đánh dấu câu này`** |
| `TopNav.tsx:29` | `Sepia` | **`Giấy cũ`** |
| `PilgrimAvatar.tsx:7` | `Xanh sage` | **`Xanh rêu`** |
| `RoadmapPage.tsx:445` / `RewindPage.tsx:150,213` | `Rewind · Chặng 1` | **`Nhìn lại · Chặng 1`** |
| `RoadmapPage.tsx:561` | `Xem video & câu hỏi video` *(lặp)* | **`Xem video & suy ngẫm`** |
| `seedData.ts` tags | `Tái hiện`, `Đóng khung`, `Liên kết · Đời sống` | **`Kể lại ý`**, **`Tóm ý chính`**, **`Áp dụng · Đời sống`** |
| `RewindPage.tsx:478` | `Địa Vị → Giao Ước → Đời Sống` | **`Địa Vị Mới → Giao Ước Mới → Sống Đổi Mới`** |
| `VideoPage.tsx:995` | `Đường dẫn YouTube hoặc Video ID` | **`Link YouTube hoặc mã video`** |
| `ProfilePage.tsx:117` | `Bấm vào nhân vật để xem phản ứng!` | **`Chạm nhẹ vào mình đi!`** |
| `ProfilePage.tsx:149` | `Đang tại Sống Đổi Mới · Áo xanh sage` | **`Đang học Sống Đổi Mới`** |
