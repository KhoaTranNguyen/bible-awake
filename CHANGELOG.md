# Changelog

Tất cả thay đổi đáng chú ý của **BibleAwake** được ghi nhận tại đây.

## [2026-12-28] — Duolingo-style Roadmap, Stage Picker, Onboarding & Mobile Polish

### Added
- **Stage Picker trên `/roadmap`**: bấm vào sticky banner **`CHẶNG N · x/3 bài`** để mở danh sách toàn màn hình (mobile) / modal giữa màn hình (desktop) cho 26 chặng, tự cuộn đến chặng đang xem, hiển thị tiến độ `x/3`, countdown ngày mở khóa rút gọn, badge biên soạn `x/3 đã soạn` cho Admin/Mod, và cuộn mượt đến đúng tiêu đề nét đứt phía trên bài đầu của chặng.
- **Trang Onboarding lần đầu (`/onboarding`)**: thu thập `Họ`, `Tên`, `Ngày sinh`, và dropdown `Nhóm` (`A`, `B`, `C`, `D`) sau lần đăng nhập đầu tiên; tự động chuyển hướng qua `RouteGuard` và ẩn `MobileBottomNav`.
- **Script deploy AWS tự động ([`scripts/deploy-aws.sh`](scripts/deploy-aws.sh))**: hỗ trợ `--frontend-only`, `--backend-only`, và `--confirm`, tự đọc OAuth client secret từ `.key/` mà không in ra log.
- **Tài liệu `README.md` & `CHANGELOG.md`**: bổ sung sơ đồ kiến trúc Mermaid, screenshots, tech stack, hướng dẫn deploy AWS Serverless và lịch sử thay đổi.

### Changed
- **Thiết kế lại `/roadmap` kiểu Duolingo**:
  - Layout riêng cho mobile (`390px`) và desktop (`560px`) với đường nối nét đứt mềm, node 3D tactile viền bronze liền mạch, vòng tròn tiến độ quanh node đang chọn.
  - Khóa theo ngày luôn giữ icon `Lock`; khi chọn vẫn tô màu bronze nổi bật; `formatUnlockCountdown` hiển thị ngắn gọn chuẩn lịch tuần thứ 2 (`Hôm nay`, `Ngày mai`, `N ngày`, `T2 tuần sau`..`CN tuần sau`, `dd/mm`).
  - **Bé Lữ Khách** đứng cố định dịu mắt trong vòng cung chặng hiện tại; popover bong bóng thoại gắn dưới node được chọn; nút vuông `↑/↓` quay nhanh về bài đang học.
  - Badge phân công live cho Admin (`Q/K/G` tự đồng bộ hoặc `?` khi chưa gán) và icon bút chì SVG thuần cho Mod trên bài được giao.
- **Tối ưu thanh điều hướng mobile & `/profile`**:
  - Gộp avatar góc phải `TopNav` vào tab **`Hồ sơ`** trên `MobileBottomNav`, tăng kích thước tap target.
  - Xếp dọc `Tên hiển thị` (+ icon bút chì chỉnh inline) phía trên pill `Đang học ...` trên mobile; bổ sung chỉnh sửa `Họ`, `Tên`, `Ngày sinh`, `Nhóm` (`A`–`D`); chuyển giới thiệu ngắn thành *Câu châm ngôn cá nhân* trong **Câu Neo đã lưu**.
- **Tối ưu UX cho `/study`, `/video`, `/admin`, `/`**:
  - Giữ vị trí cuộn Kinh Thánh khi đổi tab trên mobile; nút `+ Trích dẫn` inline kèm toast xác nhận.
  - Giữ YouTube player mounted khi chuyển tab trên mobile; chỉ tạm dừng auto-scroll phụ đề CC khi người dùng tự cuộn bằng tay.
  - Tự cuộn danh sách bài bên trái trong **Trình soạn 2 cột** (`/admin`); chặn flash màn hình đăng nhập khi đang xử lý callback OAuth (`LandingPage`).
- **`.gitignore`**: bỏ qua thư mục build `.aws-sam/`.
- **Backend (`lambda/api/index.mjs`, `template.yaml`)**: cập nhật API đổi tên hiển thị và quản lý thành viên trên DynamoDB.

### Previous Milestones
- `fce782e` — Thêm `LandingPage` tại `/`, chuyển lộ trình sang `/roadmap`, bảo vệ route và ẩn điều hướng Admin.
- `cb18a5b` — Bổ sung 70 file phụ đề `.vtt` tiếng Việt và `manifest.json`.
- `54ccda7` — Rebrand ứng dụng & AWS stack sang **BibleAwake**.
- `844aeed` — Thêm xác thực Cognito Hosted UI PKCE zero-dep và API Gateway client.
