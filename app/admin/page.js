"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import {
  BadgeCheck,
  Check,
  IndianRupee,
  Loader2,
  LogOut,
  Pencil,
  Power,
  RefreshCw,
  Search,
  ShoppingBag,
  Star,
  Store,
  Tag,
  Trash2,
  Truck,
  Users,
  X,
} from "lucide-react";
import { supabase } from "../../lib/supabaseClient";

const ADMIN_EMAILS = (process.env.NEXT_PUBLIC_ADMIN_EMAILS || "")
  .split(",")
  .map((value) => value.trim().toLowerCase())
  .filter(Boolean);

const ORDER_STATUS = ["received", "preparing", "done", "cancelled"];
const TABS = [
  { id: "overview", label: "Overview" },
  { id: "shops", label: "Shops" },
  { id: "orders", label: "Orders" },
  { id: "coupons", label: "Coupons" },
];

function money(value) {
  return `₹${Number(value || 0).toLocaleString("en-IN")}`;
}

function shortDate(value) {
  if (!value) return "—";
  return new Date(value).toLocaleDateString("en-IN", { day: "2-digit", month: "short" });
}

export default function AdminPage() {
  const router = useRouter();
  const [state, setState] = useState("checking");
  const [email, setEmail] = useState("");
  const [tab, setTab] = useState("overview");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [shops, setShops] = useState([]);
  const [orders, setOrders] = useState([]);
  const [discounts, setDiscounts] = useState([]);
  const [busyId, setBusyId] = useState(null);
  const [shopQuery, setShopQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [editing, setEditing] = useState(null);
  const [couponForm, setCouponForm] = useState({ business_id: "", code: "", percent: "10" });

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      const user = data.session?.user;
      if (!user) {
        router.replace("/signin");
        return;
      }
      const addr = (user.email || "").toLowerCase();
      setEmail(addr);
      setState(ADMIN_EMAILS.includes(addr) ? "ready" : "denied");
    });
  }, [router]);

  useEffect(() => {
    if (state === "ready") loadAll();
  }, [state]);

  async function loadAll() {
    setLoading(true);
    setError("");
    const [shopRes, orderRes, discountRes] = await Promise.all([
      supabase
        .from("businesses")
        .select(
          "id, name, slug, category, city, whatsapp_number, plan, paid_until, featured, listing_status, created_at"
        )
        .order("created_at", { ascending: false }),
      supabase
        .from("shop_orders")
        .select(
          "id, business_id, customer_name, customer_whatsapp, total, status, created_at, tracking_number, courier_name, items, order_number, payment_status, payment_ref"
        )
        .order("created_at", { ascending: false })
        .limit(200),
      supabase.from("discounts").select("*").order("created_at", { ascending: false }),
    ]);
    if (shopRes.error) setError(shopRes.error.message);
    if (orderRes.error) setError(orderRes.error.message);
    setShops(shopRes.data || []);
    setOrders(orderRes.data || []);
    setDiscounts(discountRes.data || []);
    setLoading(false);
  }

  const shopById = useMemo(() => {
    const map = new Map();
    for (const shop of shops) map.set(shop.id, shop);
    return map;
  }, [shops]);

  const stats = useMemo(() => {
    const valid = orders.filter((order) => order.status !== "cancelled");
    const gmv = valid.reduce((sum, order) => sum + Number(order.total || 0), 0);
    const pending = shops.filter((shop) => shop.listing_status !== "approved").length;
    const pro = shops.filter((shop) => shop.plan === "pro").length;
    const activeOrders = orders.filter((order) =>
      ["received", "preparing"].includes(order.status)
    ).length;
    const renewals = shops.filter((shop) => {
      if (!shop.paid_until) return false;
      const days = (new Date(shop.paid_until) - Date.now()) / 86400000;
      return days <= 10;
    }).length;
    return { gmv, totalOrders: orders.length, shops: shops.length, pending, pro, activeOrders, renewals };
  }, [orders, shops]);

  const shopStats = useMemo(() => {
    const map = new Map();
    for (const order of orders) {
      const entry = map.get(order.business_id) || { count: 0, gmv: 0, last: null };
      entry.count += 1;
      if (order.status !== "cancelled") entry.gmv += Number(order.total || 0);
      if (!entry.last || new Date(order.created_at) > new Date(entry.last)) entry.last = order.created_at;
      map.set(order.business_id, entry);
    }
    return map;
  }, [orders]);

  const filteredShops = useMemo(() => {
    const query = shopQuery.trim().toLowerCase();
    if (!query) return shops;
    return shops.filter((shop) =>
      [shop.name, shop.slug, shop.category, shop.city, shop.whatsapp_number]
        .filter(Boolean)
        .join(" ")
        .toLowerCase()
        .includes(query)
    );
  }, [shops, shopQuery]);

  const filteredOrders = useMemo(
    () => (statusFilter === "all" ? orders : orders.filter((order) => order.status === statusFilter)),
    [orders, statusFilter]
  );

  function flash(message) {
    setNotice(message);
    setTimeout(() => setNotice(""), 2600);
  }

  async function patchShop(shop, patch, message) {
    setBusyId(shop.id);
    setError("");
    const { error: updateError } = await supabase.from("businesses").update(patch).eq("id", shop.id);
    if (updateError) setError(updateError.message);
    else {
      setShops((prev) => prev.map((row) => (row.id === shop.id ? { ...row, ...patch } : row)));
      if (message) flash(message);
    }
    setBusyId(null);
  }

  async function saveShop(event) {
    event.preventDefault();
    if (!editing) return;
    const payload = {
      name: editing.name,
      category: editing.category || null,
      city: editing.city || null,
      whatsapp_number: editing.whatsapp_number,
    };
    setBusyId(editing.id);
    const { error: updateError } = await supabase
      .from("businesses")
      .update(payload)
      .eq("id", editing.id);
    if (updateError) setError(updateError.message);
    else {
      setShops((prev) => prev.map((row) => (row.id === editing.id ? { ...row, ...payload } : row)));
      flash("Shop update ho gaya");
      setEditing(null);
    }
    setBusyId(null);
  }

  async function deleteShop(shop) {
    if (!window.confirm(`"${shop.name}" ko delete karna hai? Uske products aur orders bhi delete ho jayenge.`)) {
      return;
    }
    setBusyId(shop.id);
    const { error: deleteError } = await supabase.from("businesses").delete().eq("id", shop.id);
    if (deleteError) setError(deleteError.message);
    else {
      setShops((prev) => prev.filter((row) => row.id !== shop.id));
      flash("Shop delete ho gayi");
    }
    setBusyId(null);
  }

  async function setOrderStatus(order, status) {
    setBusyId(order.id);
    const { error: updateError } = await supabase
      .from("shop_orders")
      .update({ status })
      .eq("id", order.id);
    if (updateError) setError(updateError.message);
    else {
      setOrders((prev) => prev.map((row) => (row.id === order.id ? { ...row, status } : row)));
      flash(`Order → ${status}`);
    }
    setBusyId(null);
  }

  async function saveTracking(order, courier, tracking) {
    setBusyId(order.id);
    const { error: updateError } = await supabase
      .from("shop_orders")
      .update({ courier_name: courier || null, tracking_number: tracking || null })
      .eq("id", order.id);
    if (updateError) setError(updateError.message);
    else {
      setOrders((prev) =>
        prev.map((row) =>
          row.id === order.id ? { ...row, courier_name: courier, tracking_number: tracking } : row
        )
      );
      flash("Tracking save ho gaya");
    }
    setBusyId(null);
  }

  async function createDiscount(event) {
    event.preventDefault();
    if (!couponForm.business_id || !couponForm.code.trim()) {
      setError("Dukaan aur code dono chahiye.");
      return;
    }
    const { data, error: insertError } = await supabase
      .from("discounts")
      .insert({
        business_id: couponForm.business_id,
        code: couponForm.code.trim().toUpperCase(),
        percent: Number(couponForm.percent) || 0,
      })
      .select()
      .single();
    if (insertError) setError(insertError.message);
    else {
      setDiscounts((prev) => [data, ...prev]);
      setCouponForm((prev) => ({ ...prev, code: "" }));
      flash("Coupon ban gaya");
    }
  }

  async function removeDiscount(discount) {
    const { error: deleteError } = await supabase.from("discounts").delete().eq("id", discount.id);
    if (deleteError) setError(deleteError.message);
    else setDiscounts((prev) => prev.filter((row) => row.id !== discount.id));
  }

  async function signOut() {
    await supabase.auth.signOut();
    router.replace("/");
  }

  if (state === "checking") {
    return (
      <div className="admin-center">
        <Loader2 className="spin" size={26} />
      </div>
    );
  }

  if (state === "denied") {
    return (
      <div className="admin-center">
        <h1>Admin access nahi hai</h1>
        <p className="admin-muted">
          {email} admin list mein nahi hai. Vercel env var <code>NEXT_PUBLIC_ADMIN_EMAILS</code> mein
          email add karein.
        </p>
        <Link href="/" className="admin-btn">
          Wapas home
        </Link>
      </div>
    );
  }

  return (
    <>
      <header className="admin-topbar">
        <div className="admin-brand">
          <Store size={18} strokeWidth={2.3} />
          <span>
            Pitho<span className="accent">Bazaar</span> Admin
          </span>
        </div>
        <div className="admin-topbar-actions">
          <span className="admin-email">{email}</span>
          <button type="button" className="admin-btn" onClick={loadAll} disabled={loading}>
            <RefreshCw size={14} className={loading ? "spin" : ""} /> Refresh
          </button>
          <button type="button" className="admin-btn" onClick={signOut}>
            <LogOut size={14} /> Logout
          </button>
        </div>
      </header>

      <nav className="admin-tabs">
        {TABS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={`admin-tab ${tab === item.id ? "active" : ""}`}
            onClick={() => setTab(item.id)}
          >
            {item.label}
            {item.id === "shops" && stats.pending > 0 ? (
              <span className="admin-badge">{stats.pending}</span>
            ) : null}
          </button>
        ))}
      </nav>

      {error ? (
        <p className="admin-error">
          {error} <button type="button" onClick={() => setError("")}><X size={12} /></button>
        </p>
      ) : null}
      {notice ? <p className="admin-notice">{notice}</p> : null}

      {tab === "overview" ? (
        <section className="admin-grid-stats">
          <div className="admin-stat">
            <Users size={16} />
            <p>{stats.shops}</p>
            <span>Total dukanein</span>
          </div>
          <div className="admin-stat">
            <BadgeCheck size={16} />
            <p>{stats.pending}</p>
            <span>Approval pending</span>
          </div>
          <div className="admin-stat">
            <ShoppingBag size={16} />
            <p>{stats.totalOrders}</p>
            <span>Total orders</span>
          </div>
          <div className="admin-stat">
            <IndianRupee size={16} />
            <p>{money(stats.gmv)}</p>
            <span>GMV (cancelled chhod ke)</span>
          </div>
          <div className="admin-stat">
            <Power size={16} />
            <p>{stats.pro}</p>
            <span>Pro sellers</span>
          </div>
          <div className="admin-stat">
            <Truck size={16} />
            <p>{stats.activeOrders}</p>
            <span>Active orders</span>
          </div>
        </section>
      ) : null}

      {tab === "overview" ? (
        <section className="admin-card">
          <h2 className="admin-h2">Recent orders</h2>
          {orders.slice(0, 6).map((order) => (
            <div key={order.id} className="admin-row">
              <div>
                <p className="admin-row-title">
                  {shopById.get(order.business_id)?.name || "—"} · {money(order.total)}
                </p>
                <p className="admin-muted">
                  {order.customer_name || "Customer"} · {shortDate(order.created_at)}
                </p>
              </div>
              <div className="admin-pills">
                <span className={`admin-pill ${order.status === "cancelled" ? "pending" : "ok"}`}>
                  {order.status}
                </span>
                {order.payment_status === "paid" ? (
                  <span className="admin-pill ok">paid</span>
                ) : order.payment_status === "claimed" ? (
                  <span className="admin-pill star">claimed</span>
                ) : null}
              </div>
            </div>
          ))}
          {orders.length === 0 ? <p className="admin-muted">Abhi koi order nahi.</p> : null}
        </section>
      ) : null}

      {tab === "shops" ? (
        <>
          <div className="admin-search">
            <Search size={15} />
            <input
              value={shopQuery}
              onChange={(event) => setShopQuery(event.target.value)}
              placeholder="Dukaan, category, phone se search…"
            />
          </div>

          {editing ? (
            <form className="admin-card" onSubmit={saveShop}>
              <h2 className="admin-h2">Shop edit — {editing.name}</h2>
              <div className="admin-form-grid">
                <label>
                  Naam
                  <input
                    value={editing.name}
                    onChange={(event) => setEditing({ ...editing, name: event.target.value })}
                    required
                  />
                </label>
                <label>
                  Category
                  <input
                    value={editing.category || ""}
                    onChange={(event) => setEditing({ ...editing, category: event.target.value })}
                  />
                </label>
                <label>
                  City
                  <input
                    value={editing.city || ""}
                    onChange={(event) => setEditing({ ...editing, city: event.target.value })}
                  />
                </label>
                <label>
                  WhatsApp number
                  <input
                    value={editing.whatsapp_number || ""}
                    onChange={(event) => setEditing({ ...editing, whatsapp_number: event.target.value })}
                    required
                  />
                </label>
              </div>
              <div className="admin-actions">
                <button type="submit" className="admin-btn primary" disabled={busyId === editing.id}>
                  <Check size={14} /> Save
                </button>
                <button type="button" className="admin-btn" onClick={() => setEditing(null)}>
                  <X size={14} /> Cancel
                </button>
              </div>
            </form>
          ) : null}

          <div className="admin-list">
            {filteredShops.map((shop) => {
              const stats_ = shopStats.get(shop.id) || { count: 0, gmv: 0, last: null };
              const pending = shop.listing_status !== "approved";
              return (
                <div key={shop.id} className="admin-card">
                  <div className="admin-row">
                    <div>
                      <p className="admin-row-title">{shop.name}</p>
                      <p className="admin-muted">
                        {shop.category || "—"} · {shop.city || "—"} · {shop.whatsapp_number}
                      </p>
                      <p className="admin-muted">
                        {stats_.count} orders · {money(stats_.gmv)} · last {shortDate(stats_.last)}
                      </p>
                    </div>
                    <div className="admin-pills">
                      <span className={`admin-pill ${pending ? "pending" : "ok"}`}>
                        {pending ? shop.listing_status || "pending" : "listed"}
                      </span>
                      <span className={`admin-pill ${shop.plan === "pro" ? "ok" : ""}`}>
                        {shop.plan === "pro" ? `pro · ${shortDate(shop.paid_until)}` : "free"}
                      </span>
                      {shop.featured ? <span className="admin-pill star">featured</span> : null}
                    </div>
                  </div>

                  <div className="admin-actions">
                    <button
                      type="button"
                      className="admin-btn"
                      disabled={busyId === shop.id}
                      onClick={() =>
                        patchShop(
                          shop,
                          { listing_status: pending ? "approved" : "pending" },
                          pending ? "Shop approve ho gayi" : "Shop un-list ho gayi"
                        )
                      }
                    >
                      <BadgeCheck size={14} /> {pending ? "Approve" : "Un-list"}
                    </button>
                    <button
                      type="button"
                      className={`admin-btn ${shop.featured ? "on" : ""}`}
                      disabled={busyId === shop.id}
                      onClick={() => patchShop(shop, { featured: !shop.featured })}
                    >
                      <Star size={14} /> {shop.featured ? "Featured" : "Feature"}
                    </button>
                    <button
                      type="button"
                      className={`admin-btn ${shop.plan === "pro" ? "on" : ""}`}
                      disabled={busyId === shop.id}
                      onClick={() =>
                        patchShop(
                          shop,
                          {
                            plan: shop.plan === "pro" ? "free" : "pro",
                            paid_until:
                              shop.plan === "pro"
                                ? null
                                : new Date(Date.now() + 30 * 86400000).toISOString().slice(0, 10),
                          },
                          shop.plan === "pro" ? "Free plan" : "Pro plan (30 din)"
                        )
                      }
                    >
                      <Power size={14} /> {shop.plan === "pro" ? "Pro" : "Mark Pro"}
                    </button>
                    <button type="button" className="admin-btn" onClick={() => setEditing(shop)}>
                      <Pencil size={14} /> Edit
                    </button>
                    <Link href={`/shop/${shop.slug}`} className="admin-btn">
                      Shop kholo
                    </Link>
                    <button
                      type="button"
                      className="admin-btn danger"
                      disabled={busyId === shop.id}
                      onClick={() => deleteShop(shop)}
                    >
                      <Trash2 size={14} /> Delete
                    </button>
                  </div>
                </div>
              );
            })}
            {filteredShops.length === 0 ? <p className="admin-muted">Koi dukaan nahi mili.</p> : null}
          </div>
        </>
      ) : null}

      {tab === "orders" ? (
        <>
          <div className="admin-chips">
            <button
              type="button"
              className={`admin-chip ${statusFilter === "all" ? "active" : ""}`}
              onClick={() => setStatusFilter("all")}
            >
              All · {orders.length}
            </button>
            {ORDER_STATUS.map((status) => (
              <button
                key={status}
                type="button"
                className={`admin-chip ${statusFilter === status ? "active" : ""}`}
                onClick={() => setStatusFilter(status)}
              >
                {status} · {orders.filter((order) => order.status === status).length}
              </button>
            ))}
          </div>

          <div className="admin-list">
            {filteredOrders.slice(0, 60).map((order) => {
              const items = Array.isArray(order.items) ? order.items : [];
              return (
                <div key={order.id} className="admin-card">
                  <div className="admin-row">
                    <div>
                      <p className="admin-row-title">
                        {shopById.get(order.business_id)?.name || "—"} · {money(order.total)}
                      </p>
                      <p className="admin-muted">
                        {order.customer_name || "Customer"} · {order.customer_whatsapp || "—"} ·{" "}
                        {shortDate(order.created_at)}
                      </p>
                      <p className="admin-muted">
                        {items
                          .slice(0, 4)
                          .map((item) => `${item.name} ×${item.qty}`)
                          .join(", ")}
                        {items.length > 4 ? ` +${items.length - 4} more` : ""}
                      </p>
                    </div>
                    <span className={`admin-pill ${order.status === "cancelled" ? "pending" : "ok"}`}>
                      {order.status}
                    </span>
                  </div>

                  <div className="admin-actions">
                    {["received", "preparing", "done", "cancelled"].map((status) => (
                      <button
                        key={status}
                        type="button"
                        className={`admin-btn ${order.status === status ? "on" : ""}`}
                        disabled={busyId === order.id}
                        onClick={() => setOrderStatus(order, status)}
                      >
                        {status}
                      </button>
                    ))}
                  </div>

                  <div className="admin-track">
                    <input
                      placeholder="Courier (India Post / Shiprocket)"
                      defaultValue={order.courier_name || ""}
                      onBlur={(event) =>
                        saveTracking(order, event.target.value, order.tracking_number || "")
                      }
                    />
                    <input
                      placeholder="Tracking number"
                      defaultValue={order.tracking_number || ""}
                      onBlur={(event) =>
                        saveTracking(order, order.courier_name || "", event.target.value)
                      }
                    />
                  </div>
                </div>
              );
            })}
            {filteredOrders.length === 0 ? <p className="admin-muted">Is status mein koi order nahi.</p> : null}
          </div>
        </>
      ) : null}

      {tab === "coupons" ? (
        <>
          <form className="admin-card admin-coupon-form" onSubmit={createDiscount}>
            <h2 className="admin-h2">Naya coupon</h2>
            <div className="admin-form-grid">
              <label>
                Dukaan
                <select
                  value={couponForm.business_id}
                  onChange={(event) => setCouponForm({ ...couponForm, business_id: event.target.value })}
                  required
                >
                  <option value="">Chunein…</option>
                  {shops.map((shop) => (
                    <option key={shop.id} value={shop.id}>
                      {shop.name}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                Code
                <input
                  value={couponForm.code}
                  onChange={(event) =>
                    setCouponForm({ ...couponForm, code: event.target.value.toUpperCase() })
                  }
                  placeholder="DIWALI10"
                  required
                />
              </label>
              <label>
                % off
                <input
                  type="number"
                  min="1"
                  max="90"
                  value={couponForm.percent}
                  onChange={(event) => setCouponForm({ ...couponForm, percent: event.target.value })}
                />
              </label>
            </div>
            <div className="admin-actions">
              <button type="submit" className="admin-btn primary">
                <Tag size={14} /> Code banao
              </button>
            </div>
          </form>

          <div className="admin-list">
            {discounts.map((discount) => (
              <div key={discount.id} className="admin-card">
                <div className="admin-row">
                  <div>
                    <p className="admin-row-title">
                      {discount.code} · {Number(discount.percent)}% off
                    </p>
                    <p className="admin-muted">{shopById.get(discount.business_id)?.name || "—"}</p>
                  </div>
                  <button type="button" className="admin-btn danger" onClick={() => removeDiscount(discount)}>
                    <Trash2 size={14} />
                  </button>
                </div>
              </div>
            ))}
            {discounts.length === 0 ? <p className="admin-muted">Abhi koi coupon nahi.</p> : null}
          </div>
        </>
      ) : null}
    </>
  );
}
