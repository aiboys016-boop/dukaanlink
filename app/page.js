import LandingScreen from "../components/landing-screen";
import { createPublicClient } from "../lib/supabaseClient";

export const metadata = {
  title: "Pithoragarh ki Dukanein — local shops, order on WhatsApp",
  description:
    "Pithoragarh ki saari local dukanein ek jagah. Products dekhein aur seedha WhatsApp par order karein. Koi app download nahi.",
};

export const revalidate = 60;

async function getSellers() {
  try {
    const supabase = createPublicClient();
    const { data, error } = await supabase
      .from("businesses")
      .select("name, slug, category, city, logo_url, cover_url, address")
      .order("created_at", { ascending: true })
      .limit(60);
    if (error) throw error;
    return Array.isArray(data) ? data : [];
  } catch (error) {
    console.error("home: sellers fetch failed", error?.message || error);
    return [];
  }
}

export default async function Home() {
  const sellers = await getSellers();
  return <LandingScreen sellers={sellers} />;
}
