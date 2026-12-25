import Link from "next/link";
import { notFound } from "next/navigation";
import { getPublicShops, groupCategories, shopsInCategory } from "../../../lib/catalog";
import { createPublicClient } from "../../../lib/supabaseClient";
import { getSiteUrl } from "../../../lib/seo";
import { resolveImage } from "../../../lib/drive";
import { BrandMark } from "../../../components/brand-logo";

export const revalidate = 120;

const CITY = "Pithoragarh";

async function getCategory(slug) {
  const shops = await getPublicShops();
  const categories = groupCategories(shops);
  const category = categories.find((entry) => entry.slug === slug);
  if (!category) return { category: null, shops: [], items: [], categories };

  const shopsInIt = shopsInCategory(shops, slug);
  const ids = shopsInIt.map((shop) => shop.id).filter(Boolean);

  let items = [];
  if (ids.length > 0) {
    try {
      const supabase = createPublicClient();
      const { data } = await supabase
        .from("menu_items")
        .select("name, price, category, photo_url, business_id, in_stock")
        .in("business_id", ids)
        .order("sort_order", { ascending: true })
        .limit(120);
      items = Array.isArray(data) ? data : [];
    } catch (error) {
      console.error("category: items fetch failed", error?.message || error);
    }
  }

  return { category, shops: shopsInIt, items, categories };
}

export async function generateMetadata({ params }) {
  const { category: slug } = await params;
  const { category, shops } = await getCategory(slug);
  // Resolve the 404 here (before streaming starts) so crawlers get a real 404.
  if (!category) notFound();
  const title = `${category.name} in ${CITY} — ${category.count} shops on WhatsApp`;
  const description = `${CITY} ki ${category.count} ${category.name} dukanein ek jagah. Products dekhein, daam compare karein aur seedha WhatsApp par order karein. Koi app nahi, koi commission nahi.`;
  const url = `${getSiteUrl()}/bazaar/${category.slug}`;
  const image = shops.find((shop) => shop.cover_url || shop.logo_url);

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      url,
      siteName: "Pitho Bazaar",
      title,
      description,
      images: [{ url: "/og-pitho-bazaar.png", alt: "Pitho Bazaar" }],
    },
    twitter: { card: "summary_large_image", title, description },
    robots: { index: true, follow: true },
    other: image ? { "og:image:alt": image.name || "shop" } : undefined,
  };
}

export default async function CategoryPage({ params }) {
  const { category: slug } = await params;
  const { category, shops, items, categories } = await getCategory(slug);
  if (!category) notFound();

  const siteUrl = getSiteUrl();
  const url = `${siteUrl}/bazaar/${category.slug}`;

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    name: `${category.name} shops in ${CITY}`,
    url,
    isPartOf: { "@type": "WebSite", name: "Pitho Bazaar", url: siteUrl },
    mainEntity: {
      "@type": "ItemList",
      numberOfItems: shops.length,
      itemListElement: shops.map((shop, index) => ({
        "@type": "ListItem",
        position: index + 1,
        name: shop.name,
        url: `${siteUrl}/shop/${shop.slug}`,
      })),
    },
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
          <Link href="/">Home</Link> <span>/</span>
          <Link href="/bazaar">Categories</Link> <span>/</span> <strong>{category.name}</strong>
        </nav>

        <h1 className="seo-h1">
          {category.name} in {CITY}
        </h1>
        <p className="seo-lede">
          {category.count} {category.name} dukanein {CITY} mein. Products dekhein, daam compare
          karein aur seedha WhatsApp par order karein — koi app download nahi.
        </p>

        <section className="dir-section">
          <div className="dir-head">
            <h2>Dukanein</h2>
            <span className="dir-count">{shops.length} listed</span>
          </div>
          <div className="dir-grid">
            {shops.map((shop) => {
              const photo = resolveImage(shop.cover_url || shop.logo_url, 600);
              return (
                <Link key={shop.slug} href={`/shop/${shop.slug}`} className="dir-card">
                  <div className="dir-card-photo">
                    {photo ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img src={photo} alt={shop.name} loading="lazy" />
                    ) : (
                      <span className="dir-card-mono">{shop.name.slice(0, 2).toUpperCase()}</span>
                    )}
                    {shop.itemCount > 0 ? (
                      <span className="dir-card-badge">{shop.itemCount} items</span>
                    ) : null}
                  </div>
                  <div className="dir-card-body">
                    <p className="dir-card-name">{shop.name}</p>
                    <p className="dir-city">{shop.city || CITY}</p>
                    <span className="dir-card-cta">View shop →</span>
                  </div>
                </Link>
              );
            })}
          </div>
        </section>

        {items.length > 0 ? (
          <section className="seo-items">
            <h2>Popular products</h2>
            <ul className="seo-item-list">
              {items.slice(0, 24).map((item, index) => (
                <li key={`${item.business_id}-${item.name}-${index}`} className="seo-item">
                  <span className="seo-item-name">{item.name}</span>
                  <span className="seo-item-price">₹{Number(item.price).toLocaleString("en-IN")}</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="seo-more">
          <h2>Doosri categories</h2>
          <div className="seo-chips">
            {categories
              .filter((entry) => entry.slug !== category.slug)
              .map((entry) => (
                <Link key={entry.slug} href={`/bazaar/${entry.slug}`} className="dir-filter">
                  {entry.name}
                  <span className="dir-filter-count">{entry.count}</span>
                </Link>
              ))}
          </div>
        </section>

        <footer className="home-footer">
          <Link href="/signup" className="primary-cta" style={{ width: "100%", justifyContent: "center" }}>
            Apni dukan free mein jodein
          </Link>
          <p className="home-footer-copy">
            © {new Date().getFullYear()} · {CITY}, Uttarakhand
          </p>
        </footer>
      </main>
    </div>
  );
}
