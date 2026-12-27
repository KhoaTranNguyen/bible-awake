# Nghiên cứu thiết kế node `Rewind` (Sau mỗi 3 bài — Không dùng câu hỏi)

Tổng hợp từ `/multi-agent-deep-research` (R2: Spotify Wrapped / Duolingo Recap UX, Learning Science *Concept Mapping & Consolidation*, và phản biện **Devil's Advocate**).

---

## 1. 4 Format `Rewind` KHÔNG dùng câu hỏi

| Format | Cơ chế | Cơ sở khoa học |
|---|---|---|
| **A. Wrapped Story Deck** (*Dấu Chân Của Bạn*) | Chuỗi thẻ dọc lấy lại chính `highlights`, `citations`, và ghi chú tự luận của user qua 3 bài. | *Self-Referential Effect & Ownership* |
| **B. Sợi Chỉ Đỏ** (*Visual Concept Thread*) | Nối 3 bài thành 1 trục tiến triển: **Địa vị (Rô-ma 10)** → **Giao ước (Hê-bơ-rơ 13)** → **Đời sống (I Cô-rinh-tô 13)**. | *Schema Building & IBS Correlation* |
| **C. Gương Soi 2 Câu** (*Juxtaposition*) | Đặt song song 2 câu từ 2 bài khác nhau để làm lộ mối tương phản/bổ trợ. | *Contrastive Comparison* |
| **D. Chọn 1 Câu Neo** (*Keep-One*) | Chọn đúng 1 trong 3 mảnh hành trang mang theo tuần tới. | *Choice-based Commitment* |

---

## 2. Chống "xem lướt vô thức" (*Tap-through Fatigue*)

Rủi ro lớn nhất của Rewind không câu hỏi là user bấm `Next` 4 lần trong 3 giây mà không suy ngẫm gì. Giải pháp là **2 tương tác xúc giác vi mô (không chấm đúng/sai, không gõ phím)**:
1. **Chạm nối 2 sợi chỉ** giữa 3 bài ở màn *Sợi Chỉ Đỏ* (chính tay user nối mạch → mở insight).
2. **Chạm chọn đúng 1 Câu Neo** ở màn *Giữ lại 1 câu* (nút hoàn tất chỉ bật sau khi chọn).

Và **luôn có câu trọng tâm dự phòng (fallback)** nếu user chưa highlight hay trích dẫn đủ ở 3 bài trước.

---

## 3. Thiết kế MVP chốt: `Rewind · Chặng 1` (5 màn · 60–90 giây)

1. **Màn 1 — Mở chặng:** `Bé Lữ Khách` + thống kê nhẹ 1 dòng (số câu đã đánh dấu / trích dẫn đã lưu).
2. **Màn 2 — Dấu Chân Của Bạn (*Wrapped*):** 3 mảnh dọc từ Rô-ma 10 · Hê-bơ-rơ 13 · I Cô-rinh-tô 13 (ưu tiên `citation` → `highlight` → câu trọng tâm mặc định).
3. **Màn 3 — Sợi Chỉ Đỏ (*Correlation*):** User chạm nối **Địa vị → Giao ước → Đời sống**, mỗi đoạn hiện 1 dòng đối chiếu ngắn.
4. **Màn 4 — Giữ Lại 1 Câu Neo:** Chọn đúng **1 trong 3 thẻ** mang theo tuần này.
5. **Màn 5 — Thẻ Hành Trang:** 1 tấm bookmark/bưu thiếp đẹp chứa Câu Neo + 3 từ khóa *Sợi chỉ đỏ* + `Bé Lữ Khách`, nút `Cất vào hành trang & về Lộ trình`.

### Hiển thị trên S-curve Roadmap (`/`)
- Đặt ngay sau node **3. Sống Đổi Mới** (trước chặng bài 4–6).
- Hình dáng khác node bài học: **hình thoi bo góc / trạm dừng**, đường nối ánh đồng ấm.
- 3 trạng thái: `locked` (*Xong Bài 3 để mở trạm dừng*) · `unlocked` (*nhịp thở nhẹ + bubble gợi mở*) · `completed` (*bấm xem lại Thẻ Câu Neo bất cứ lúc nào*).
