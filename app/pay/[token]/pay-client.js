"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import {
  ArrowUpRight,
  BadgeCheck,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  IndianRupee,
  ShieldCheck,
  Store,
} from "lucide-react";
import { supabase } from "../../../lib/supabaseClient";
import { useI18n } from "../../../components/i18n-provider";

export default function PayClient({ token, info, upiUri, qr, orderLabel, amountLabel }) {
  const { t, locale } = useI18n();
  const [status, setStatus] = useState(info.payment_status || "unpaid");
  const [ref, setRef] = useState("");
  const [copied, setCopied] = useState("");
  const [claiming, setClaiming] = useState(false);
  const [error, setError] = useState("");

  const items = useMemo(() => (Array.isArray(info.items) ? info.items : []), [info.items]);

  async function copy(value, key) {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(key);
      setTimeout(() => setCopied(""), 1800);
    } catch {
      setError(t("pay.copyFailed"));
    }
  }

  async function claim() {
    if (claiming) return;
    setClaiming(true);
    setError("");
    const { data, error: claimError } = await supabase.rpc("claim_payment", {
      p_token: token,
      p_ref: ref.trim() || null,
    });
    if (claimError) setError(claimError.message);
    else if (data?.ok) setStatus("claimed");
    else setStatus((prev) => (prev === "unpaid" ? "claimed" : prev));
    setClaiming(false);
  }

  const paid = status === "paid";
  const claimed = status === "claimed";

  return (
    <div className="pay-shell">
      <header className="pay-top">
        <div className="pay-brand">
          <Store size={17} strokeWidth={2.3} />
          <span>
            Pitho<span className="accent">Bazaar</span>
          </span>
        </div>
        <Link href={info.slug ? `/shop/${info.slug}` : "/"} className="pay-back">
          {t("pay.backToShop")}
        </Link>
      </header>

      <main className="pay-card">
        <div className="pay-head">
          <p className="pay-shop">{info.business_name}</p>
          <h1 className="pay-amount">
            <IndianRupee size={26} strokeWidth={2.4} />
            {amountLabel}
          </h1>
          <p className="pay-order">
            {t("pay.orderNo")} <strong>{orderLabel}</strong>
            {info.city ? <span> · {info.city}</span> : null}
          </p>
        </div>

        {paid ? (
          <div className="pay-state paid">
            <CheckCircle2 size={22} strokeWidth={2.2} />
            <div>
              <strong>{t("pay.paidTitle")}</strong>
              <span>{t("pay.paidBody")}</span>
            </div>
          </div>
        ) : claimed ? (
          <div className="pay-state claimed">
            <Clock size={22} strokeWidth={2.2} />
            <div>
              <strong>{t("pay.claimedTitle")}</strong>
              <span>{t("pay.claimedBody")}</span>
            </div>
          </div>
        ) : null}

        {!paid ? (
          <>
            <div className="pay-qr-wrap">
              <div className="pay-qr">
                <svg
                  viewBox={`-2 -2 ${qr.size + 4} ${qr.size + 4}`}
                  width="100%"
                  role="img"
                  aria-label={t("pay.qrAlt")}
                  shapeRendering="crispEdges"
                >
                  <rect x={-2} y={-2} width={qr.size + 4} height={qr.size + 4} fill="#ffffff" />
                  <path d={qr.d} fill="#14231D" />
                </svg>
              </div>
              <p className="pay-scan">{t("pay.scanHint")}</p>
            </div>

            <div className="pay-upi">
              <div>
                <span className="pay-label">{t("pay.upiId")}</span>
                <strong>{info.upi_id}</strong>
              </div>
              <button type="button" onClick={() => copy(info.upi_id, "upi")} className="pay-copy">
                {copied === "upi" ? <Check size={14} /> : <Copy size={14} />}
                {copied === "upi" ? t("pay.copied") : t("pay.copy")}
              </button>
            </div>

            <a className="pay-app-btn" href={upiUri}>
              <ArrowUpRight size={17} strokeWidth={2.4} />
              {t("pay.openApp")}
            </a>

            {items.length ? (
              <div className="pay-items">
                {items.slice(0, 6).map((item, index) => (
                  <div className="pay-item" key={`${item.name}-${index}`}>
                    <span>
                      {item.name}
                      {item.qty > 1 ? ` ×${item.qty}` : ""}
                    </span>
                    <span>₹{Number(item.price || 0) * Number(item.qty || 1)}</span>
                  </div>
                ))}
                <div className="pay-item total">
                  <span>{t("pay.total")}</span>
                  <span>₹{amountLabel}</span>
                </div>
              </div>
            ) : null}

            {!claimed ? (
              <div className="pay-claim">
                <label htmlFor="pay-ref">{t("pay.refLabel")}</label>
                <input
                  id="pay-ref"
                  value={ref}
                  onChange={(event) => setRef(event.target.value)}
                  placeholder={t("pay.refPlaceholder")}
                  inputMode="numeric"
                />
                <button type="button" className="pay-claim-btn" onClick={claim} disabled={claiming}>
                  <BadgeCheck size={16} strokeWidth={2.4} />
                  {claiming ? t("pay.claiming") : t("pay.claim")}
                </button>
                <p className="pay-note">
                  <ShieldCheck size={13} strokeWidth={2.2} />
                  {t("pay.claimNote")}
                </p>
              </div>
            ) : null}

            <button type="button" onClick={() => copy(upiUri, "link")} className="pay-link-copy">
              {copied === "link" ? <Check size={13} /> : <Copy size={13} />}
              {copied === "link" ? t("pay.copied") : t("pay.copyLink")}
            </button>
          </>
        ) : null}

        {error ? <p className="pay-error">{error}</p> : null}

        {info.whatsapp_number ? (
          <a
            className="pay-wa"
            href={`https://wa.me/${String(info.whatsapp_number).replace(/\D/g, "")}?text=${encodeURIComponent(
              locale === "hi"
                ? `नमस्ते ${info.business_name}, मेरा ऑर्डर ${orderLabel} — ₹${amountLabel} का भुगतान कर दिया है।`
                : `Hi ${info.business_name}, order ${orderLabel} — I have paid ₹${amountLabel}.`
            )}`}
            target="_blank"
            rel="noopener noreferrer"
          >
            {t("pay.tellShop")}
          </a>
        ) : null}
      </main>

      <p className="pay-foot">{t("pay.footer")}</p>
    </div>
  );
}
