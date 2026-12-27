# BibleAwake

Nền tảng học Kinh Thánh tương tác theo triết lý **Editorial Calm / Quiet Reading Sanctuary** — kết hợp lộ trình 78 bài học & 26 chặng kiểu Duolingo, đọc Kinh Thánh song ngữ, video YouTube kèm phụ đề CC động, và không gian biên soạn phân quyền (Admin / Mod) chạy hoàn toàn trên **AWS Serverless**.

- **Production:** https://d1hpxbznsf2sb3.cloudfront.net
- **Repository:** https://github.com/KhoaTranNguyen/bible-awake

---

## Ảnh chụp & Thiết kế (Sketches)

| Lộ trình (`/roadmap`) | Đọc & Học (`/study`) |
| --- | --- |
| ![Roadmap](docs/sketches/v4-roadmap-avatar.png) | ![Study Flashcards](docs/sketches/v5-study-flashcards.png) |

| Video Animated CC (`/video`) | Nhân vật & Hồ sơ (`/profile`) |
| --- | --- |
| ![Video CC](docs/sketches/v2-video-minimal.png) | ![Avatar](docs/sketches/v4-avatar-customizer.png) |

> Asset gốc & bản thiết kế cũ: [`pilgrim-character.png`](docs/sketches/pilgrim-character.png), [`v3-roadmap.png`](docs/sketches/v3-roadmap.png), [`v3-study-cite.png`](docs/sketches/v3-study-cite.png), [`v2-study-minimal.png`](docs/sketches/v2-study-minimal.png), [`study-side-by-side.png`](docs/sketches/study-side-by-side.png), [`video-animated-cc.png`](docs/sketches/video-animated-cc.png), [`duolingo-profile.png`](docs/sketches/duolingo-profile.png).

---

## Tính năng chính

### 1. Xác thực & Onboarding (`/`, `/onboarding`)
- **Landing Page (`/`)**: cổng đăng nhập Google OAuth (qua AWS Cognito Hosted UI + PKCE, zero-dep), ẩn toàn bộ nội dung học viên và nút Quản trị cho tài khoản chưa có quyền.
- **Onboarding lần đầu (`/onboarding`)**: thu thập **`Họ`**, **`Tên`**, **`Ngày sinh`**, và **`Nhóm`** (`A`, `B`, `C`, `D`) ngay sau lần đăng nhập đầu tiên rồi tự động chuyển vào `/roadmap`.
- **RBAC chặt chẽ**:
  - `RequireAuth` bảo vệ `/onboarding`, `/roadmap`, `/study`, `/video`, `/rewind`, `/profile`.
  - `RequireStaff` bảo vệ `/admin`.

### 2. Lộ trình S-Curve kiểu Duolingo (`/roadmap`)
- **78 bài học & 26 chặng Nhìn lại** nối tiếp trên đường cong S-curve với bảng màu giấy ấm (`#FAF9F6`, bronze `#7C5C38`, sage `#5E7A61`), tối ưu riêng cho **mobile (`390px`)** và **desktop (`560px`)**.
- **Sticky Stage Banner & Stage Picker**: bấm vào **`CHẶNG N · x/3 bài`** mở **full-screen picker** (mobile) / **modal** (desktop) hiển thị toàn bộ 26 chặng, thanh tiến độ `x/3`, countdown ngày mở khóa rút gọn (`Hôm nay`, `Ngày mai`, `N ngày`, `T2 tuần sau`..`CN tuần sau`, `dd/mm`), và cuộn mượt đến đúng tiêu đề nét đứt phía trên bài đầu của chặng.
- **Tương tác node trực quan**:
  - Node 3D tactile, vòng tròn tiến độ (progress ring) quanh node đang chọn.
  - Popover bong bóng thoại (`▲`) gắn ngay dưới node được chọn.
  - Nút vuông `↑ / ↓` quay nhanh về bài đang học khi cuộn xa.
  - Nhân vật SVG **Bé Lữ Khách** đứng yên dịu mắt bên trong vòng cung của chặng hiện tại.
- **Badge tiến độ cho Admin / Mod** (ẩn với học viên):
  - **Admin** thấy ký tự viết tắt mod phụ trách (`Q/K/G`, tự động đồng bộ từ DB hoặc `?` nếu chưa phân công) + badge `x/3 đã soạn` trên Stage Picker.
  - **Mod** thấy icon bút chì trên đúng các bài mình được phân công.

### 3. Đọc & Học song song (`/study`)
- Split-pane co giãn trên desktop (`react-resizable-panels`) và 2 tab giữ nguyên vị trí cuộn trên mobile (`Kinh Thánh` / `Thẻ hỏi`).
- Đọc Kinh Thánh song ngữ (`VI` / `EN` / `Song song`), highlight mực trên giấy, nút **`+ Trích dẫn`** inline kèm toast xác nhận.
- Câu hỏi & trả lời dạng flashcard, khung OIA, tự động lưu offline-first.

### 4. Video Study & Animated CC (`/video`)
- Nhúng **YouTube IFrame Player API** (`cc_load_policy: 0`), giữ trình phát mounted khi đổi tab trên mobile.
- Phụ đề **`.vtt` tiếng Việt (70+ video sẵn sàng)** với karaoke highlight, smart auto-scroll (chỉ tạm dừng khi người dùng tự cuộn bằng tay), click để tua, và lưu trích dẫn `[mm:ss]`.

### 5. Nhìn lại từng chặng (`/rewind`)
- Không gian tổng kết sau mỗi 3 bài học trong chặng, có thể biên soạn thủ công trong `/admin`.

### 6. Hồ sơ & Nhân vật (`/profile`)
- Chỉnh **`Tên hiển thị`** inline bằng nút bút chì ngay dưới avatar; chỉnh **`Họ`**, **`Tên`**, **`Ngày sinh`**, **`Nhóm`** (`A`–`D`).
- **Câu Neo đã lưu** (gồm *Câu châm ngôn cá nhân* chỉnh sửa trực tiếp), đổi màu áo **Bé Lữ Khách**, và lịch đọc **16 tuần kiểu GitHub**.
- Mobile gộp avatar vào tab **`Hồ sơ`** ở thanh điều hướng dưới để tối ưu không gian.

### 7. Trang Quản trị & Phân quyền (`/admin`)
- 2 chế độ làm việc: **Danh sách chặng** (thêm/xóa chặng & bài, quản lý ngày mở khóa) và **Trình soạn 2 cột** (tự cuộn tới bài đang chọn, xem trước video, soạn câu hỏi dạng tab).
- Phân quyền **Admin** & **Mod** (`Thảo`, `Quân`, `Khoa`, `Giao`): quản lý thành viên theo email, đổi tên hiển thị trực tiếp trên DynamoDB, kiểm soát quyền sửa bài/video/phụ đề, chế độ **Xem như học viên**.

---

## Kiến trúc hệ thống (AWS Serverless)

```mermaid
flowchart LR
  User["User (Web / Mobile)"] --> CF["CloudFront CDN\n(EP9EGNA4SAV7T)"]
  CF --> S3Web["S3 Web Bucket\n(SPA dist/)"]
  CF --> S3Sub["S3 Subtitles Bucket\n(.vtt tracks)"]
  User --> Cognito["AWS Cognito Hosted UI\n(Google OAuth + PKCE)"]
  User --> APIGW["API Gateway\n(HTTP API)"]
  APIGW --> Lambda["AWS Lambda\n(lambda/api/index.mjs)"]
  Lambda --> DDB["Amazon DynamoDB\n(Team, Roles, Lessons)"]
```

- **Region:** `ap-southeast-1` (Singapore)
- **CloudFormation / SAM Stack:** `bible-awake-prod` (`template.yaml`)
- **Frontend:** Static SPA trên S3 + phân phối qua CloudFront (`https://d1hpxbznsf2sb3.cloudfront.net`)
- **Backend API:** Node.js Lambda (`lambda/api/index.mjs`) sau API Gateway, xác thực JWT từ Cognito.
- **Database:** DynamoDB lưu thông tin đội ngũ, phân quyền, cấu hình và trạng thái biên soạn.

---

## Tech Stack

| Lớp | Công nghệ |
| --- | --- |
| **Frontend** | Vite 6, React 19, TypeScript 5.7, Tailwind CSS v4 |
| **Routing & State** | `react-router-dom` v7, `zustand` (`persist` localStorage) |
| **UI / Motion / Icons** | `react-resizable-panels`, `framer-motion`, `lucide-react` |
| **Fonts (self-host)** | `Source Serif 4`, `Be Vietnam Pro`, `JetBrains Mono` |
| **Auth** | AWS Cognito Hosted UI (Google OAuth + PKCE, zero-dep client) |
| **Backend & Infra** | AWS SAM (`template.yaml`), API Gateway, Lambda (ESM), DynamoDB, S3, CloudFront |
| **Media & Subtitles** | YouTube IFrame Player API + 70+ file `.vtt` tiếng Việt |

---

## Cấu trúc thư mục

```text
BibleStudyWebsite/
├── docs/
│   ├── CONCEPT.md                 # Ý tưởng UI/UX, bảng màu, kiến trúc
│   ├── FRONTIER_UX_BLUEPRINT.md   # Benchmark UX/UI
│   ├── AWS_DEPLOY.md              # Hướng dẫn cấu hình & deploy AWS chi tiết
│   └── sketches/                  # Mockup & asset minh họa
├── lambda/
│   └── api/index.mjs              # Backend API Lambda (Team, Auth, Overrides)
├── public/
│   └── data/
│       └── subtitles/             # 70+ phụ đề .vtt tiếng Việt + manifest.json
├── scripts/
│   ├── deploy-aws.sh              # Script deploy tự động Backend + Frontend
│   └── sync-youtube.mjs           # Quét & đồng bộ video/phụ đề YouTube
├── src/
│   ├── components/                # TopNav, MobileBottomNav, RouteGuard, PilgrimAvatar, ...
│   ├── context/AuthContext.tsx    # Quản lý phiên đăng nhập Cognito & RBAC
│   ├── data/                      # curriculumTemplate.ts (78 bài / 26 chặng), seedData.ts
│   ├── lib/                       # apiClient.ts, awsAuth.ts, progress.ts
│   ├── pages/                     # Landing, Onboarding, Roadmap, Study, Video, Rewind, Profile, Admin
│   ├── store/                     # Zustand stores (useAppStore, useAdminStore, useTeamStore)
│   ├── styles/globals.css         # Design tokens & theme
│   └── types/                     # TypeScript interfaces
├── template.yaml                  # AWS SAM template (S3, CloudFront, Cognito, API, Lambda, DDB)
├── CHANGELOG.md                   # Lịch sử cập nhật
└── package.json
```

---

## Chạy local

```bash
npm install
npm run dev      # http://localhost:5173
npm run build    # tsc -b && vite build
npm run preview  # xem bản build production
```

Các script hỗ trợ video/phụ đề:

```bash
npm run video:resolve
npm run video:scan
```

---

## Deploy lên AWS Serverless

Sử dụng script [`scripts/deploy-aws.sh`](scripts/deploy-aws.sh) (tự đọc OAuth credentials an toàn từ `.key/client_secret_*.json`):

```bash
./scripts/deploy-aws.sh                 # Deploy cả backend + frontend
./scripts/deploy-aws.sh --frontend-only # Build Vite + sync S3 + invalidate CloudFront
./scripts/deploy-aws.sh --backend-only  # sam build && sam deploy
./scripts/deploy-aws.sh --confirm       # Hỏi xác nhận changeset trước khi apply
```

Chi tiết thiết lập lần đầu xem tại [docs/AWS_DEPLOY.md](docs/AWS_DEPLOY.md).

---

## Tài liệu liên quan

- [CHANGELOG.md](CHANGELOG.md) — Lịch sử thay đổi
- [docs/CONCEPT.md](docs/CONCEPT.md) — Triết lý thiết kế & hệ màu
- [docs/FRONTIER_UX_BLUEPRINT.md](docs/FRONTIER_UX_BLUEPRINT.md) — Nghiên cứu UI/UX
- [docs/AWS_DEPLOY.md](docs/AWS_DEPLOY.md) — Hướng dẫn triển khai AWS Serverless
