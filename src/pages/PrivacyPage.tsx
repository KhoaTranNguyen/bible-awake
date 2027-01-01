import { Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';

export function PrivacyPage() {
  return (
    <div
      className="min-h-screen px-5 py-10 sm:py-16"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div className="max-w-2xl mx-auto space-y-6">
        <Link
          to="/"
          className="inline-flex items-center gap-1.5 text-[13px] font-medium hover:opacity-80"
          style={{ color: 'var(--accent)' }}
        >
          <ArrowLeft size={14} />
          Về trang chủ BibleAwake
        </Link>

        <header className="space-y-1.5 pb-4 border-b" style={{ borderColor: 'var(--border-subtle)' }}>
          <p
            className="font-mono-ref text-[11px] uppercase tracking-[0.18em]"
            style={{ color: 'var(--accent)' }}
          >
            BibleAwake · Chính sách bảo mật
          </p>
          <h1 className="font-serif-bible text-3xl font-semibold tracking-tight">
            Privacy Policy
          </h1>
          <p className="text-[12.5px]" style={{ color: 'var(--text-subtle)' }}>
            Cập nhật lần cuối: 29/12/2026
          </p>
        </header>

        <section className="space-y-4 text-[14px] leading-relaxed" style={{ color: 'var(--text-muted)' }}>
          <div className="space-y-1.5">
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              1. Dữ liệu chúng tôi thu thập
            </h2>
            <p>
              Khi bạn đăng nhập vào <strong>BibleAwake</strong> bằng Google, chúng tôi chỉ yêu cầu
              quyền cơ bản gồm <strong>địa chỉ email</strong> và <strong>tên hiển thị</strong> để
              nhận diện tài khoản và lưu tiến độ học Kinh Thánh của riêng bạn.
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              2. Cách chúng tôi sử dụng dữ liệu
            </h2>
            <p>
              Thông tin tài khoản và dữ liệu học tập (câu trả lời, ghi chú, câu đánh dấu, tiến độ bài
              học) chỉ được sử dụng nội bộ trong ứng dụng để đồng bộ trải nghiệm học của bạn và phân
              quyền biên soạn. Chúng tôi không bán, không cho thuê và không chia sẻ dữ liệu cá nhân
              cho bên thứ ba vì mục đích quảng cáo.
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              3. Lưu trữ &amp; bảo mật
            </h2>
            <p>
              Phiên đăng nhập được xác thực qua AWS Cognito (Google OAuth 2.0) và dữ liệu hệ thống
              được lưu trữ an toàn trên hạ tầng AWS (DynamoDB / S3 / CloudFront) qua kết nối HTTPS.
            </p>
          </div>

          <div className="space-y-1.5">
            <h2 className="font-serif-bible text-lg font-semibold" style={{ color: 'var(--text-primary)' }}>
              4. Liên hệ &amp; yêu cầu xóa dữ liệu
            </h2>
            <p>
              Nếu bạn muốn cập nhật hoặc xóa hoàn toàn thông tin tài khoản, vui lòng liên hệ quản trị
              viên qua email{' '}
              <a
                href="mailto:bibleawake.tanphu@gmail.com"
                className="underline"
                style={{ color: 'var(--accent)' }}
              >
                bibleawake.tanphu@gmail.com
              </a>
              .
            </p>
          </div>
        </section>
      </div>
    </div>
  );
}
