# Đặc Tả Thiết Kế Logo & Nhận Diện — BibleAwake

> **Mục đích tài liệu:** Cung cấp đầy đủ bối cảnh sản phẩm, đối tượng, hệ thống thị giác và ràng buộc kỹ thuật của webapp **BibleAwake** để bàn giao cho **Logo Designer** — **mở tối đa không gian sáng tạo**, không áp đặt hình khối hay biểu tượng cụ thể.
>
> **Ngày lập:** 30/12/2026 · **Phiên bản:** v1.0 (dựa trên rà soát toàn bộ repo `BibleStudyWebsite`)

---

## 0. Hướng dẫn nhanh cách đọc bản đặc tả này

Theo nguyên tắc thiết kế nhận diện (*brief bài toán, không brief lời giải*), tài liệu này tách rõ hai vùng:

- **Vùng cố định (Constraints):** tên thương hiệu, sứ mệnh, đối tượng chính, cảm xúc cốt lõi, điều cần tránh, hệ màu/font nền của web và ràng buộc kích thước/kỹ thuật.
- **Vùng tự do (Open Space):** cách tiếp cận biểu tượng (trừu tượng, hình học, chữ cái/monogram, wordmark-first hay kết hợp), ẩn dụ thị giác, tỷ lệ bố cục và cách biến tấu sắc độ để hài hòa với giao diện.

> **Lưu ý chống neo thị giác (*Design Fixation*):** Trong thư mục `docs/sketches/` có nhiều bản phác thảo cũ (từ thời còn tên cũ *Lời Hằng Sống*). **Khuyến nghị KHÔNG gửi `docs/sketches/` ở vòng phác thảo ý tưởng đầu tiên** để tránh vô tình đóng khung tư duy thị giác. Nếu cần xem ngữ cảnh bố cục thực tế, chỉ nên xem `docs/screenshots/landing.png` để biết mật độ khoảng trắng và cảm giác chung của sản phẩm.

---

## 1. Tổng quan sản phẩm & Sứ mệnh

- **Tên chính thức:** `BibleAwake`
  *(Chủ dự án **không khóa cứng** chữ hoa/thường — designer được tự do đề xuất các hướng như `BibleAwake`, `BIBLEAWAKE`, `bibleawake`… trong từng phương án.)*
- **Tagline chính thức:**
  - *“Đánh thức Tình Yêu với Lời Chúa”*
- **Thông điệp phụ trong sản phẩm:**
  - *“Học Kinh Thánh mỗi ngày, nhẹ nhàng và sâu sắc.”*
- **Bài toán sản phẩm giải quyết:**
  Đưa việc học Kinh Thánh thoát khỏi cảm giác *“trang tra cứu / sách giáo khoa cũ khô khan”* để trở thành **một không gian tĩnh lặng đẳng cấp editorial** — dễ quay lại mỗi ngày, vừa đủ nhẹ nhàng để duy trì thói quen, vừa đủ sâu sắc để suy ngẫm thật.
- **Mô hình trải nghiệm cốt lõi:**
  - **Lộ trình:** **78 bài học** xuyên suốt **26 chặng** (3 bài/chặng) + **26 mốc `Nhìn lại`** (tổng 104 điểm dừng). Lộ trình dự kiến chạy theo nhịp **04/01/2027 → 23/07/2027** (29 tuần).
  - **Chu trình học 3 bước (theo phương pháp Quy nạp IBS):**
    1. **Quan sát (`/study`):** Đọc Kinh Thánh song ngữ Việt–Anh (`vie_1934` / `BSB`), tô sáng & trích dẫn câu, trả lời thẻ câu hỏi quan sát.
    2. **Suy ngẫm & Áp dụng (`/video`):** Xem video (nguồn `@KinhThanhUngDung`) kèm phụ đề karaoke tiếng Việt chạy từng chữ và câu hỏi suy ngẫm.
    3. **Nhìn lại (`/rewind`):** Nghi thức tổng kết cuối mỗi chặng gồm 5 màn hình, không chấm điểm — giúp gom lại *Dấu chân của bạn*, *Sợi chỉ đỏ* xuyên suốt 3 bài và *Câu Neo* mang theo.
- **Bối cảnh cộng đồng:** Xuất phát từ nhu cầu học chung của một **ban thanh niên Cơ Đốc** tại Việt Nam (email liên hệ trong trang Privacy hiện là `bibleawake.tanphu@gmail.com`). *Tên địa phương **Tân Phú** có thể được nhắc tới như **1 phương án tùy chọn (option)** — giữ phiên bản chính đủ mở để mở rộng lâu dài.*

---

## 2. Đối tượng mục tiêu

### Đối tượng chính *(ưu tiên thiết kế số 1)*
- **Thanh niên Việt Nam 18–30 tuổi** (Gen Z & Millennials).
- **Hình dung thực tế từ tài liệu nghiên cứu sản phẩm:** *“một bạn 25 tuổi đang mệt sau giờ làm”* — mở điện thoại hoặc laptop vào buổi tối/sáng sớm, cần một nơi yên tĩnh, hiện đại, tôn trọng trí tuệ và không phán xét.
- **Ngôn ngữ:** **Tiếng Việt** là chính (UI, câu hỏi, phụ đề), kết hợp đọc Kinh Thánh song ngữ Việt–Anh.

### Đối tượng phụ *(chỉ để nắm ngữ cảnh, không kéo loãng phong cách)*
- **Người biên soạn (`Mod`):** 3 người phụ trách soạn nội dung theo phân công.
- **Quản trị (`Admin`):** điều phối lộ trình, thành viên, cài đặt trang đích.

---

## 3. Tính cách thương hiệu & Mối quan hệ với Mascot

### Tính cách (“Là / Không phải là”)
Để tránh các tính từ sáo rỗng kiểu *“hiện đại, năng động, tinh tế”*, dưới đây là định vị theo cặp đối lập:

| BibleAwake **LÀ** | BibleAwake **KHÔNG PHẢI LÀ** |
| :--- | :--- |
| **Bạn đồng hành** ngang hàng (*mình / bạn*), ấm áp và chân thành | **Bục giảng** bề trên, giáo điều, thuyết giáo |
| **Tĩnh lặng editorial** — thoáng, có chiều sâu, dễ ở lại lâu | Ứng dụng học tập ồn ào, gamification chớp nháy, gây áp lực điểm số |
| **Chín chắn, tinh gọn** — phù hợp người đi làm & sinh viên | Hoạt hình trẻ con / phong cách “Trường Chúa Nhật” sáo mòn |
| **Nhẹ nhàng, không phán xét** (*Xem lại / Chưa khớp*) | Khắc nghiệt, chấm điểm đúng–sai kiểu thi cử |
| **Thật & mộc** — sắc giấy, mực, chất liệu tự nhiên | Công nghệ hào nhoáng, neon, bóng bẩy nhân tạo |

### Các ẩn dụ & từ khóa cảm xúc hiện có trong sản phẩm
- **Đánh thức / tĩnh tâm / nhịp sống mỗi ngày** (*Awake* nhưng không ồn ào).
- **Hành trình & bước chân** (*Lộ trình* uốn lượn, *Dấu chân của bạn*).
- **Sợi chỉ đỏ** (sự kết nối mạch ý giữa các bài học) & **Câu Neo** (câu Kinh Thánh mang theo bên mình).
- **Thang cảm xúc:** *Editorial Calm · Quiet Reading Sanctuary · Weighted Calm*.

### Tách biệt giữa **Logo** và **Mascot (`Bé Lữ Khách`)**
- Trong app đã có nhân vật **Bé Lữ Khách** (`src/components/PilgrimAvatar.tsx`) — một chú lữ khách chibi vector cầm cuốn sách phát sáng nhẹ, có **4 bộ trang phục đổi được theo người dùng** (Xanh rêu, Nâu đồng, Xanh chàm, Be ấm).
- **Vai trò của `Bé Lữ Khách`:** là **mascot đồng hành & avatar người dùng** (hiển thị cạnh câu thoại, nút hồ sơ 22–36px, trang chào mừng).
- **Vai trò của Logo — mong muốn khám phá 2 hướng (2 options):**
  - **Option A (Độc lập):** dấu ấn thương hiệu hoàn toàn tách biệt với nhân vật chibi `Bé Lữ Khách`, tối ưu sự chững chạc, bền vững và khả năng thu nhỏ (`16px` favicon, OAuth icon, in ấn đơn sắc).
  - **Option B (Đồng điệu):** vẫn là logo độc lập (không biến nguyên nhân vật chibi 4 màu thành favicon), nhưng có sự đồng điệu tinh tế về nét vẽ hoặc tinh thần với `Bé Lữ Khách`.

---

## 4. Bối cảnh thị giác hiện tại của Web App

### A. Hệ màu (3 chế độ giao diện đang chạy thực tế)
Nguồn: `src/styles/globals.css`. Thiết kế logo cần hài hòa và đủ độ tương phản trên **cả 3 nền**:

| Vai trò | **Light** (Sáng — mặc định) | **Sepia** (Giấy cũ) | **Dark** (Tối) |
| :--- | :--- | :--- | :--- |
| Nền chính (`--bg-canvas`) | `#FAF9F6` | `#F4ECD8` | `#121210` |
| Nền thẻ (`--bg-card`) | `#FFFFFF` | `#FAF4E6` | `#1F1E1A` |
| Mực chính (`--text-primary`) | `#1F1E1A` | `#3B2F23` | `#E8E3D9` |
| Mực phụ (`--text-muted`) | `#6E6A61` | `#7A6A56` | `#B0A99D` |
| Viền mảnh (`--border-subtle`) | `#E7E3DA` | `#DFD2B5` | `#2C2A25` |
| Nhấn chính (`--accent` — Nâu đồng / Vàng cát) | `#7C5C38` | `#8A4F2B` | `#C9A46B` |
| Nhấn phụ (`--sage` — Xanh rêu) | `#5E7A61` | `#567058` | `#7BA07E` |

*(Ghi chú bổ sung: app có dùng màu phụ đất nung `#A65A3A` cho trạng thái “xem lại”, và vàng ấm `#E8C27A` cho hiệu ứng ánh sáng nhẹ của mascot.)*

### B. Typography (tự host qua `@fontsource`, không phụ thuộc Google Fonts CDN)
- **Display / Kinh Thánh / Wordmark hiện tại:** `Source Serif 4` (`400`, `400 italic`, `600`) — fallback `Georgia, "Times New Roman", serif`.
- **UI / Nội dung:** `Be Vietnam Pro` (`400`, `500`, `600`, `700`) — tối ưu dấu tiếng Việt.
- **Số / Tham chiếu câu Kinh Thánh:** `JetBrains Mono` (`400`, `500`, `tabular-nums`).

### C. Ngôn ngữ hình khối & cảm giác giao diện
- Đường nét mảnh (`lucide-react`), bo góc mềm (`rounded-2xl` / `rounded-full`).
- Đổ bóng phẳng kiểu “gờ nổi” rất nhẹ (*tactile press* tiết chế), không đổ bóng đậm hay mờ loang.
- Nhiều khoảng trắng (high whitespace), nhịp chuyển động chậm rãi và có trọng lượng (*Weighted Calm*).

### D. Cảm hứng sản phẩm (chỉ để hiểu chuẩn thẩm mỹ, KHÔNG phải mẫu sao chép)
Tài liệu UX nội bộ tham chiếu tinh thần biên tập tĩnh lặng của: *Readwise Reader*, *Dwell*, *BibleProject*, *Apple Music Synced Lyrics*.

---

## 5. Chống chỉ định & Lối mòn cần tránh (Anti-goals)

1. **Không** dùng gradient tím–xanh kiểu neon, hiệu ứng phát sáng gắt (harsh glow) hay lạm dụng glassmorphism.
2. **Không** dùng đen tuyệt đối `#000000` hoặc trắng gắt `#FFFFFF` làm nền thương hiệu cốt lõi (app luôn giữ sắc ấm).
3. **Không** đi theo hướng quá dễ thương/trẻ con (nhiều chi tiết hoạt hình rườm rà) hoặc quá cổ kính/nặng nề kiểu huy hiệu truyền thống khó thu nhỏ.
4. **Không** dùng các lối mòn clipart tôn giáo dễ đoán một cách máy móc (quyển sách mở + tia nắng tủa ra, hình cầu, cây thánh giá ghép chữ theo lối cũ…) nếu không có ý tưởng tạo hình thực sự mới và tinh gọn.
5. **Không** phụ thuộc vào hiệu ứng đổ bóng hay chuyển sắc để logo đứng được — logo bắt buộc phải rõ ràng ngay cả khi là **một màu phẳng duy nhất**.

---

## 6. Không gian mở — Câu hỏi gợi mở cho Designer

Thay vì yêu cầu vẽ một hình cụ thể, tụi mình muốn nghe góc nhìn độc lập của bạn xoay quanh các câu hỏi sau:

- Khi một người 25 tuổi mở ứng dụng vào lúc 6h30 sáng hoặc 10h đêm để đọc vài câu Kinh Thánh trong yên tĩnh, **dấu ấn thị giác nào** khiến họ cảm thấy *“tôi đang ở đúng nơi”*?
- Làm sao gói gọn cảm giác **“được đánh thức nhẹ nhàng”** mà không ồn ào, không sáo mòn tôn giáo và vẫn giữ được chất **editorial Việt Nam hiện đại**?
- Giữa các hướng **biểu tượng trừu tượng/hình học**, **monogram chữ cái**, hay **wordmark tinh chỉnh riêng** — hướng nào theo bạn đứng vững nhất từ `16px` favicon đến header của một web đọc chữ nhiều?

---

## 7. Điểm chạm thực tế & Ràng buộc kỹ thuật

Hiện repo **chưa có bất kỳ file logo SVG, `favicon`, `apple-touch-icon`, `manifest` hay `og:image` nào**. Thiết kế cần sẵn sàng cho toàn bộ các điểm chạm sau:

| Điểm chạm | Vị trí / Nền | Kích thước & ràng buộc chính |
| :--- | :--- | :--- |
| **App Header (`TopNav`)** | Thanh sticky `48px` trên Light / Sepia / Dark | Lockup cao **24–28px**; màn hình hẹp nhất **360px** (phải đứng gọn cạnh nút `Quản trị`, nút đổi theme và avatar). |
| **Landing Header** | Thanh `64px`, nền `#FAF9F6` | Lockup cao **28–32px**, thoáng và trang nhã. |
| **Favicon trình duyệt** | Tab sáng & tab tối | **16×16px** và **32×32px** (icon-only, ít nét, không chữ nhỏ). |
| **Apple Touch / PWA Icon** | Màn hình chính điện thoại | **180×180px** (và **512×512px** vuông, an toàn khi bo góc / mask tròn). |
| **Google OAuth Consent Screen** | Màn hình đăng nhập Google | Ảnh vuông tối thiểu **120×120px PNG**, rõ nét trên **nền trắng**. |
| **Ảnh chia sẻ MXH (`og:image`)** | Zalo, Messenger, Facebook, X | **1200×630px** (giữ vùng an toàn ở giữa để không bị cắt khi crop vuông). |
| **Đơn sắc / In ấn / Watermark** | Slide, tài liệu nhóm, áo/sổ tay | **1 màu phẳng** (nâu mực đậm trên giấy sáng, hoặc kem sáng trên nền tối). |

*Hạ tầng phục vụ file tĩnh:* Build bằng Vite → host trực tiếp trên AWS S3 + CloudFront (mọi file trong `public/` như `favicon.svg`, `apple-touch-icon.png`, `og-image.png`, `site.webmanifest` sẽ được phục vụ trực tiếp).

---

## 8. Hạng mục bàn giao mong muốn (Deliverables)

1. **Bộ file Vector gốc:** `.svg` (tối ưu gọn nét cho web) và `.ai` / `.eps` / `.pdf`.
2. **Các biến thể Lockup:**
   - Primary (ngang — icon + wordmark `BibleAwake`).
   - Stacked (dọc — nếu phù hợp).
   - Icon-only / Favicon mark (đủ tối giản cho `16px`).
3. **Các biến thể màu:**
   - Bản màu cho **Light** (`#FAF9F6`), **Sepia** (`#F4ECD8`), **Dark** (`#121210`).
   - Bản **đơn sắc** (Monochrome: tối trên sáng & sáng trên tối).
4. **Bộ xuất PNG sẵn dùng cho web:**
   - `favicon-32x32.png`, `favicon-16x16.png` (kèm `favicon.ico` nếu có).
   - `apple-touch-icon.png` (`180×180`), icon PWA (`512×512`).
   - `google-oauth-icon.png` (`120×120` hoặc `256×256` nền trắng/vuông).
   - `og-image.png` (`1200×630`).
5. **Hướng dẫn sử dụng ngắn (1–2 trang):** khoảng cách an toàn (clear space), kích thước tối thiểu, mã màu HEX/RGB và ví dụ dùng đúng/sai trên 3 nền Light / Sepia / Dark.

---

## 9. Tiêu chí đánh giá ý tưởng (tránh nhận xét theo cảm tính)

Mỗi phương án đề xuất sẽ được xem xét dựa trên 3 câu hỏi khách quan (Sagi Haviv):
1. **Phù hợp (Appropriate):** có truyền đúng tinh thần *yên tĩnh, sâu sắc, đồng hành cùng người trẻ Việt 18–30* không?
2. **Khác biệt & Dễ nhớ (Distinct & Memorable):** đặt cạnh các app đọc Kinh Thánh hoặc học tập phổ biến khác, người xem có nhớ được không?
3. **Đơn giản (Simple):** thu nhỏ xuống `16×16px` và chuyển sang đen–trắng một màu, đường nét còn sạch và rõ không?

---

## Phụ lục A — Các quyết định đã chốt bởi Chủ dự án

- [x] **Quy chuẩn chữ hoa/thường & tagline:** Mở để designer đề xuất các hướng (`BibleAwake`, `BIBLEAWAKE`, `bibleawake`…); tagline chính thức là **“Đánh thức Tình Yêu với Lời Chúa”**.
- [x] **Tên địa phương (Tân Phú):** Có thể nhắc tới và giữ làm **1 phương án tùy chọn (option)**.
- [x] **Người chốt quyết định cuối (Single Decision-Maker):** **Chủ dự án** (1 người phê duyệt duy nhất).
- [x] **Liên hệ với `Bé Lữ Khách`:** Đề xuất **2 option** — (1) hoàn toàn độc lập và (2) đồng điệu tinh tế với mascot.
- [x] **Vòng chỉnh sửa:** Không giới hạn (`Unlimited`) cho tới khi thống nhất phương án cuối.
- [x] **Dọn dẹp nội bộ tên cũ `Lời Hằng Sống`:** Đã cập nhật toàn bộ trong `src/store/useTeamStore.ts`, `docs/CURRICULUM_TEMPLATE.md` và `docs/MICROCOPY_AUDIT.md`.

---

## Phụ lục B — Ghi chú kỹ thuật & Cơ sở phương pháp luận

### Lỗi nhỏ cần đội dev xử lý riêng (không thuộc phạm vi Logo designer)
- ~~Trong `src/styles/globals.css` và `src/components/TopNav.tsx`, chữ trên nút `--accent` đang hardcode màu sáng `#FAF9F6` (~2.2:1 trong Dark mode).~~ **Đã sửa:** thêm biến `--accent-ink` (`#FAF9F6` Light / `#FAF4E6` Sepia / `#1F1E1A` Dark) và cập nhật `.tactile-btn`, `TopNav`, `LearnersPanel`, `LandingEditorPanel`, `ProfilePage`, `RewindPage`, `AdminPage`.
- Chưa thống nhất nhãn giữa tài liệu và UI ở vài chỗ nhỏ (`Sepia` vs. `Giấy cũ`, `Rewind` vs. `Nhìn lại`).

### Cơ sở nghiên cứu cách viết đặc tả này
- **Cấu trúc brief chiến lược & hướng dẫn bàn giao:** tham khảo khung tiêu chuẩn từ AIGA, Smashing Magazine và hệ thống responsive logo.
- **Tránh *design fixation* (neo thị giác từ ảnh/phác thảo mẫu):** *Jansson & Smith (1991), Design Studies 12(1):3–11* (`doi:10.1016/0142-694X(91)90003-F`); *Crilly (2015), Design Studies 38:54–91* (`doi:10.1016/j.destud.2015.01.002`).
- **Ràng buộc đúng chỗ thúc đẩy sáng tạo:** *Rosso (2014), Organization Studies 35(4):551–585*.
- **Nguyên tắc nhận diện:** Logo để *nhận diện* chứ không cần kể hết tính năng (*Paul Rand*); logo mới là một *“chiếc bình rỗng”* chờ trải nghiệm đổ đầy ý nghĩa (*Michael Bierut*); tiêu chí *Appropriate · Distinct & Memorable · Simple* (*Sagi Haviv*).
