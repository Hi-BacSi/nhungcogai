/**
 * Trang khung tối thiểu (chưa chứa nghiệp vụ).
 * Các màn hình thật (`SCR-01`..`SCR-10`) được dựng ở Giai đoạn 5 theo docs/man-hinh.md.
 */
export default function HomePage() {
  return (
    <main className="mx-auto max-w-[1200px] px-4 py-10">
      <h1
        className="text-[var(--color-primary)]"
        style={{ fontSize: "var(--text-heading-page)", lineHeight: 1.2 }}
      >
        Những Cô Gái
      </h1>
      <p className="mt-2" style={{ color: "var(--color-text-muted)" }}>
        SỮA CHUA NẾP CẨM THỦ CÔNG
      </p>

      <section
        className="mt-6 p-4"
        style={{
          border: "1px solid var(--color-border)",
          borderRadius: "var(--radius-card)",
          boxShadow: "var(--shadow-card)",
        }}
      >
        <h2 style={{ fontSize: "var(--text-heading-sm)" }}>Khung dự án đã sẵn sàng</h2>
        <ul className="mt-2 list-disc pl-5" style={{ color: "var(--color-text-muted)" }}>
          <li>
            API Express: <code>/api/health</code>
          </li>
          <li>
            Tài liệu API tự sinh: <code>/docs</code> (cổng 3001 khi chạy dev)
          </li>
          <li>Chưa có nghiệp vụ — dựng ở Giai đoạn 5</li>
        </ul>
      </section>
    </main>
  );
}
