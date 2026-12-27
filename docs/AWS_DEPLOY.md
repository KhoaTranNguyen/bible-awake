# Hướng dẫn Deploy AWS Serverless — BibleAwake (100% AWS-Native)

Kiến trúc trong [`template.yaml`](file:///mnt/DATA/VSCode/BibleStudyWebsite/template.yaml):
**S3 + CloudFront** (web & phụ đề `.vi.vtt`) · **API Gateway HTTP API + Lambda (Node.js 22)** · **DynamoDB (On-Demand)** · **Amazon Cognito (Google OAuth / Gmail)**.

---

## Bước 1 — Cài SAM CLI (nếu chưa có)

**Linux / Fedora (khuyên dùng bản zip chính thức, tránh xung đột Python 3.14):**
```bash
curl -L https://github.com/aws/aws-sam-cli/releases/latest/download/aws-sam-cli-linux-x86_64.zip -o /tmp/aws-sam-cli.zip
unzip -q /tmp/aws-sam-cli.zip -d /tmp/sam-installation
sudo /tmp/sam-installation/install
sam --version
```

**Hoặc dùng `pipx` (macOS / Linux):**
```bash
# Trên Fedora nếu chưa có pipx: sudo dnf install pipx -y && pipx ensurepath
pipx install aws-sam-cli
sam --version
```

## Bước 2 — Deploy hạ tầng AWS lần đầu
```bash
sam build
sam deploy --guided \
  --stack-name bible-awake-prod \
  --capabilities CAPABILITY_IAM
```
Nhập các tham số:
- `CognitoDomainPrefix`: tên duy nhất toàn cầu (vd: `bible-awake-2027`)
- `InitialAdminEmail`: Gmail thật của Admin (**Thảo**)
- `GoogleClientId` / `GoogleClientSecret`: có thể để trống ở lần đầu, rồi điền sau khi tạo OAuth client trên Google Cloud Console.

Lưu lại các giá trị **Outputs**:
- `CloudFrontUrl`
- `DistributionId`
- `WebBucketName`
- `SubtitlesBucketName`
- `HttpApiUrl`
- `CognitoUserPoolId` / `CognitoClientId` / `CognitoDomain`

## Bước 3 — Upload web & phụ đề `.vi.vtt`
```bash
npm run build
aws s3 sync dist/ s3://<WebBucketName> --delete
aws s3 sync public/data/subtitles/ s3://<SubtitlesBucketName>/data/subtitles/
aws cloudfront create-invalidation --distribution-id <DistributionId> --paths "/*"
```

## Bước 4 — Bật đăng nhập Google (Gmail) trên Cognito
1. Trên **Google Cloud Console → APIs & Services → Credentials**, tạo **OAuth 2.0 Client ID (Web application)**:
   - Authorized redirect URI: `https://<CognitoDomain>/oauth2/idpresponse`
2. Redeploy với `GoogleClientId` và `GoogleClientSecret`:
   ```bash
   sam deploy --parameter-overrides \
     CognitoDomainPrefix=<prefix> \
     InitialAdminEmail=<email-admin> \
     GoogleClientId=<client-id> \
     GoogleClientSecret=<client-secret>
   ```
3. Điền biến môi trường `VITE_AWS_*` theo [`.env.example`](file:///mnt/DATA/VSCode/BibleStudyWebsite/.env.example) rồi build & sync lại `dist/`.

## Lưu ý vận hành `yt-dlp`
YouTube thường chặn IP datacenter của AWS Lambda. Nên chạy tải phụ đề bằng CLI local:
```bash
npm run video:resolve -- "https://youtu.be/<VIDEO_ID>"
aws s3 cp public/data/subtitles/<VIDEO_ID>.vi.vtt s3://<SubtitlesBucketName>/data/subtitles/
```
