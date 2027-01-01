# BibleAwake

Nền tảng học Kinh Thánh tương tác theo triết lý **Editorial Calm / Quiet Reading Sanctuary** — kết hợp lộ trình 78 bài học & 26 chặng kiểu Duolingo, đọc Kinh Thánh song ngữ, video YouTube kèm phụ đề CC động, và không gian biên soạn phân quyền (Admin / Mod) chạy hoàn toàn trên **AWS Serverless**.

- **Production:** https://bibleawake.online (CloudFront `EP9EGNA4SAV7T`)
- **Repository:** https://github.com/KhoaTranNguyen/bible-awake

---

## Ảnh chụp giao diện hiện tại

![BibleAwake Landing Page](docs/screenshots/landing.png)

> *Trang chủ live tại `https://d1hpxbznsf2sb3.cloudfront.net/`. Các màn hình sau đăng nhập (`/roadmap`, `/study`, `/video`, `/profile`, `/admin`) được bảo vệ bởi Google OAuth nên chưa thể chụp tự động khi chưa đăng nhập; xem bản thiết kế ban đầu trong [`docs/sketches/`](docs/sketches/).*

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

![BibleAwake AWS Serverless Architecture](docs/architecture-aws.png)

> Nguồn sơ đồ HTML/SVG: [`docs/architecture-aws.html`](docs/architecture-aws.html)

### Thông số hạ tầng & 4 bảng DynamoDB (`PAY_PER_REQUEST`)

- **Region:** `ap-southeast-1` (Singapore)
- **CloudFormation / SAM Stack:** `bible-awake-prod` ([`template.yaml`](template.yaml))
- **Frontend & Static Data:** S3 + CloudFront (`https://bibleawake.online`, distribution `EP9EGNA4SAV7T`).
- **Compute:** Lambda `ApiFunction` (`nodejs24.x`, `arm64`, [`lambda/api/index.mjs`](lambda/api/index.mjs)) sau API Gateway HTTP API, xác thực JWT từ Cognito.

| Bảng DynamoDB | Khóa chính / GSI | Dữ liệu lưu trữ |
| --- | --- | --- |
| **`TEAM_TABLE`** | PK: `email` | Tài khoản Admin/Mod, quyền chi tiết (`canAddLessons`, `canEditInfoAndSchedule`, `canEditVideo`, `canEditQuestions`, `canViewLearners`), tên hiển thị, outfit & `version` (OCC). |
| **`LESSONS_TABLE`** | PK: `id` · GSI: `OwnerEmailIndex` | Toàn bộ 78 bài gốc (auto-seed qua `POST /api/admin/lessons/seed`) + bài tự thêm (`customLessons`), câu hỏi 4 tab (`Quan sát 10đ/câu`, `Suy ngẫm 20đ/câu`, `Áp dụng +5đ thưởng không bắt buộc`, `Kết bài`), video YouTube, ngày mở khóa & `version` (OCC). |
| **`STAGES_TABLE`** | PK: `stage` | Card mở đầu & lịch mở/đóng từng chặng (T2–T7); cấu hình trang chủ (`stage = 0`: Landing) và tên 4 nhóm (`A–D`). |
| **`PROGRESS_TABLE`** | PK: `userEmail` · SK: `itemKey` | `PROFILE` (hồ sơ cá nhân), `STUDY_STATE` (nháp đang làm, `highlights`, `completedVideoIds`), và **`SUBMISSION#study\|video:<id>`** (từng bài nộp độc lập kèm bản chụp đề + bài làm + điểm phục vụ chấm tay, không chạm trần 400 KB). |

### Luồng dữ liệu, Bảo mật & Đồng bộ

- **Kinh Thánh & Phụ đề tốc độ cao (zero-latency):** 260/260 chương Tân Ước song ngữ (`VI 1934` + `EN NET`) được pre-fetch sẵn lên S3/CloudFront (`public/data/bible/*.json`), đọc theo thứ tự: *RAM cache → static JSON → live API fallback* (chỉ cache khi đủ cả VI và EN).
- **Offline-first + Đồng bộ đa thiết bị ([`src/lib/progressSync.ts`](src/lib/progressSync.ts)):** Debounce `1.2s`, flush ngay khi reset bài / đóng tab (`pagehide`, `visibilitychange`) / đăng xuất (`signOut`), tự retry khi lỗi mạng, so sánh `updatedAt` từng mục & `studyStateUpdatedAt` để không hồi sinh dữ liệu đã xóa/reset.
- **Tách biệt hoàn toàn dữ liệu khi đổi tài khoản:** `signOut()` flush thay đổi chưa lưu, dừng sync, reset `useAppStore` & `useAdminStore`, và dọn sạch key phiên trong `localStorage` / `sessionStorage`.
- **RBAC & Chống xung đột ghi đồng thời (OCC):**
  - JWT Authorizer kết hợp kiểm tra quyền trực tiếp trong Lambda với DynamoDB `ConditionExpression` (`attribute_not_exists(id)`, `#ownerEmail = :me`, `#r <> :admin`).
  - Optimistic Concurrency Control (`version` / `expectedVersion` → trả `409 Conflict` kèm `current` / `serverItem`).
  - Allowlist chặt chẽ `itemKey` (`PROFILE` / `STUDY_STATE`), validate URL YouTube (`https:`), escape HTML/CSV formula và thống nhất múi giờ mở khóa **`Asia/Ho_Chi_Minh` (`UTC+7`)**.
  - Lưu cấu hình Landing tự động cập nhật `<title>` / OpenGraph meta của `index.html` trên S3 (`IfMatch: ETag`) và invalidate CloudFront.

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
│   ├── brand/                     # Logo Google OAuth PNG (512×512)
│   └── data/
│       ├── bible/                 # 260/260 chương Tân Ước song ngữ (VI 1934 + EN NET)
│       └── subtitles/             # 70+ phụ đề .vtt tiếng Việt + manifest.json
├── scripts/
│   ├── deploy-aws.sh              # Script deploy tự động Backend + Frontend
│   ├── prefetch-bible.mjs         # Pre-fetch toàn bộ Tân Ước song ngữ (VI + NET)
│   └── sync-youtube.mjs           # Quét & đồng bộ video/phụ đề YouTube
├── src/
│   ├── components/                # TopNav, MobileBottomNav, QuestionBuilder (4 tab), StudyResultsView, ...
│   ├── context/AuthContext.tsx    # Quản lý phiên đăng nhập Cognito & RBAC
│   ├── data/                      # curriculumTemplate.ts (78 bài / 26 chặng), seedData.ts
│   ├── lib/                       # apiClient.ts, awsAuth.ts, progress.ts, progressSync.ts, bibleCatalog.ts, landingConfig.ts, youthGroups.ts
│   ├── pages/                     # Landing, Onboarding, Roadmap, Study, Video, Ending, Rewind, Profile, Admin, Privacy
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

Các script hỗ trợ dữ liệu & phụ đề:

```bash
npm run bible:prefetch  # Tải trước 260 chương Tân Ước song ngữ (VI 1934 + EN NET)
npm run video:resolve
npm run video:scan
```

---

## Deploy lên AWS Serverless

Sử dụng script [`scripts/deploy-aws.sh`](scripts/deploy-aws.sh) (hoặc npm script tương ứng; tự đọc OAuth credentials an toàn từ `.key/client_secret_*.json`):

```bash
npm run deploy           # Deploy cả backend + frontend
npm run deploy:frontend  # Build Vite + sync S3 + invalidate CloudFront
npm run deploy:backend   # sam build && sam deploy
./scripts/deploy-aws.sh --confirm  # Hỏi xác nhận changeset trước khi apply
```

Chi tiết thiết lập lần đầu xem tại [docs/AWS_DEPLOY.md](docs/AWS_DEPLOY.md).

---

## Tài liệu liên quan

- [CHANGELOG.md](CHANGELOG.md) — Lịch sử thay đổi
- [docs/CONCEPT.md](docs/CONCEPT.md) — Triết lý thiết kế & hệ màu
- [docs/FRONTIER_UX_BLUEPRINT.md](docs/FRONTIER_UX_BLUEPRINT.md) — Nghiên cứu UI/UX
- [docs/AWS_DEPLOY.md](docs/AWS_DEPLOY.md) — Hướng dẫn triển khai AWS Serverless
