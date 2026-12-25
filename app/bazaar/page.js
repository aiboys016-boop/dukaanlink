import Link from "next/link";
import { getPublicShops, groupCategories } from "../../lib/catalog";
import { getSiteUrl } from "../../lib/seo";
import { BrandMark } from "../../components/brand-logo";

export const revalidate = 120;

export const metadata = {
  title: "All categories — local shops in Pithoragarh",
  description:
    "Pithoragarh ki saari categories: kirana, boutique, salon, tuition aur zyada. Har dukan ka catalog dekhein aur WhatsApp par order karein.",
  alternates: { canonical: "/bazaar" },
};

export default async function BazaarIndex() {
  const shops = await getPublicShops();
  const categories = groupCategories(shops);
  const siteUrl = getSiteUrl();

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: "Pitho Bazaar categories",
    url: `${siteUrl}/bazaar`,
    hasPart: categories.map((category) => ({
      "@type": "CollectionPage",
      name: `${category.name} shops in Pithoragarh`,
      url: `${siteUrl}/bazaar/${category.slug}`,
    })),
  };

  return (
    <div className="mobile-shell landing-shell">
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <div className="landing-topbar">
        <Link href="/" className="brand-lockup" style={{ textDecoration: "none", color: "inherit" }}>
          <BrandMark size={30} />
          <span className="brand-mark">
            Pitho<span className="accent">Bazaar</span>
          </span>
        </Link>
      </div>

      <main className="landing-main">
        <nav className="crumb">
          <Link href="/">Home</Link> <span>/</span> <strong>Categories</strong>
        </nav>

        <h1 className="seo-h1">Pithoragarh ki saari dukanein</h1>
        <p className="seo-lede">
          Category chunein aur us category ki saari local dukanein dekhein. Order seedha WhatsApp par.
        </p>

        <div className="dir-grid" style={{ marginTop: "1rem" }}>
          {categories.map((category) => (
            <Link key={category.slug} href={`/bazaar/${category.slug}`} className="dir-card">
              <div className="dir-card-photo">
                <span className="dir-card-mono">{category.name.slice(0, 2).toUpperCase()}</span>
              </div>
              <div className="dir-card-body">
                <p className="dir-card-name">{category.name}</p>
                <p className="dir-city">{category.count} shops</p>
                <span className="dir-card-cta">Dekhein →</span>
              </div>
            </Link>
          ))}
        </div>

        {categories.length === 0 ? (
          <p className="dir-empty">Abhi koi category nahi hai.</p>
        ) : null}
      </main>
    </div>
  );
}
