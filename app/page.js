import LandingScreen from "../components/landing-screen";
import { createPublicClient } from "../lib/supabaseClient";

const SITE_URL = process.env.NEXT_PUBLIC_SITE_URL || "https://dukaanlink-two.vercel.app";
const TITLE = "Pithoragarh ki Dukanein — local shops, order on WhatsApp";
const DESC =
  "Pithoragarh ki saari local dukanein ek jagah. Products dekhein aur seedha WhatsApp par order karein. Koi app download nahi, koi commission nahi.";

export const metadata = {
  title: TITLE,
  description: DESC,
  alternates: { canonical: "/" },
  openGraph: {
    type: "website",
    url: SITE_URL,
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

/**
 * Pulls every listed shop with its live item count (embedded aggregate).
 * Public read only — RLS keeps orders/customers private.
 */
async function getSellers() {
  const supabase = createPublicClient();
  const full =
    "name, slug, category, city, address, logo_url, cover_url, menu_items(count)";

  try {
    const { data, error } = await supabase
      .from("businesses")
      .select(full)
      .order("created_at", { ascending: true })
      .limit(60);
    if (error) throw error;
    return normalize(data);
  } catch (error) {
    console.error("home: sellers fetch failed, retrying without counts", error?.message || error);
    try {
      const { data } = await supabase
        .from("businesses")
        .select("name, slug, category, city, address, logo_url, cover_url")
        .order("created_at", { ascending: true })
        .limit(60);
      return normalize(data);
    } catch (fallbackError) {
      console.error("home: sellers fallback failed", fallbackError?.message || fallbackError);
      return [];
    }
  }
}

function normalize(rows) {
  if (!Array.isArray(rows)) return [];
  return rows.map((row) => ({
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

export default async function Home() {
  const sellers = await getSellers();
  return <LandingScreen sellers={sellers} />;
}
