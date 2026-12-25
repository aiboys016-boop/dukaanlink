import { createPublicClient } from "./supabaseClient";
import { categorySlug } from "./drive";

const SELECT_WITH_COUNTS =
  "id, name, slug, category, city, address, logo_url, cover_url, menu_items(count)";
const SELECT_BASIC = "id, name, slug, category, city, address, logo_url, cover_url";

function normalize(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
    id: row.id,
    name: row.name,
    slug: row.slug,
    category: row.category,
    city: row.city,
    address: row.address,
    logo_url: row.logo_url,
    cover_url: row.cover_url,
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
    return normalize(data);
  } catch (error) {
    console.error("catalog: fetch with counts failed", error?.message || error);
    try {
      const { data } = await supabase
        .from("businesses")
        .select(SELECT_BASIC)
        .order("created_at", { ascending: true })
        .limit(200);
      return normalize(data);
    } catch (fallbackError) {
      console.error("catalog: fallback failed", fallbackError?.message || fallbackError);
      return [];
    }
  }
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
