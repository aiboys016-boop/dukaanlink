import { createPublicClient } from "../lib/supabaseClient";
import { getSiteUrl } from "../lib/seo";
import { groupCategories } from "../lib/catalog";

export default async function sitemap() {
  const siteUrl = getSiteUrl();
  const supabase = createPublicClient();

  const { data: shops } = await supabase
    .from("businesses")
    .select("slug, category, created_at")
    .order("created_at", { ascending: false })
    .limit(5000);

  const rows = Array.isArray(shops) ? shops : [];

  const staticRoutes = [
    { url: siteUrl, changeFrequency: "daily", priority: 1, lastModified: new Date() },
    { url: `${siteUrl}/bazaar`, changeFrequency: "weekly", priority: 0.9, lastModified: new Date() },
  ];

  const categories = groupCategories(
    rows.map((row) => ({ slug: row.slug, category: row.category }))
  );

  const categoryRoutes = categories.map((category) => ({
    url: `${siteUrl}/bazaar/${category.slug}`,
    changeFrequency: "weekly",
    priority: 0.85,
    lastModified: new Date(),
  }));

  const shopRoutes = rows.map((shop) => ({
    url: `${siteUrl}/shop/${shop.slug}`,
    lastModified: shop.created_at ? new Date(shop.created_at) : new Date(),
    changeFrequency: "daily",
    priority: 0.8,
  }));

  return [...staticRoutes, ...categoryRoutes, ...shopRoutes];
}
