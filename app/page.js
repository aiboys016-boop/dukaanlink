import LandingScreen from "../components/landing-screen";
import { getPublicShops } from "../lib/catalog";
import { getSiteUrl } from "../lib/seo";

const TITLE = "Pithoragarh ki Dukanein — local shops, order on WhatsApp";
const DESC =
  "Pithoragarh ki saari local dukanein ek jagah. Products dekhein aur seedha WhatsApp par order karein. Koi app download nahi, koi commission nahi.";

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    siteName: "Pitho Bazaar",
    title: TITLE,
    description: DESC,
    images: [{ url: "/og-pitho-bazaar.png", width: 1200, height: 630, alt: "Pitho Bazaar" }],
  },
  twitter: {
    card: "summary_large_image",
    title: TITLE,
    description: DESC,
    images: ["/og-pitho-bazaar.png"],
  },
};

export const revalidate = 60;

export default async function Home() {
  const sellers = await getPublicShops();
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "WebSite",
    name: "Pitho Bazaar",
    url: siteUrl,
    description: DESC,
    inLanguage: ["hi-IN", "en-IN"],
    publisher: { "@type": "Organization", name: "Pitho Bazaar", url: siteUrl },
    potentialAction: {
      "@type": "SearchAction",
      target: `${siteUrl}/bazaar?q={search_term_string}`,
      "query-input": "required name=search_term_string",
    },
    mainEntity: {
      "@type": "ItemList",
      name: "Local shops in Pithoragarh",
      numberOfItems: sellers.length,
      itemListElement: sellers.map((shop, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: shop.name,
        url: `${siteUrl}/shop/${shop.slug}`,
      })),
    },
  };

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <LandingScreen sellers={sellers} />
    </>
  );
}
