import Link from "next/link";
import { BrandMark } from "../components/brand-logo";

export const metadata = {
  title: "Page nahi mila",
  robots: { index: false, follow: false },
};

export default function NotFound() {
  return (
    <div className="mobile-shell">
      <main className="landing-main" style={{ paddingTop: "3rem", textAlign: "center" }}>
        <div style={{ display: "flex", justifyContent: "center" }}>
          <BrandMark size={56} />
        </div>
        <h1 className="seo-h1" style={{ marginTop: "1rem" }}>
          Yeh page nahi mila
        </h1>
        <p className="seo-lede">
          404 — ho sakta hai dukan ka link badal gaya ho ya page hata diya gaya ho.
        </p>
        <div style={{ marginTop: "1.4rem", display: "flex", flexDirection: "column", gap: "0.5rem" }}>
          <Link href="/" className="primary-cta" style={{ justifyContent: "center" }}>
            Pithoragarh ki Dukanein dekhein
          </Link>
          <Link href="/bazaar" className="secondary-cta" style={{ justifyContent: "center" }}>
            Saari categories
          </Link>
        </div>
      </main>
    </div>
  );
}
