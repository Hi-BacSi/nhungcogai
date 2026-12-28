"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState, useCallback, type ReactNode } from "react";

import { getMe, logout, type MeResponse } from "@/api/auth";
import { ApiError } from "@/api/client";
import { AdminSidebar } from "@/components/layout/AdminSidebar";
import { Alert } from "@/components/ui/Alert";

/**
 * Khung giao diện vận hành nội bộ sau đăng nhập.
 * Ẩn nút/menu chỉ giúp gọn mắt — mọi chặn quyền thật nằm tại `src/api`.
 */
export default function AdminLayoutClient({ children }: { children: ReactNode }) {
  const router = useRouter();
  const [me, setMe] = useState<MeResponse | null>(null);
  const [loggingOut, setLoggingOut] = useState(false);
  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState<
    { code: string | null; message: string } | null
  >(null);
  const mountedRef = useRef(true);

  const verifySession = useCallback(async () => {
    setCheckingSession(true);
    setSessionError(null);
    try {
      const res = await getMe({ skipUnauthorizedRedirect: true });
      if (!mountedRef.current) return;
      setMe(res);
      setCheckingSession(false);
    } catch (err) {
      if (!mountedRef.current) return;
      if (err instanceof ApiError && (err.status === 401 || err.code === "AUTH-001")) {
        router.replace("/login");
        return;
      }
      setSessionError({
        code: err instanceof ApiError ? err.code : "APP-000",
        message:
          err instanceof ApiError
            ? err.message
            : "Máy chủ đang trục trặc, vui lòng thử lại sau một chút.",
      });
      setCheckingSession(false);
    }
  }, [router]);

  // Kiểm tra phiên đăng nhập ban đầu (dùng skipUnauthorizedRedirect=true để không tự /
  // login?reason=expired khi chưa từng đăng nhập).
  useEffect(() => {
    mountedRef.current = true;
    void verifySession();
    return () => {
      mountedRef.current = false;
    };
  }, [verifySession]);

  async function handleLogout() {
    setLoggingOut(true);
    try {
      await logout();
    } catch {
      // Bỏ qua lỗi mạng khi đăng xuất, vẫn chuyển về màn hình đăng nhập.
    } finally {
      setLoggingOut(false);
      router.push("/login");
    }
  }

  // Trước khi có phiên hợp lệ (checkingSession=true) hoặc lỗi, chỉ render màn hình chờ.
  if (checkingSession || (!me && !sessionError)) {
    return (
      <div
        className="min-h-screen lg:flex"
        style={{ backgroundColor: "#f5f5f4" }}
      >
        {/* Màn hình chờ tối giản — không render Sidebar, không mount children */}
        <main
          className="min-w-0 flex-1 px-4 py-6 lg:px-8"
          style={{ backgroundColor: "#f5f5f4" }}
        >
          <p
            role="status"
            style={{
              color: "var(--color-text-muted)",
              fontSize: "var(--text-caption)",
            }}
          >
            Đang kiểm tra phiên đăng nhập...
          </p>
        </main>
      </div>
    );
  }

  // Nếu đã có lỗi phiên (ví dụ mất mạng trong lúc thao tác) -> hiển thị card lỗi kèm nút Thử lại.
  if (!me && sessionError) {
    return (
      <div
        className="min-h-screen lg:flex"
        style={{ backgroundColor: "#f5f5f4" }}
      >
        <main
          className="min-w-0 flex-1 px-4 py-6 lg:px-8"
          style={{ backgroundColor: "#f5f5f4" }}
        >
          <Alert
            variant="error"
            code={sessionError.code}
            message={sessionError.message}
            onRetry={() => void verifySession()}
          />
        </main>
      </div>
    );
  }

  return (
    <div
      className="min-h-screen lg:flex"
      style={{ backgroundColor: "#f5f5f4" }}
    >
      {me && (
        <AdminSidebar
          me={me}
          loggingOut={loggingOut}
          onLogout={() => void handleLogout()}
        />
      )}

      <main className="min-w-0 flex-1 px-4 py-6 lg:px-8">{children}</main>
    </div>
  );
}
