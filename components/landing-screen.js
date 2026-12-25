"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CheckCircle2,
  MessageCircleMore,
  MapPin,
  Store,
  StoreIcon,
  ShoppingBag,
  Search,
  Star,
  Truck,
  Bike,
} from "lucide-react";
import { LanguageToggle, useI18n } from "./i18n-provider";
import { supabase } from "../lib/supabaseClient";
import { BrandMark } from "./brand-logo";
import { resolveImage } from "../lib/drive";

function initials(name = "") {
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

function ShopCard({ shop, label, itemsSuffix, featuredLabel, pickupLabel, deliveryLabel, courierLabel }) {
  const photo = resolveImage(shop.cover_url || shop.logo_url, 600);
  return (
    <Link href={`/shop/${shop.slug}`} className="dir-card">
      <div className="dir-card-photo">
        {shop.featured ? (
          <span className="dir-featured-tag">
            <Star size={10} strokeWidth={2.6} />
            {featuredLabel}
          </span>
        ) : null}
        {photo ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={photo} alt={shop.name} loading="lazy" />
        ) : (
          <span className="dir-card-mono">{initials(shop.name)}</span>
        )}
        {shop.itemCount > 0 ? (
          <span className="dir-card-badge">
            {shop.itemCount} {itemsSuffix}
          </span>
        ) : null}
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
        {shop.fulfilment ? (
          <div className="dir-fulfil">
            {shop.fulfilment.local_delivery ? (
              <span className="fulfil-chip">
                <Bike size={10} strokeWidth={2.4} />
                {deliveryLabel}
              </span>
            ) : null}
            {shop.fulfilment.courier ? (
              <span className="fulfil-chip">
                <Truck size={10} strokeWidth={2.4} />
                {courierLabel}
              </span>
            ) : null}
            {shop.fulfilment.pickup && !shop.fulfilment.local_delivery && !shop.fulfilment.courier ? (
              <span className="fulfil-chip">
                <Store size={10} strokeWidth={2.4} />
                {pickupLabel}
              </span>
            ) : null}
          </div>
        ) : null}
        <span className="dir-card-cta">{label}</span>
      </div>
    </Link>
  );
}

export default function LandingScreen({ sellers = [] }) {
  const { t } = useI18n();
  const router = useRouter();
  const [query, setQuery] = useState("");
  const [category, setCategory] = useState("__all__");

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      if (data.session) router.replace("/dashboard");
    });
  }, [router]);

  const categories = useMemo(() => {
    const map = new Map();
    for (const shop of sellers) {
      const key = (shop.category || "").trim();
      if (!key) continue;
      map.set(key, (map.get(key) || 0) + 1);
    }
    return [...map.entries()].sort((a, b) => b[1] - a[1]);
  }, [sellers]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return sellers.filter((shop) => {
      if (category !== "__all__" && (shop.category || "").trim() !== category) return false;
      if (!q) return true;
      return [shop.name, shop.category, shop.city, shop.address]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(q);
    });
  }, [sellers, query, category]);

  const steps = [
    { icon: Store, title: t("landing.how1"), text: t("landing.how1Text") },
    { icon: ShoppingBag, title: t("landing.how2"), text: t("landing.how2Text") },
    { icon: MessageCircleMore, title: t("landing.how3"), text: t("landing.how3Text") },
  ];

  return (
    <div className="mobile-shell landing-shell">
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

          <div className="dir-search-wrap">
            <Search size={17} strokeWidth={2.3} className="dir-search-icon" />
            <input
              className="dir-search"
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("landing.searchPlaceholder")}
              aria-label={t("landing.searchPlaceholder")}
            />
          </div>
        </section>

        <section className="dir-section">
          <div className="dir-head">
            <h2>{t("landing.shopsHeading")}</h2>
            <span className="dir-count">
              {filtered.length} {t("landing.shopsCountSuffix")}
            </span>
          </div>

          {categories.length > 0 ? (
            <div className="dir-chips" role="group" aria-label={t("landing.shopsHeading")}>
              <button
                type="button"
                className={`dir-filter ${category === "__all__" ? "active" : ""}`}
                onClick={() => setCategory("__all__")}
              >
                {t("landing.allChips")}
                <span className="dir-filter-count">{sellers.length}</span>
              </button>
              {categories.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  className={`dir-filter ${category === name ? "active" : ""}`}
                  onClick={() => setCategory(category === name ? "__all__" : name)}
                >
                  {name}
                  <span className="dir-filter-count">{count}</span>
                </button>
              ))}
            </div>
          ) : null}

          {filtered.length === 0 ? (
            <p className="dir-empty">
              <StoreIcon size={18} strokeWidth={2.2} />
              {sellers.length === 0 ? t("landing.emptyDir") : t("landing.emptySearch")}
            </p>
          ) : (
            <div className="dir-grid">
              {filtered.map((shop) => (
                <ShopCard
                  key={shop.slug}
                  shop={shop}
                  label={t("landing.visitShop")}
                  itemsSuffix={t("landing.itemsSuffix")}
                  featuredLabel={t("landing.featuredBadge")}
                  pickupLabel={t("landing.pickupOnly")}
                  deliveryLabel={t("landing.localDelivery")}
                  courierLabel={t("landing.courierBadge")}
                />
              ))}
            </div>
          )}
        </section>

        <section className="how-section">
          <h2>{t("landing.howTitle")}</h2>
          <ol className="how-list">
            {steps.map(({ icon: Icon, title, text }, index) => (
              <li key={title} className="how-step">
                <span className="how-num">{index + 1}</span>
                <div>
                  <p className="how-step-title">
                    <Icon size={15} strokeWidth={2.3} />
                    {title}
                  </p>
                  <p className="how-step-text">{text}</p>
                </div>
              </li>
            ))}
          </ol>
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

        <footer className="home-footer">
          <div className="home-footer-brand">
            <BrandMark size={26} />
            <span className="brand-mark">
              Pitho<span className="accent">Bazaar</span>
            </span>
          </div>
          <p className="home-footer-tagline">{t("landing.footerTagline")}</p>
          <p className="home-footer-note">{t("landing.footerNote")}</p>
          <nav className="home-footer-links">
            <Link href="/bazaar">{t("landing.footerCategories")}</Link>
            <Link href="/signup">{t("landing.cta")}</Link>
            <Link href="/signin">{t("login.switchToLogin")}</Link>
          </nav>
          <p className="home-footer-copy">
            © {new Date().getFullYear()} · {t("landing.footerRights")}
          </p>
        </footer>
      </main>
    </div>
  );
}
