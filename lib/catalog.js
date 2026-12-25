import { createPublicClient } from "./supabaseClient";
import { categorySlug } from "./drive";

const SELECT_WITH_COUNTS =
  "id, name, slug, category, city, address, logo_url, cover_url, featured, plan, paid_until, fulfilment, delivery_note, listing_status, menu_items(count)";
const SELECT_BASIC =
  "id, name, slug, category, city, address, logo_url, cover_url, featured, plan, paid_until, fulfilment, delivery_note, listing_status";

function normalize(rows) {
  if (!Array.isArray(rows)) return [];
  // Seller approval: only approved shops are publicly listed.
  return rows
    .filter((row) => !row.listing_status || row.listing_status === "approved")
    .map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    city: row.city,
    address: row.address,
    logo_url: row.logo_url,
    cover_url: row.cover_url,
    featured: Boolean(row.featured),
    plan: row.plan || "free",
    paidUntil: row.paid_until || null,
    fulfilment: row.fulfilment || null,
    deliveryNote: row.delivery_note || null,
    itemCount: Array.isArray(row.menu_items) ? row.menu_items[0]?.count ?? 0 : 0,
  }));
}

/** Every publicly listed shop, newest data each ISR window. */
export async function getPublicShops() {
  const supabase = createPublicClient();
  try {
    const { data, error } = await supabase
      .from("businesses")
      .select(SELECT_WITH_COUNTS)
      .order("created_at", { ascending: true })
      .limit(200);
    if (error) throw error;
    return sortFeaturedFirst(normalize(data));
  } catch (error) {
    console.error("catalog: fetch with counts failed", error?.message || error);
    try {
      const { data } = await supabase
        .from("businesses")
        .select(SELECT_BASIC)
        .order("created_at", { ascending: true })
        .limit(200);
      return sortFeaturedFirst(normalize(data));
    } catch (fallbackError) {
      console.error("catalog: fallback failed", fallbackError?.message || fallbackError);
      return [];
    }
  }
}

function sortFeaturedFirst(shops) {
  return [...shops].sort((a, b) => Number(b.featured) - Number(a.featured));
}

/** [{ name, slug, count }] ordered by how many shops use the category. */
export function groupCategories(shops) {
  const map = new Map();
  for (const shop of shops) {
    const name = (shop.category || "").trim();
    if (!name) continue;
    const slug = categorySlug(name);
    if (!slug) continue;
    const entry = map.get(slug) || { name, slug, count: 0, shops: [] };
    entry.count += 1;
    entry.shops.push(shop);
    map.set(slug, entry);
  }
  return [...map.values()].sort((a, b) => b.count - a.count);
}

export function shopsInCategory(shops, slug) {
  return shops.filter((shop) => categorySlug((shop.category || "").trim()) === slug);
}
