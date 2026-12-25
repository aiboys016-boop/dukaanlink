import { createPublicClient, isDemoMode } from "../../../lib/supabaseClient";
import { buildShopJsonLd, getSiteUrl, shopDescription, shopTitle } from "../../../lib/seo";
import { resolveImage } from "../../../lib/drive";
import ShopClient from "./ShopClient";
import DemoShopLoader from "./DemoShopLoader";

async function getShop(slug) {
  const supabase = createPublicClient();
  const { data: business } = await supabase
    .from("businesses")
    .select("*")
    .eq("slug", slug)
    .maybeSingle();

  if (!business) return { business: null, items: [] };

  let { data: items, error } = await supabase
    .from("menu_items")
    .select("*, item_variants(*)")
    .eq("business_id", business.id)
    .order("category", { ascending: true });

  // Newer schemas include variants / sort_order; ignore if not migrated yet.
  if (error) {
    const retry = await supabase
      .from("menu_items")
      .select("*")
      .eq("business_id", business.id);
    items = retry.data;
  }

  return { business, items: items || [] };
}

export async function generateMetadata({ params }) {
  const { slug } = await params;
  const { business, items } = await getShop(slug);
  const siteUrl = getSiteUrl();

  if (!business) {
    if (isDemoMode()) {
      // Seller-created demo shops live only in the visitor's browser —
      // server-side we only know the seed shop, so keep metadata generic.
      return {
        title: "Shop | Pitho Bazaar Demo",
        robots: { index: false, follow: false },
      };
    }
    return {
      title: "Shop not found | Pitho Bazaar",
      robots: { index: false, follow: false },
    };
  }

  const title = shopTitle(business);
  const description = shopDescription(business, items.length);
  const url = `${siteUrl}/shop/${business.slug}`;
  const rawImage = business.cover_url || business.logo_url || items.find((i) => i.photo_url)?.photo_url;
  const resolved = rawImage ? resolveImage(rawImage, 1200) : null;
  // Drive links resolve to a relative proxy path — OG tags need an absolute URL.
  const image = resolved ? (resolved.startsWith("http") ? resolved : `${siteUrl}${resolved}`) : null;

  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      type: "website",
      locale: "en_IN",
      url,
      title,
      description,
      siteName: "Pitho Bazaar",
      images: image ? [{ url: image, alt: business.name }] : undefined,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: image ? [image] : undefined,
    },
    robots: { index: true, follow: true },
  };
}

export default async function ShopPage({ params }) {
  const { slug } = await params;

  // Demo mode: render client-side loader (reads the browser's demo store),
  // pre-seeded with the server snapshot for instant first paint.
  if (isDemoMode()) {
    const { business, items } = await getShop(slug);
    return <DemoShopLoader slug={slug} initial={{ business, items }} />;
  }

  const { business, items } = await getShop(slug);
  const siteUrl = getSiteUrl();

  if (!business) {
    return (
      <div className="mobile-shell">
        <div className="page" style={{ paddingTop: "4rem" }}>
          <h1>Page not found</h1>
          <p className="muted">This link does not match any business page. Check the URL.</p>
        </div>
      </div>
    );
  }

  const jsonLd = buildShopJsonLd(business, items, siteUrl);

  return (
    <>
      <script
        type="application/ld+json"
        dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }}
      />
      <ShopClient business={business} items={items} />
    </>
  );
}
