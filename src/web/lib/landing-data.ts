export const LANDING_SITE_URL = "https://nhungcogai.com";
export const LANDING_CTA_LABEL = "ĐẶT HÀNG NGAY";
export const LANDING_PHONE_DISPLAY = "0911 682 786";
export const LANDING_PHONE_RAW = "0911682786";
export const LANDING_ZALO_URL = "https://zalo.me/0911682786";
export const LANDING_TEL_URL = "tel:0911682786";
export const LANDING_ADDRESS_SG = "209 Đường số 8, Phường 11, Gò Vấp, TPHCM";
export const LANDING_ADDRESS_BL = "40 Phan Đăng Lưu, Phường 1, Bảo Lộc";

export const LANDING_IMAGES = {
  logo: "/images/landing/logo.jpg",
  hero: "/images/landing/hero.jpg",
  value: "/images/landing/value.jpg",
  trust: "/images/landing/trust.jpg",
  video: "/images/landing/video.jpg",
  stakeFindClean: "/images/landing/kho-tim-mon-sach-de-tru-san.jpg",
  stakeWorried: "/images/landing/ay-nay-va-thap-thom-moi-khi-an.jpg",
  stakeNoTradeoff: "/images/landing/khong-nen-phai-danh-doi.jpg",
  pkgSingle: "/images/landing/hu-le-an-thu.jpg",
  pkgCombo5: "/images/landing/combo-5-hu-goi-bua-xe-tuan.jpg",
  pkgCombo10: "/images/landing/combo-10-hu-goi-gia-dinh.jpg",
  pkgCombo20: "/images/landing/combo-20-hu-goi-van-phong.jpg",
  planStep1: "/images/landing/buoc1-chon-combo-phu-hop.jpg",
  planStep2: "/images/landing/buoc2-nhan-me-u-moi-trong-ngay.jpg",
  planStep3: "/images/landing/buoc3-thuong-thuc-va-an-tam-em-bung.jpg",
} as const;

export const LANDING_SEO_METADATA = {
  metadataBase: new URL(LANDING_SITE_URL),
  title: "Những Cô Gái - Sữa Chua Nếp Cẩm — Ăn Ngon Sạch Lành",
  description:
    "Sữa chua nếp cẩm thủ công Những Cô Gái ủ mới mỗi ngày — Cam kết 3 Không: không đường hóa học, không chất bảo quản, không hàng tồn quá hạn. Freeship từ 10 hũ trong 2km. Hotline/Zalo 0911 682 786.",
  alternates: { canonical: `${LANDING_SITE_URL}/` },
  robots: { index: true, follow: true },
  openGraph: {
    type: "website" as const,
    locale: "vi_VN",
    url: `${LANDING_SITE_URL}/`,
    siteName: "Những Cô Gái - Sữa Chua Nếp Cẩm",
    title: "Những Cô Gái - Sữa Chua Nếp Cẩm — Ăn Ngon Sạch Lành",
    description:
      "Ủ mới mỗi ngày, sạch lành, êm bụng. Cam kết 3 Không, hạn dùng 9 ngày (ngon nhất 5 ngày đầu ở 2–4°C). Đặt giao lạnh qua Zalo 0911 682 786.",
    images: [{ url: `${LANDING_SITE_URL}${LANDING_IMAGES.hero}`, width: 1200, height: 800, alt: "Sữa chua nếp cẩm Những Cô Gái" }],
  },
  twitter: {
    card: "summary_large_image" as const,
    title: "Những Cô Gái - Sữa Chua Nếp Cẩm — Ăn Ngon Sạch Lành",
    description: "Ủ mới mỗi ngày — Cam kết 3 Không. Đặt giao lạnh qua Zalo 0911 682 786.",
    images: [`${LANDING_SITE_URL}${LANDING_IMAGES.hero}`],
  },
};

export const DELIVERY_METHODS = [
  { id: "delivery", label: "Giao lạnh tận nơi" },
  { id: "pickup-sg", label: "Nhận tại quầy Gò Vấp (209 Đường số 8, P.11)" },
  { id: "pickup-bl", label: "Nhận tại quầy Bảo Lộc (40 Phan Đăng Lưu, P.1)" },
] as const;

export const HERO_DATA = {
  h1: "Những Cô Gái - Sữa Chua Nếp Cẩm",
  subtitle:
    "Sữa chua nếp cẩm thủ công ủ mới mỗi ngày tại TPHCM (Gò Vấp) & Bảo Lộc — Ngon chuẩn vị truyền thống, nhẹ bụng dễ tiêu cho cả gia đình.",
  leadLinkLabel: "Hoặc nhận miễn phí Cẩm nang 5 dấu hiệu sạch lành →",
  imageAlt: "Hũ sữa chua nếp cẩm Những Cô Gái ủ mới mỗi ngày",
  valueStack: ["Sạch chuẩn nguồn gốc", "Nhẹ bụng dễ tiêu", "Ủ mới mỗi ngày"],
} as const;

export const STAKES_DATA = {
  h2: "NGẠI ĐỒ ĂN VẶT NHIỀU ĐƯỜNG HÓA HỌC HAY HÀNG TRÔI NỔI KHÔNG RÕ NGUỒN GỐC?",
  oneLiner:
    "Nhiều người muốn tìm món ăn vặt ngon nhưng lại ngại đồ ngoài hàng nhiều đường hóa học hay trôi nổi không rõ nguồn gốc. Với Sữa chua nếp cẩm Những Cô Gái ủ mới mỗi ngày, bạn luôn có bữa phụ sạch lành và êm bụng.",
  problems: [
    {
      title: "Khó tìm món sạch để trữ sẵn",
      desc: "Muốn tìm bữa xế hay món tráng miệng mát lành trong tủ lạnh, nhưng thị trường toàn đồ ngọt đóng hộp nhiều phụ gia hoặc đồ tự làm mập mờ xuất xứ.",
      image: LANDING_IMAGES.stakeFindClean,
      imageAlt: "Tủ lạnh trữ sẵn hũ sữa chua nếp cẩm sạch lành để bữa xế mỗi ngày",
    },
    {
      title: "Áy náy và thấp thỏm mỗi khi ăn",
      desc: "Vừa sợ đầy bụng, nóng trong, tích đường thừa cho bản thân, vừa bất an khi mua cho người thân vì không chắc món mình ăn có sạch thật không.",
      image: LANDING_IMAGES.stakeWorried,
      imageAlt: "Người thưởng thức sữa chua nếp cẩm thấp thỏm lo lắng về nguồn gốc và đường hóa học",
    },
    {
      title: "Không nên phải đánh đổi",
      desc: "Ăn ngon mỗi ngày không nên đánh đổi bằng sức khỏe hay sự lo âu; bạn xứng đáng được thưởng thức món quà truyền thống minh bạch nguyên liệu.",
      image: LANDING_IMAGES.stakeNoTradeoff,
      imageAlt: "Bữa phụ sữa chua nếp cẩm ngon lành không cần đánh đổi sức khỏe",
    },
  ],
  consequence:
    "Đừng để những món ăn vặt nhiều đường hóa học hay hàng trôi nổi không rõ nguồn gốc khiến bạn và gia đình phải đánh đổi sức khỏe tiêu hóa mỗi ngày.",
} as const;

export const VALUE_PROP_DATA = {
  h2: "Ủ MỚI MỖI NGÀY — SẠCH LÀNH — ÊM BỤNG",
  imageAlt: "Cận cảnh sữa chua trắng mịn hòa cùng nếp cẩm tím dẻo bóng",
  benefits: [
    {
      title: "Lên men tự nhiên trong ngày",
      desc: "Không hàng tồn quá hạn, luôn tươi mới khi đến tay bạn.",
    },
    {
      title: "Sữa tươi tiệt trùng & nếp cẩm tuyển chọn",
      desc: "Không đường hóa học, không chất bảo quản.",
    },
    {
      title: "Chua thanh dịu nhẹ",
      desc: "Tốt cho tiêu hóa cả nhà, thay thế hoàn toàn đồ ngọt công nghiệp.",
    },
  ],
  closing:
    "Tận hưởng niềm vui ăn ngon mỗi ngày một cách chủ động và văn minh — không cần đánh đổi sức khỏe lấy sự tiện lợi hay hóa chất công nghiệp.",
} as const;

export const GUIDE_DATA = {
  h2: "NHỮNG CÔ GÁI — BẠN ĐỒNG HÀNH CHO BỮA PHỤ SẠCH LÀNH",
  imageAlt: "Ba hũ sữa chua nếp cẩm Những Cô Gái tươi ngon",
  empathy:
    "Chúng tôi hiểu cảm giác muốn tìm một món mát lành cho bản thân và gia đình, nhưng lại ngại đồ ngọt công nghiệp nhiều phụ gia và thấp thỏm trước những hũ đồ ăn trôi nổi không rõ nguồn gốc.",
  commitments: [
    { num: "01", text: "1. KHÔNG đường hóa học" },
    { num: "02", text: "2. KHÔNG chất bảo quản" },
    { num: "03", text: "3. KHÔNG hàng tồn quá hạn" },
  ],
  commitmentNote:
    "Lên men tự nhiên trong ngày từ sữa tươi tiệt trùng & nếp cẩm tuyển chọn — chua thanh dịu nhẹ, tốt cho tiêu hóa cả nhà.",
  testimonials: [
    {
      quote:
        "3 giờ chiều hay thèm ăn vặt mà sợ béo với nóng trong, từ ngày đặt combo 5 hũ của Những Cô Gái để tủ lạnh công ty thấy nhẹ bụng hẳn, vị chua dịu dễ ăn.",
      author: "Khách hàng văn phòng",
    },
    {
      quote:
        "Nhà có trẻ nhỏ và người lớn tuổi nên kỹ chuyện nguyên liệu lắm. Sữa chua ở đây ủ mới mỗi ngày, nếp cẩm dẻo thơm tự nhiên nên cả nhà ăn rất yên tâm.",
      author: "Khách hàng Gò Vấp",
    },
  ],
} as const;

export interface LandingPackage {
  id: "single" | "combo-5" | "combo-10" | "combo-20";
  name: string;
  priceValue: number;
  priceLabel: string;
  priceUnit?: string;
  badge?: string;
  bonus?: string;
  note?: string;
  desc: string;
  image: string;
  imageAlt: string;
  featured?: boolean;
}

export const PRICING_PACKAGES: LandingPackage[] = [
  {
    id: "single",
    name: "Hũ lẻ ăn thử / mang đi",
    priceValue: 9000,
    priceLabel: "9.000 đ",
    priceUnit: "/ hũ",
    desc: "Ghé mua trực tiếp tại quầy hoặc ăn xế trong ngày.",
    image: LANDING_IMAGES.pkgSingle,
    imageAlt: "Hũ lẻ sữa chua nếp cẩm Những Cô Gái ăn thử tại quầy",
  },
  {
    id: "combo-5",
    name: "Combo 5 hũ — Gói Bữa Xế Tuần",
    priceValue: 45000,
    priceLabel: "45.000 đ",
    desc: "Đủ 5 ngày đi làm nhẹ bụng, thay đồ ngọt công nghiệp.",
    image: LANDING_IMAGES.pkgCombo5,
    imageAlt: "Combo 5 hũ sữa chua nếp cẩm gói bữa xế tuần",
  },
  {
    id: "combo-10",
    name: "Combo 10 hũ — Gói Gia Đình",
    priceValue: 90000,
    priceLabel: "90.000 đ",
    badge: "Bán chạy nhất",
    bonus: "TẶNG 1 HŨ • Freeship trong 2km",
    note: "Thành 11 hũ tươi mới",
    desc: "Trữ tủ lạnh cho cả nhà, ngon nhất trong 5 ngày đầu ở 2–4°C.",
    image: LANDING_IMAGES.pkgCombo10,
    imageAlt: "Combo 10 hũ sữa chua nếp cẩm gói gia đình kèm tặng 1 hũ",
    featured: true,
  },
  {
    id: "combo-20",
    name: "Combo 20 hũ — Gói Văn Phòng / Tụ Họp",
    priceValue: 180000,
    priceLabel: "180.000 đ",
    bonus: "TẶNG 3 HŨ • Freeship trong 2km",
    note: "Thành 23 hũ tươi mới",
    desc: "Cho nhóm đồng nghiệp hoặc tiệc nhẹ gia đình, giao lạnh tận nơi.",
    image: LANDING_IMAGES.pkgCombo20,
    imageAlt: "Combo 20 hũ sữa chua nếp cẩm gói văn phòng tụ họp kèm tặng 3 hũ",
  },
];

export const LOYALTY_BANNER_TEXT =
  "🎁 Freeship từ 10 hũ trong bán kính 2km • Thẻ thành viên Zalo: Tích đủ 5 lần mua — Tặng thêm 2 hũ miễn phí.";

export const PLAN_DATA = {
  h2: "CHĂM SÓC TIÊU HÓA CẢ NHÀ CHỈ VỚI 3 BƯỚC",
  steps: [
    {
      num: "01",
      title: "CHỌN COMBO PHÙ HỢP",
      desc: "Dễ dàng chọn hũ lẻ ăn thử hoặc Combo 5 – 10 – 20 hũ đúng nhu cầu bữa xế hay tủ lạnh gia đình.",
      image: LANDING_IMAGES.planStep1,
      imageAlt: "Bước 1 chọn combo sữa chua nếp cẩm phù hợp cho gia đình hoặc văn phòng",
    },
    {
      num: "02",
      title: "NHẬN MẺ Ủ MỚI TRONG NGÀY",
      desc: "Không phải chờ đợi hay lo hàng tồn — ghé quầy lấy liền hoặc nhận giao lạnh tận cửa chỉ trong ngày.",
      image: LANDING_IMAGES.planStep2,
      imageAlt: "Bước 2 nhận mẻ sữa chua nếp cẩm ủ mới trong ngày",
    },
    {
      num: "03",
      title: "THƯỞNG THỨC & AN TÂM ÊM BỤNG",
      desc: "Cả nhà có sẵn món ngon 3 Không mát lành mỗi ngày, nhẹ bụng dễ tiêu mà chẳng còn lo phụ gia.",
      image: LANDING_IMAGES.planStep3,
      imageAlt: "Bước 3 thưởng thức sữa chua nếp cẩm Những Cô Gái và an tâm êm bụng",
    },
  ],
} as const;

export const EXPLANATORY_DATA = {
  h2: "MỌI ĐIỀU BẠN CẦN BIẾT VỀ MẺ SỮA CHUA Ủ MỚI MỖI NGÀY",
  updatedLabel: "Cập nhật: 12/2026",
  paragraph:
    "Mỗi sáng tại hai chi nhánh Gò Vấp (TPHCM) và Bảo Lộc, Sữa chua nếp cẩm Những Cô Gái đều nấu và ủ mới từ sữa tươi tiệt trùng, nếp cẩm tuyển chọn và men tự nhiên theo Cam kết 3 Không. Bảo quản ngăn mát 2–4°C giữ trọn vị chua thanh dịu nhẹ trong 9 ngày, dùng ngon nhất trong 5 ngày đầu — minh bạch nguồn gốc để cả nhà ăn an tâm.",
  specs: [
    { label: "Giá bán lẻ & Combo", value: "9.000 đ/hũ lẻ • 45.000 đ (5 hũ) • 90.000 đ (10 hũ tặng 1 hũ) • 180.000 đ (20 hũ tặng 3 hũ)" },
    { label: "Hạn sử dụng & Bảo quản", value: "Hạn dùng 9 ngày ở ngăn mát 2–4°C, dùng ngon nhất trong 5 ngày đầu" },
    { label: "Chính sách giao lạnh", value: "Đóng gói giữ lạnh giao trong ngày; Freeship từ 10 hũ trong bán kính 2km" },
    { label: "Quầy mua trực tiếp", value: `${LANDING_ADDRESS_SG} • ${LANDING_ADDRESS_BL}` },
    { label: "Hotline / Zalo đặt hàng", value: LANDING_PHONE_DISPLAY },
  ],
  faqs: [
    {
      q: "Sữa chua không chất bảo quản để được bao lâu?",
      a: "Sữa chua nếp cẩm Những Cô Gái không dùng chất bảo quản có hạn sử dụng 9 ngày khi bảo quản liên tục trong ngăn mát tủ lạnh 2–4°C, và dùng ngon nhất trong 5 ngày đầu. Mỗi mẻ đều lên men tự nhiên và giao mới trong ngày để giữ trọn vị chua thanh dịu nhẹ.",
    },
    {
      q: "Nguyên liệu nấu mỗi ngày gồm những gì?",
      a: "Sữa chua nếp cẩm Những Cô Gái được nấu và ủ mới mỗi sáng từ sữa tươi tiệt trùng, nếp cẩm tuyển chọn và men ủ tự nhiên. Toàn bộ sản phẩm tuân thủ Cam kết 3 Không: không đường hóa học, không chất bảo quản, không hàng tồn quá hạn, an toàn cho cả trẻ nhỏ và người lớn tuổi.",
    },
    {
      q: "Giao hàng đảm bảo độ lạnh ra sao?",
      a: "Sữa chua nếp cẩm Những Cô Gái đóng gói giữ lạnh chuyên dụng và giao tận nơi trong ngày tại TPHCM và Bảo Lộc để giữ nguyên độ tươi mát. Đơn từ 10 hũ (Combo 10 hũ giá 90.000 đ hoặc Combo 20 hũ giá 180.000 đ) được Freeship trong bán kính 2km khi đặt qua Zalo 0911 682 786.",
    },
    {
      q: "Mua trực tiếp ở đâu?",
      a: "Khách hàng có thể mua trực tiếp Sữa chua nếp cẩm Những Cô Gái tại hai quầy chính thức: Chi nhánh TPHCM tại 209 Đường số 8, Phường 11, Gò Vấp và Chi nhánh Bảo Lộc tại 40 Phan Đăng Lưu, Phường 1, Bảo Lộc, hoặc nhắn Zalo/Hotline 0911 682 786 để đặt giao lạnh trong ngày.",
    },
  ],
} as const;

export const VIDEO_LEAD_DATA = {
  videoTitle:
    "Bên Trong Một Mẻ Sữa Chua Nếp Cẩm Ủ Mới Mỗi Sáng Tại Những Cô Gái Có Gì?",
  videoAlt: "Khay sữa chua nếp cẩm mới ủ mỗi sáng",
  videoCaption: "Video quy trình dưới 3 phút (16:9)",
  videoPoints: [
    "Cận cảnh nguồn sữa tươi tiệt trùng & nếp cẩm tuyển chọn mỗi sáng.",
    "Quy trình nấu và ủ lên men tự nhiên trong ngày — hoàn toàn sạch sẽ, minh bạch.",
    "Kiểm chứng trực tiếp cam kết 3 Không trước khi đặt hàng.",
  ],
  ebookTag: "Cẩm nang miễn phí • PDF",
  ebookTitle: "5 Dấu Hiệu Nhận Biết Đồ Ăn Vặt & Sữa Chua Sạch Lành",
  leadTitle:
    "NHẬN MIỄN PHÍ: 5 DẤU HIỆU NHẬN BIẾT ĐỒ ĂN VẶT & SỮA CHUA CHỨA ĐƯỜNG HÓA HỌC, CHẤT BẢO QUẢN",
  leadDesc:
    "Kèm bí quyết bảo quản mẻ sữa chua sạch lành chuẩn 2–4°C cho tủ lạnh gia đình — và mã quà tặng thêm 1 hũ tươi cho đơn đầu tiên qua Zalo.",
  leadButtonLabel: "NHẬN CẨM NANG MIỄN PHÍ",
  leadThanksTitle:
    "Cảm ơn bạn! Cẩm nang sẽ được gửi qua Zalo. P.S. Nhắn mã KHACHMOI qua Zalo 0911 682 786 để được tặng thêm 1 hũ tươi khi đặt thử đơn đầu tiên nhé!",
} as const;

export const FOOTER_DATA = {
  brandSub: "SỮA CHUA NẾP CẨM",
  tagline: "Ủ mới mỗi ngày • Sạch lành • Êm bụng",
  directLabel: "Quầy mua trực tiếp",
  hotlineLabel: "Hotline / Zalo đặt giao lạnh",
  qrLabel: "QR Zalo đặt hàng nhanh (1:1)",
  disclaimer:
    "Cam kết 3 Không: không đường hóa học, không chất bảo quản, không hàng tồn quá hạn. Bảo quản ngăn mát 2–4°C, hạn sử dụng 9 ngày, dùng ngon nhất trong 5 ngày đầu.",
  links: [
    { label: "Cam kết 3 Không", href: "#cam-ket-3-khong" },
    { label: "Bảng giá & Combo", href: "#bang-gia" },
    { label: "Lộ trình 3 bước", href: "#lo-trinh" },
    { label: "Câu hỏi thường gặp", href: "#faq" },
  ],
} as const;
