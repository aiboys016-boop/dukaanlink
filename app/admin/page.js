"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  IndianRupee,
  Loader2,
  Power,
  ShoppingBag,
  Star,
  Tag,
  Trash2,
  Users,
  XCircle,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";

const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
  .split(",")
  .map((email) => email.trim().toLowerCase())
  .filter(Boolean);

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

export default function AdminPage() {
  const router = useRouter();
  const [state, setState] = useState("checking"); // checking | denied | ready
  const [email, setEmail] = useState("");
  const [shops, setShops] = useState([]);
  const [orders, setOrders] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [error, setError] = useState("");
  const [form, setForm] = useState({ business_id: "", code: "", percent: "10" });

  useEffect(() => {
    let active = true;
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return;
      const user = data.session?.user;
      if (!user) {
        router.replace("/signin");
        return;
      }
      const addr = (user.email || "").toLowerCase();
      setEmail(addr);
      if (!ADMIN_EMAILS.includes(addr)) {
        setState("denied");
        return;
      }
      setState("ready");
    });
    return () => {
      active = false;
    };
  }, [router]);

  useEffect(() => {
    if (state !== "ready") return;
    loadAll();
  }, [state]);

  async function loadAll() {
    setError("");
    const [shopRes, orderRes, discountRes] = await Promise.all([
      supabase
        .from("businesses")
        .select("id, name, slug, category, city, plan, paid_until, featured, listing_status, created_at")
        .order("created_at", { ascending: false }),
      supabase.from("orders").select("id, business_id, total, status, created_at"),
      supabase.from("discounts").select("*").order("created_at", { ascending: false }),
    ]);

    if (shopRes.error) setError(shopRes.error.message);
    setShops(shopRes.data || []);
    setOrders(orderRes.data || []);
    setDiscounts(discountRes.data || []);
  }

  const stats = useMemo(() => {
    const gmv = orders
      .filter((order) => order.status !== "cancelled")
      .reduce((sum, order) => sum + Number(order.total || 0), 0);
    const pending = shops.filter((shop) => shop.listing_status !== "approved").length;
    const pro = shops.filter((shop) => shop.plan === "pro").length;
    return { gmv, orders: orders.length, shops: shops.length, pending, pro };
  }, [orders, shops]);

  const ordersByShop = useMemo(() => {
    const map = new Map();
    for (const order of orders) {
      const entry = map.get(order.business_id) || { count: 0, gmv: 0 };
      entry.count += 1;
      if (order.status !== "cancelled") entry.gmv += Number(order.total || 0);
      map.set(order.business_id, entry);
    }
    return map;
  }, [orders]);

  async function patchShop(shop, patch) {
    setBusyId(shop.id);
    setError("");
    const { error: updateError } = await supabase
      .from("businesses")
      .update(patch)
      .eq("id", shop.id);
    if (updateError) setError(updateError.message);
    else setShops((prev) => prev.map((row) => (row.id === shop.id ? { ...row, ...patch } : row)));
    setBusyId(null);
  }

  async function createDiscount(event) {
    event.preventDefault();
    setError("");
    if (!form.business_id || !form.code.trim()) {
      setError("Dukaan aur code dono chahiye.");
      return;
    }
    const { data, error: insertError } = await supabase
      .from("discounts")
      .insert({
        business_id: form.business_id,
        code: form.code.trim().toUpperCase(),
        percent: Number(form.percent) || 0,
      })
      .select()
      .single();
    if (insertError) {
      setError(insertError.message);
      return;
    }
    setDiscounts((prev) => [data, ...prev]);
    setForm((prev) => ({ ...prev, code: "" }));
  }

  async function removeDiscount(discount) {
    const { error: deleteError } = await supabase.from("discounts").delete().eq("id", discount.id);
    if (deleteError) setError(deleteError.message);
    else setDiscounts((prev) => prev.filter((row) => row.id !== discount.id));
  }

  if (state === "checking") {
    return (
      <div className="mobile-shell">
        <div className="page" style={{ display: "grid", placeItems: "center", minHeight: "60vh" }}>
          <Loader2 className="spin" size={26} />
        </div>
      </div>
    );
  }

  if (state === "denied") {
    return (
      <div className="mobile-shell">
        <div className="page">
          <h1>Admin access nahi hai</h1>
          <p className="muted" style={{ marginTop: "0.5rem" }}>
            {email || "Is account"} admin list mein nahi hai. Add karne ke liye Vercel env var
            <code> NEXT_PUBLIC_ADMIN_EMAILS </code> mein email daalein.
          </p>
          <Link href="/" className="primary-cta" style={{ marginTop: "1rem" }}>
            Wapas home
          </Link>
        </div>
      </div>
    );
  }

  return (
    <div className="mobile-shell">
      <div className="landing-topbar">
        <div className="brand-mark">
          Admin<span className="accent">Panel</span>
        </div>
        <Link href="/dashboard" className="dir-filter">
          Dashboard
        </Link>
      </div>

      <div className="page admin-page">
        <div className="admin-stats">
          <div className="admin-stat">
            <Users size={16} />
            <p>{stats.shops}</p>
            <span>Dukanein</span>
          </div>
          <div className="admin-stat">
            <ShoppingBag size={16} />
            <p>{stats.orders}</p>
            <span>Orders</span>
          </div>
          <div className="admin-stat">
            <IndianRupee size={16} />
            <p>{money(stats.gmv)}</p>
            <span>GMV</span>
          </div>
          <div className="admin-stat">
            <BadgeCheck size={16} />
            <p>{stats.pro}</p>
            <span>Pro sellers</span>
          </div>
        </div>

        {error ? <p className="admin-error">{error}</p> : null}

        <h2 className="admin-h2">Dukanein</h2>
        <div className="admin-list">
          {shops.map((shop) => {
            const shopOrders = ordersByShop.get(shop.id) || { count: 0, gmv: 0 };
            const pending = shop.listing_status !== "approved";
            return (
              <div key={shop.id} className="admin-card">
                <div className="admin-card-head">
                  <div>
                    <p className="admin-shop-name">{shop.name}</p>
                    <p className="admin-shop-meta">
                      {shop.category || "—"} · {shop.city || "—"} · {shopOrders.count} orders ·{" "}
                      {money(shopOrders.gmv)}
                    </p>
                  </div>
                  <span className={`admin-pill ${pending ? "pending" : "ok"}`}>
                    {pending ? shop.listing_status || "pending" : shop.plan === "pro" ? "Pro" : "Free"}
                  </span>
                </div>

                <div className="admin-actions">
                  <button
                    type="button"
                    className="admin-btn"
                    disabled={busyId === shop.id}
                    onClick={() =>
                      patchShop(shop, {
                        listing_status: pending ? "approved" : "pending",
                      })
                    }
                  >
                    <BadgeCheck size={14} />
                    {pending ? "Approve" : "Un-list"}
                  </button>

                  <button
                    type="button"
                    className={`admin-btn ${shop.featured ? "on" : ""}`}
                    disabled={busyId === shop.id}
                    onClick={() => patchShop(shop, { featured: !shop.featured })}
                  >
                    <Star size={14} />
                    {shop.featured ? "Featured ✓" : "Feature"}
                  </button>

                  <button
                    type="button"
                    className={`admin-btn ${shop.plan === "pro" ? "on" : ""}`}
                    disabled={busyId === shop.id}
                    onClick={() =>
                      patchShop(shop, {
                        plan: shop.plan === "pro" ? "free" : "pro",
                        paid_until:
                          shop.plan === "pro"
                            ? null
                            : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                      })
                    }
                  >
                    <Power size={14} />
                    {shop.plan === "pro" ? "Pro ✓" : "Mark Pro"}
                  </button>

                  <Link href={`/shop/${shop.slug}`} className="admin-btn">
                    Shop kholo
                  </Link>
                </div>
              </div>
            );
          })}
          {shops.length === 0 ? <p className="dir-empty">Koi dukan nahi mili.</p> : null}
        </div>

        <h2 className="admin-h2">Discount codes</h2>
        <form className="admin-form" onSubmit={createDiscount}>
          <select
            value={form.business_id}
            onChange={(e) => setForm({ ...form, business_id: e.target.value })}
          >
            <option value="">Dukaan chunein…</option>
            {shops.map((shop) => (
              <option key={shop.id} value={shop.id}>
                {shop.name}
              </option>
            ))}
          </select>
          <input
            value={form.code}
            onChange={(e) => setForm({ ...form, code: e.target.value.toUpperCase() })}
            placeholder="CODE (e.g. DIWALI10)"
          />
          <input
            type="number"
            min="1"
            max="90"
            value={form.percent}
            onChange={(e) => setForm({ ...form, percent: e.target.value })}
            placeholder="%"
          />
          <button type="submit" className="primary-cta">
            <Tag size={15} /> Code banao
          </button>
        </form>

        <div className="admin-list">
          {discounts.map((discount) => {
            const shop = shops.find((row) => row.id === discount.business_id);
            return (
              <div key={discount.id} className="admin-card">
                <div className="admin-card-head">
                  <div>
                    <p className="admin-shop-name">
                      {discount.code} · {Number(discount.percent)}% off
                    </p>
                    <p className="admin-shop-meta">{shop?.name || "—"}</p>
                  </div>
                  <button
                    type="button"
                    className="admin-btn"
                    onClick={() => removeDiscount(discount)}
                  >
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            );
          })}
          {discounts.length === 0 ? (
            <p className="dir-empty">
              <XCircle size={16} /> Abhi koi discount code nahi hai.
            </p>
          ) : null}
        </div>
      </div>
    </div>
  );
}
