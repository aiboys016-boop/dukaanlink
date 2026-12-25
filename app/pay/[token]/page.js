import { cache } from "react";
import { createPublicClient } from "../../../lib/supabaseClient";
import { qrSvgPath } from "../../../lib/qr";
import PayClient from "./pay-client";
import "./pay.css";

export const dynamic = "force-dynamic";

const loadOrder = cache(async (token) => {
  const supabase = createPublicClient();
  const { data } = await supabase.rpc("order_pay_info", { p_token: token });
  return data || null;
});

export async function generateMetadata({ params }) {
  const { token } = await params;
  const info = token ? await loadOrder(token) : null;
  if (!info) return { title: "Payment link — Pitho Bazaar", robots: { index: false, follow: false } };
  return {
    title: `Pay ₹${Number(info.total || 0)} — ${info.business_name}`,
    robots: { index: false, follow: false },
  };
}

function buildUpiUri({ upiId, name, amount, note }) {
  const params = new URLSearchParams();
  params.set("pa", upiId);
  if (name) params.set("pn", name);
  if (amount) params.set("am", amount);
  params.set("cu", "INR");
  if (note) params.set("tn", note);
  return `upi://pay?${params.toString().replace(/\+/g, "%20")}`;
}

export default async function PayPage({ params }) {
  const { token } = await params;
  if (!token) notFound();

  const data = await loadOrder(token);
  if (!data) {
    return (
      <div className="pay-shell">
        <main className="pay-card pay-invalid">
          <h1>Ye payment link kaam nahi kar raha</h1>
          <p>
            Link purana ya galat ho sakta hai. Dukaan se naya link maangein, ya seedha WhatsApp
            par order karein.
          </p>
          <a href="/" className="pay-app-btn">Pitho Bazaar kholo</a>
        </main>
      </div>
    );
  }

  const amount = Number(data.total || 0).toFixed(2);
  const orderLabel = `#${data.order_number ?? "—"}`;
  const upiUri = buildUpiUri({
    upiId: data.upi_id,
    name: data.business_name,
    amount,
    note: `Order ${orderLabel}`,
  });
  const qr = qrSvgPath(upiUri);

  return (
    <PayClient
      token={token}
      info={{ ...data, total: Number(data.total || 0) }}
      upiUri={upiUri}
      qr={{ size: qr.size, d: qr.d }}
      orderLabel={orderLabel}
      amountLabel={amount}
    />
  );
}
