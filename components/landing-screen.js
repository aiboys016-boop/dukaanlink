"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, MessageCircleMore, MapPin, Store, StoreIcon } from "lucide-react";
import { LanguageToggle, useI18n } from "./i18n-provider";
import { supabase } from "../lib/supabaseClient";
import { BrandMark } from "./brand-logo";

function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function ShopCard({ shop, label }) {
  const photo = shop.cover_url || shop.logo_url;
  return (
    <Link href={`/shop/${shop.slug}`} className="dir-card">
      <div className="dir-card-photo">
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={shop.name} loading="lazy" />
        ) : (
          <span className="dir-card-mono">{initials(shop.name)}</span>
        )}
      </div>
      <div className="dir-card-body">
        <p className="dir-card-name">{shop.name}</p>
        <div className="dir-card-meta">
          {shop.category ? <span className="dir-chip">{shop.category}</span> : null}
          {shop.city ? (
            <span className="dir-city">
              <MapPin size={12} strokeWidth={2.4} />
              {shop.city}
            </span>
          ) : null}
        </div>
        <span className="dir-card-cta">{label}</span>
      </div>
    </Link>
  );
}

export default function LandingScreen({ sellers = [] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
    });
  }, [router]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return sellers;
    return sellers.filter((s) =>
      [s.name, s.category, s.city, s.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q)
    );
  }, [sellers, query]);

  return (
    <div className="mobile-shell">
      <div className="landing-topbar">
        <div className="brand-lockup">
          <BrandMark size={32} />
          <div className="brand-mark">
            <span>Pitho</span>
            <span className="accent">Bazaar</span>
          </div>
        </div>
        <LanguageToggle />
      </div>

      <main className="landing-main">
        <section className="home-hero">
          <p className="home-hero-kicker">{t("landing.kicker")}</p>
          <h1>{t("landing.directoryTitle")}</h1>
          <p className="home-hero-sub">{t("landing.directorySub")}</p>

          <div className="landing-hero-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="https://images.unsplash.com/photo-1542838132-92c53300491e?w=1200&q=80"
              alt="Local business catalog preview"
            />
            <div className="landing-order-pill">
              <div className="landing-order-icon">
                <MessageCircleMore size={18} strokeWidth={2.1} />
              </div>
              <div className="landing-order-copy">
                <p>{t("landing.badgeTitle")}</p>
                <span>{t("landing.badgeItem")}</span>
              </div>
              <CheckCircle2 size={18} className="success-icon" strokeWidth={2.2} />
            </div>
          </div>

          <input
            className="dir-search"
            type="search"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t("landing.searchPlaceholder")}
            aria-label={t("landing.searchPlaceholder")}
          />
        </section>

        <section className="dir-section">
          <div className="dir-head">
            <h2>{t("landing.shopsHeading")}</h2>
            <span className="dir-count">
              {filtered.length} {t("landing.shopsCountSuffix")}
            </span>
          </div>

          {filtered.length === 0 ? (
            <p className="dir-empty">
              <StoreIcon size={18} strokeWidth={2.2} />
              {sellers.length === 0 ? t("landing.emptyDir") : t("landing.emptySearch")}
            </p>
          ) : (
            <div className="dir-grid">
              {filtered.map((shop) => (
                <ShopCard key={shop.slug} shop={shop} label={t("landing.visitShop")} />
              ))}
            </div>
          )}
        </section>

        <section className="seller-cta">
          <div className="seller-cta-icon">
            <Store size={20} strokeWidth={2.2} />
          </div>
          <div>
            <p className="seller-cta-title">{t("landing.ownShopTitle")}</p>
            <p className="seller-cta-sub">{t("landing.subtitle")}</p>
          </div>
          <Link href="/signup" className="primary-cta">
            {t("landing.cta")}
          </Link>
          <p className="muted seller-cta-login">
            {t("login.hasAccount")}{" "}
            <Link
              href="/signin"
              style={{ color: "var(--primary)", fontWeight: 700, textDecoration: "underline" }}
            >
              {t("login.switchToLogin")}
            </Link>
          </p>
        </section>
      </main>
    </div>
  );
}
