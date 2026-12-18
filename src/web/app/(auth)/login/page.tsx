"use client";

import { useEffect, useState, type FormEvent } from "react";
import { useRouter } from "next/navigation";

import { Alert } from "../../../components/ui/Alert";
import { Button } from "../../../components/ui/Button";
import { Input } from "../../../components/ui/Input";
import { resolveDefaultLandingPath, useAuth } from "../../../hooks/use-auth";

/**
 * SCR-01: Đăng nhập hệ thống (/login — UC-01).
 *
 * Đối chiếu docs/man-hinh.md & docs/wireframe/index.html:
 *  - Đủ 4 UI states: Empty (form sẵn sàng / VAL-001 dưới ô), Loading (spinner + khóa nút),
 *    Error (giữ nguyên dữ liệu đã nhập, hiện đúng câu tiếng Việt theo mã lỗi),
 *    Success (hiển thị bộ quyền 2 trục & điều hướng mặc định theo vai trò).
 *  - Vùng chạm >= 44px, input >= 16px, toàn bộ chữ hiển thị bằng tiếng Việt.
 */
export default function LoginPage() {
  const router = useRouter();
  const { loading, error, fieldErrors, session, validateField, submitLogin, loadMe, showSessionExpired } =
    useAuth();

  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);

  /**
   * Mở `/login` khi đã có phiên hợp lệ (cookie JWT `HttpOnly`) thì chuyển ngay về màn hình
   * làm việc mặc định theo vai trò (`UC-01` bước 4). Trong lúc dò phiên, form được ẩn để
   * không bị chớp; nếu API trả `401` (người dùng thực sự chưa đăng nhập) thì hiện form sạch,
   * chỉ hiện `AUTH-001` khi bị đẩy về từ trang nội bộ do hết phiên (`?reason=expired`).
   */
  useEffect(() => {
    let active = true;
    const isExpiredRedirect =
      typeof window !== "undefined" &&
      new URLSearchParams(window.location.search).get("reason") === "expired";

    loadMe({ silentUnauthorized: true }).then((me) => {
      if (!active) return;
      if (me) {
        router.replace(resolveDefaultLandingPath(me.roles));
        return;
      }
      if (isExpiredRedirect) {
        showSessionExpired();
      }
      setCheckingSession(false);
    });

    return () => {
      active = false;
    };
  }, [loadMe, router, showSessionExpired]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const result = await submitLogin(username, password);
    if (result) {
      const targetPath = resolveDefaultLandingPath(result.roles);
      router.push(targetPath);
    }
  }

  return (
    <main
      className="flex min-h-screen items-center justify-center px-4 py-8"
      style={{ backgroundColor: "#faf7f2" }}
    >
      <section
        className={`ncg-card w-full max-w-[440px] ${loading ? "ncg-loading" : "ncg-empty"}`}
        style={{ padding: "var(--space-xl)" }}
      >
        <header
          className="mb-4 flex items-center gap-3 pb-3"
          style={{ borderBottom: "1px solid var(--color-border)" }}
        >
          <img
            src="/logo.jpg"
            alt="Logo Những Cô Gái"
            className="h-14 w-14 shrink-0 rounded-full object-cover"
            style={{ border: "1px solid var(--color-border)", backgroundColor: "#faf7f2" }}
          />
          <div>
            <p
              className="font-script text-[26px] leading-none lg:text-[30px]"
              style={{ color: "var(--color-primary)" }}
            >
              Những Cô Gái
            </p>
            <p
              className="mt-1 tracking-wider"
              style={{
                color: "var(--color-text-muted)",
                fontSize: "var(--text-caption)",
              }}
            >
              SỮA CHUA NẾP CẨM THỦ CÔNG
            </p>
          </div>
        </header>

        <h1
          className="mb-1 font-semibold"
          style={{
            color: "var(--color-text)",
            fontSize: "var(--text-heading-page)",
          }}
        >
          Đăng nhập hệ thống
        </h1>
        <p
          className="mb-4"
          style={{
            color: "var(--color-text-muted)",
            fontSize: "var(--text-caption)",
          }}
        >
          Phân quyền 2 trục (Chức vụ × Chi nhánh)
        </p>

        {checkingSession ? (
          <p
            role="status"
            style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
          >
            Đang kiểm tra phiên đăng nhập...
          </p>
        ) : (
          <form
            onSubmit={handleSubmit}
            noValidate
            className="flex flex-col"
            style={{ gap: "var(--space-xl)" }}
          >
            <Input
              id="login-username"
              name="username"
              type="text"
              autoComplete="username"
              label="Tài khoản / SĐT / Email"
              placeholder="Ví dụ: sale.sg@nhungcogai.local"
              requiredMark
              value={username}
              disabled={loading}
              error={fieldErrors.username}
              onChange={(e) => setUsername(e.target.value)}
              onBlur={() => validateField("username", username)}
            />

            <Input
              id="login-password"
              name="password"
              type={showPassword ? "text" : "password"}
              autoComplete="current-password"
              label="Mật khẩu"
              placeholder="Nhập mật khẩu của bạn"
              requiredMark
              value={password}
              disabled={loading}
              error={fieldErrors.password}
              onChange={(e) => setPassword(e.target.value)}
              onBlur={() => validateField("password", password)}
              rightElement={
                <Button
                  type="button"
                  variant="secondary"
                  size="sm"
                  disabled={loading}
                  aria-label={showPassword ? "Ẩn mật khẩu" : "Hiện mật khẩu"}
                  onClick={() => setShowPassword((prev) => !prev)}
                  className="shrink-0"
                >
                  {showPassword ? "Ẩn MK" : "Hiện MK"}
                </Button>
              }
            />

            {error && (
              <Alert
                variant="error"
                code={error.code}
                message={error.message}
                extra={
                  error.lockedUntilText ? (
                    <p
                      style={{ color: "var(--color-text-muted)", fontSize: "var(--text-caption)" }}
                    >
                      Thời điểm được thử lại: <strong>{error.lockedUntilText}</strong>
                    </p>
                  ) : null
                }
              />
            )}

            {session && (
              <Alert
                variant="success"
                message={`Xin chào ${session.user.full_name}. Đang chuyển tới màn hình làm việc...`}
              />
            )}

            <Button
              type="submit"
              variant="primary"
              loading={loading}
              loadingText="Đang đăng nhập..."
              className="w-full"
            >
              Đăng nhập
            </Button>
          </form>
        )}
      </section>
    </main>
  );
}
