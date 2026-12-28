import { EXPLANATORY_DATA, LANDING_ADDRESS_BL, LANDING_ADDRESS_SG, LANDING_IMAGES, LANDING_PHONE_RAW, LANDING_SITE_URL, PRICING_PACKAGES } from "@/lib/landing-data";

export function LandingJsonLd() {
  const prices = PRICING_PACKAGES.map((p) => p.priceValue);
  const data = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "FoodEstablishment",
        name: "Sữa Chua Nếp Cẩm Những Cô Gái",
        url: `${LANDING_SITE_URL}/`,
        image: `${LANDING_SITE_URL}${LANDING_IMAGES.hero}`,
        telephone: `+84${LANDING_PHONE_RAW.slice(1)}`,
        servesCuisine: "Sữa chua nếp cẩm thủ công",
        priceRange: "9.000 đ - 180.000 đ",
        department: [
          { "@type": "FoodEstablishment", name: "Những Cô Gái — Chi nhánh Sài Gòn", address: { "@type": "PostalAddress", streetAddress: LANDING_ADDRESS_SG, addressLocality: "Gò Vấp", addressRegion: "TPHCM", addressCountry: "VN" } },
          { "@type": "FoodEstablishment", name: "Những Cô Gái — Chi nhánh Bảo Lộc", address: { "@type": "PostalAddress", streetAddress: LANDING_ADDRESS_BL, addressLocality: "Bảo Lộc", addressRegion: "Lâm Đồng", addressCountry: "VN" } },
        ],
      },
      {
        "@type": "Product",
        name: "Sữa Chua Nếp Cẩm Những Cô Gái",
        description: "Sữa chua nếp cẩm ủ mới mỗi ngày — Cam kết 3 Không: không đường hóa học, không chất bảo quản, không hàng tồn quá hạn.",
        image: `${LANDING_SITE_URL}${LANDING_IMAGES.hero}`,
        brand: { "@type": "Brand", name: "Những Cô Gái" },
        offers: { "@type": "AggregateOffer", priceCurrency: "VND", lowPrice: Math.min(...prices), highPrice: Math.max(...prices), offerCount: PRICING_PACKAGES.length },
      },
      {
        "@type": "FAQPage",
        mainEntity: EXPLANATORY_DATA.faqs.map((f) => ({ "@type": "Question", name: f.q, acceptedAnswer: { "@type": "Answer", text: f.a } })),
      },
    ],
  };

  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(data).replace(/</g, "\\u003c") }} />;
}
