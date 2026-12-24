"use client";

import { useEffect, useState } from "react";
import { supabase } from "../../../lib/supabaseClient";
import ShopClient from "./ShopClient";

function Shell({ children }) {
  return (
    <div className="mobile-shell">
      <div className="page" style={{ paddingTop: "4rem" }}>
        {children}
      </div>
    </div>
  );
}

/**
 * Demo-mode shop page: fetches business + items from the in-browser demo
 * store (localStorage) so seller edits show up without a real Supabase.
 * `initial` carries the server seed snapshot for instant first paint.
 */
export default function DemoShopLoader({ slug, initial }) {
  const [state, setState] = useState(
    initial?.business
      ? { loading: false, business: initial.business, items: initial.items || [] }
      : { loading: true }
  );

  useEffect(() => {
    let alive = true;

    (async () => {
      try {
        const { data: business } = await supabase
          .from("businesses")
          .select("*")
          .eq("slug", slug)
          .maybeSingle();

        if (!alive) return;
        if (!business) {
          setState({ loading: false, notFound: true });
          return;
        }

        let { data: items, error } = await supabase
          .from("menu_items")
          .select("*, item_variants(*)")
          .eq("business_id", business.id)
          .order("category", { ascending: true });

        if (error) {
          const retry = await supabase
            .from("menu_items")
            .select("*")
            .eq("business_id", business.id);
          items = retry.data;
        }

        if (!alive) return;
        setState({ loading: false, business, items: items || [] });
      } catch (err) {
        if (alive) setState({ loading: false, error: err?.message || "Failed to load shop" });
      }
    })();

    return () => {
      alive = false;
    };
  }, [slug]);

  if (state.loading) {
    return (
      <Shell>
        <p className="muted">Loading shop…</p>
      </Shell>
    );
  }

  if (state.notFound || state.error) {
    return (
      <Shell>
        <h1>Page not found</h1>
        <p className="muted">
          {state.error || "This link does not match any business page. Check the URL."}
        </p>
      </Shell>
    );
  }

  return <ShopClient business={state.business} items={state.items} />;
}
