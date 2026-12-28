import { EXPLANATORY_DATA, LANDING_IMAGES, LANDING_PHONE_RAW, LANDING_SITE_URL, PRICING_PACKAGES } from "@/lib/landing-data";

export function LandingJsonLd() {
  const prices = PRICING_PACKAGES.map((p) => p.priceValue);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FoodEstablishment",
        name: "Những Cô Gái - Sữa Chua Nếp Cẩm",
        url: `${LANDING_SITE_URL}/`,
        image: `${LANDING_SITE_URL}${LANDING_IMAGES.hero}`,
        telephone: `+84${LANDING_PHONE_RAW.slice(1)}`,
        servesCuisine: "Sữa chua nếp cẩm thủ công",
        priceRange: "9.000 đ - 180.000 đ",
        address: { "@type": "PostalAddress", streetAddress: "209 Đường số 8, Phường 11", addressLocality: "Gò Vấp", addressRegion: "TPHCM", addressCountry: "VN" },
        department: [
          { "@type": "FoodEstablishment", name: "Những Cô Gái — Chi nhánh Sài Gòn", address: { "@type": "PostalAddress", streetAddress: "209 Đường số 8, Phường 11", addressLocality: "Gò Vấp", addressRegion: "TPHCM", addressCountry: "VN" } },
          { "@type": "FoodEstablishment", name: "Những Cô Gái — Chi nhánh Bảo Lộc", address: { "@type": "PostalAddress", streetAddress: "40 Phan Đăng Lưu, Phường 1", addressLocality: "Bảo Lộc", addressRegion: "Lâm Đồng", addressCountry: "VN" } },
        ],
      },
      {
        "@type": "Product",
        name: "Những Cô Gái - Sữa Chua Nếp Cẩm",
        description: "Sữa chua nếp cẩm ủ mới mỗi ngày — Cam kết 3 Không: không đường hóa học, không chất bảo quản, không hàng tồn quá hạn.",
        image: `${LANDING_SITE_URL}${LANDING_IMAGES.hero}`,
        brand: { "@type": "Brand", name: "Những Cô Gái" },
        offers: {
          "@type": "AggregateOffer",
          priceCurrency: "VND",
          lowPrice: Math.min(...prices),
          highPrice: Math.max(...prices),
          offerCount: PRICING_PACKAGES.length,
          availability: "https://schema.org/InStock",
          offers: PRICING_PACKAGES.map((p) => ({
            "@type": "Offer",
            name: p.name,
            price: p.priceValue,
            priceCurrency: "VND",
            availability: "https://schema.org/InStock",
            url: `${LANDING_SITE_URL}/#bang-gia`,
          })),
        },
      },
      {
        "@type": "FAQPage",
        mainEntity: EXPLANATORY_DATA.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
