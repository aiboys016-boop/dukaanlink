"use client";

import { ChevronRight, Minus, Plus, Search, ShoppingBag, SlidersHorizontal, X } from "lucide-react";
import { useMemo, useState } from "react";
import { formatItemQuantity } from "../../lib/quantity-units";
import {
  VARIANT_TYPES,
  cartLineKey,
  defaultInStockVariant,
  groupVariantsByType,
  itemHasVariants,
  sortVariants,
} from "../../lib/item-variants";
import { normalizeGst } from "../../lib/gst";
import { isStockTracking } from "../../lib/stock-alerts";
import { useVisibleWindow } from "../../lib/use-visible-window";
import { useI18n } from "../i18n-provider";
import LazyImage from "../lazy-image";
import "./shop-catalog.css";

function priceOf(item) {
  const variants = sortVariants(item.item_variants);
  const priced = variants.filter((row) => Number(row.price) > 0);
  if (priced.length) return Math.min(...priced.map((row) => Number(row.price)));
  return Number(item.price || 0);
}

function discountPercent(item, price) {
  const mrp = Number(item.mrp || 0);
  if (!mrp || !price || mrp <= price) return 0;
  return Math.round(((mrp - price) / mrp) * 100);
}

function ShopPrice({ item, price, soldOut = false, packLabel = "" }) {
  const { t } = useI18n();
  const gst = normalizeGst(item);
  const mrp = Number(item.mrp || 0);
  const off = discountPercent(item, price);
  return (
    <div className="shop-item-price">
      <div className="shop-price-row">
        <strong className={soldOut ? "struck" : ""}>₹{price}</strong>
        {mrp > price ? <span className="shop-mrp">₹{mrp}</span> : null}
        {off > 0 ? <span className="shop-off">{off}% off</span> : null}
      </div>
      {packLabel ? (
        <span className="shop-price-pack">{t("shop.priceForPack").replace("{pack}", packLabel)}</span>
      ) : null}
      {gst.gst_mode === "excluded" && gst.gst_rate != null ? (
        <span className="shop-gst-extra">{t("shop.gstExclNote").replace("{rate}", String(gst.gst_rate))}</span>
      ) : null}
      {gst.gst_mode === "included" && gst.gst_rate != null ? (
        <span className="shop-gst-note">{t("shop.gstInclNote").replace("{rate}", String(gst.gst_rate))}</span>
      ) : null}
    </div>
  );
}

function ShopStock({ item, soldOut = false }) {
  const { t } = useI18n();
  if (!isStockTracking(item)) return null;
  const qty = formatItemQuantity(item);
  if (!qty) return null;
  return (
    <div className={`shop-stock-line ${soldOut ? "muted" : ""}`}>
      {t("shop.availableStock").replace("{qty}", qty)}
    </div>
  );
}

const TYPE_LABELS = {
  size: "menu.variantTypeSize",
  color: "menu.variantTypeColor",
  weight: "menu.variantTypeWeight",
  pack_size: "menu.variantTypePack",
  custom: "menu.variantTypeCustom",
};

function VariantPill({ variant, selected, onSelect, locked = false }) {
  const soldOut = locked || !variant.in_stock;
  const isOn = !locked && selected?.id === variant.id;
  return (
    <button
      type="button"
      className={`shop-variant-pill ${isOn ? "selected" : ""} ${soldOut ? "sold-out" : ""}`}
      disabled={soldOut}
      onClick={() => !soldOut && onSelect(variant)}
    >
      {variant.variant_type === "color" && variant.color_hex ? (
        <i className="shop-variant-swatch" style={{ background: variant.color_hex }} />
      ) : null}
      <span>{variant.label}</span>
      <em>₹{Number(variant.price)}</em>
    </button>
  );
}

function VariantGroups({ item, selected, onSelect, t, locked = false }) {
  const groups = groupVariantsByType(item.item_variants);
  const activeTypes = VARIANT_TYPES.filter((type) => groups[type].length > 0);

  return (
    <div className="shop-variant-groups">
      {activeTypes.map((type) => (
        <div className="shop-variant-row" key={type}>
          <span className="shop-variant-type">{t(TYPE_LABELS[type])}</span>
          <div className="shop-variant-pills">
            {groups[type].map((variant) => (
              <VariantPill
                key={variant.id}
                variant={variant}
                selected={selected}
                onSelect={onSelect}
                locked={locked}
              />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

function AddOrStepper({ item, variant, qty, setQty, t }) {
  if (qty === 0) {
    return (
      <button type="button" className="shop-add-btn" onClick={() => setQty(item, 1, variant)}>
        {t("shop.add")}
      </button>
    );
  }

  return (
    <div className="shop-stepper">
      <button
        type="button"
        onClick={() => setQty(item, qty - 1, variant)}
        aria-label="Decrease quantity"
      >
        <Minus size={15} strokeWidth={2.6} />
      </button>
      <span>{qty}</span>
      <button
        type="button"
        onClick={() => setQty(item, qty + 1, variant)}
        aria-label="Increase quantity"
      >
        <Plus size={15} strokeWidth={2.6} />
      </button>
    </div>
  );
}

function ShopItemCard({ item, businessCopy, cart, setQty, soldOut, onOpenOptions }) {
  const { t } = useI18n();
  const variants = useMemo(() => sortVariants(item.item_variants), [item.item_variants]);
  const hasVariants = itemHasVariants(item);
  const selected = defaultInStockVariant(variants);
  const qty = cart[cartLineKey(item.id, hasVariants ? selected?.id : null)] || 0;
  const price = hasVariants && selected ? Number(selected.price) : Number(item.price);
  const packLabel = hasVariants ? selected?.label || "" : "";
  const optionCount = variants.length;
  const off = discountPercent(item, price);

  return (
    <article className={`shop-item-card ${soldOut ? "sold-out" : ""} ${qty > 0 ? "in-cart" : ""}`}>
      <div className={`shop-item-thumb ${soldOut ? "gray" : ""}`}>
        {item.photo_url ? (
          <LazyImage src={item.photo_url} alt={item.name} />
        ) : (
          <div className="shop-item-placeholder">
            <ShoppingBag size={24} strokeWidth={1.8} />
          </div>
        )}
        {off > 0 && !soldOut ? <span className="shop-off-badge">{off}% OFF</span> : null}
        {soldOut ? (
          <>
            <div className="shop-item-dim" />
            <span className="shop-sold-overlay">{businessCopy.availabilityOff}</span>
          </>
        ) : null}
      </div>

      <div className="shop-item-copy">
        <h4>{item.name}</h4>
        {item.description ? <p className="shop-item-desc">{item.description}</p> : null}
        {hasVariants ? (
          soldOut ? (
            <p className="shop-variant-summary">
              {t("shop.optionCount").replace("{count}", String(optionCount))}
            </p>
          ) : (
            <button type="button" className="shop-option-link" onClick={() => onOpenOptions(item)}>
              <span>{selected?.label || t("shop.chooseOption")}</span>
              <ChevronRight size={13} strokeWidth={2.6} />
            </button>
          )
        ) : null}
        <ShopPrice item={item} price={price} soldOut={soldOut} packLabel={packLabel} />
      </div>

      <div className="shop-item-foot">
        <ShopStock item={item} soldOut={soldOut} />
        {soldOut ? null : hasVariants ? (
          <button type="button" className="shop-add-btn" onClick={() => onOpenOptions(item)}>
            {t("shop.add")}
          </button>
        ) : (
          <AddOrStepper item={item} variant={null} qty={qty} setQty={setQty} t={t} />
        )}
      </div>
    </article>
  );
}

function VariantSheet({ item, cart, setQty, onClose }) {
  const { t } = useI18n();
  const variants = useMemo(() => sortVariants(item.item_variants), [item.item_variants]);
  const [selectedId, setSelectedId] = useState(() => defaultInStockVariant(variants)?.id || null);
  const selected = variants.find((row) => row.id === selectedId) || defaultInStockVariant(variants);
  const qty = cart[cartLineKey(item.id, selected?.id)] || 0;
  const price = selected ? Number(selected.price) : Number(item.price);
  const packLabel = selected?.label || "";

  return (
    <div className="sheet-backdrop shop-variant-backdrop" onClick={onClose} role="presentation">
      <div
        className="sheet shop-variant-sheet"
        role="dialog"
        aria-modal="true"
        aria-labelledby="shop-variant-title"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="sheet-handle" />
        <div className="shop-variant-sheet-head">
          <div className="shop-item-thumb">
            {item.photo_url ? (
              <LazyImage src={item.photo_url} eager />
            ) : (
              <div className="shop-item-placeholder">
                <ShoppingBag size={26} strokeWidth={2} />
              </div>
            )}
          </div>
          <div className="shop-item-copy">
            <h4 id="shop-variant-title">{item.name}</h4>
            {item.description ? <p>{item.description}</p> : null}
            <div className="shop-item-meta">
              <ShopPrice item={item} price={price} packLabel={packLabel} />
            </div>
            <ShopStock item={item} />
          </div>
          <button type="button" className="icon-button" onClick={onClose} aria-label={t("common.cancel")}>
            <X size={20} strokeWidth={2.2} />
          </button>
        </div>

        <VariantGroups
          item={item}
          selected={selected}
          onSelect={(variant) => setSelectedId(variant.id)}
          t={t}
        />

        <div className="shop-variant-sheet-foot">
          <div>
            <div className="eyebrow">{selected?.label || t("shop.chooseOption")}</div>
            <ShopPrice item={item} price={price} packLabel={packLabel} />
          </div>
          <AddOrStepper item={item} variant={selected} qty={qty} setQty={setQty} t={t} />
        </div>
      </div>
    </div>
  );
}

const SORTS = [
  { id: "default", labelKey: "shop.sortPopular" },
  { id: "price-asc", labelKey: "shop.sortPriceLow" },
  { id: "price-desc", labelKey: "shop.sortPriceHigh" },
  { id: "name", labelKey: "shop.sortName" },
];

export default function ShopCatalog({
  businessCopy,
  items,
  filteredItems,
  available,
  unavailable,
  search,
  setSearch,
  cart,
  setQty,
}) {
  const { t } = useI18n();
  const [optionsItem, setOptionsItem] = useState(null);
  const [sort, setSort] = useState("default");
  const [category, setCategory] = useState("");
  const [inStockOnly, setInStockOnly] = useState(false);

  const rows = useMemo(
    () => [
      ...available.map((item) => ({ item, soldOut: false })),
      ...unavailable.map((item) => ({ item, soldOut: true })),
    ],
    [available, unavailable]
  );

  const categories = useMemo(() => {
    const counts = new Map();
    for (const item of items) {
      const key = (item.category || "").trim();
      if (!key) continue;
      counts.set(key, (counts.get(key) || 0) + 1);
    }
    return [...counts.entries()].sort((a, b) => b[1] - a[1]).slice(0, 8);
  }, [items]);

  const processed = useMemo(() => {
    let list = rows;
    if (inStockOnly) list = list.filter((row) => !row.soldOut);
    if (category) list = list.filter((row) => (row.item.category || "").trim() === category);

    const comparator = {
      "price-asc": (a, b) => priceOf(a.item) - priceOf(b.item),
      "price-desc": (a, b) => priceOf(b.item) - priceOf(a.item),
      name: (a, b) => String(a.item.name || "").localeCompare(String(b.item.name || "")),
    }[sort];

    if (!comparator) {
      return [...list.filter((row) => !row.soldOut), ...list.filter((row) => row.soldOut)];
    }

    // Sold-out items always sink to the bottom, even when sorting.
    return [
      ...list.filter((row) => !row.soldOut).sort(comparator),
      ...list.filter((row) => row.soldOut).sort(comparator),
    ];
  }, [rows, sort, category, inStockOnly]);

  const resetKey = `${search}|${sort}|${category}|${inStockOnly}`;
  const { visibleCount, remaining, hasMore, loadMore } = useVisibleWindow(processed.length, resetKey);
  const visibleRows = processed.slice(0, visibleCount);

  return (
    <section className="shop-catalog">
      <div className="shop-catalog-head">
        <div className="shop-catalog-title">
          <h3>{businessCopy.collectionHeader}</h3>
          <span className="shop-count-pill">{filteredItems.length}</span>
        </div>
      </div>

      {items.length > 0 && (
        <div className="shop-search">
          <Search size={18} strokeWidth={2.1} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={t("shop.searchPlaceholder")}
            aria-label={t("shop.searchPlaceholder")}
          />
          {search ? (
            <button
              type="button"
              className="shop-search-clear"
              onClick={() => setSearch("")}
              aria-label={t("common.cancel")}
            >
              <X size={16} strokeWidth={2.2} />
            </button>
          ) : null}
        </div>
      )}

      {items.length > 0 && (categories.length > 1 || rows.length > 4) ? (
        <div className="shop-toolbar">
          {categories.length > 1 ? (
            <div className="shop-chip-row" role="tablist" aria-label="Categories">
              <button
                type="button"
                className={`shop-chip ${category === "" ? "active" : ""}`}
                onClick={() => setCategory("")}
              >
                {t("shop.allItems")}
              </button>
              {categories.map(([name, count]) => (
                <button
                  key={name}
                  type="button"
                  className={`shop-chip ${category === name ? "active" : ""}`}
                  onClick={() => setCategory(category === name ? "" : name)}
                >
                  {name}
                  <em>{count}</em>
                </button>
              ))}
            </div>
          ) : null}

          <div className="shop-sort-row">
            <div className="shop-chip-row shop-chip-row--quiet">
              {SORTS.map((option) => (
                <button
                  key={option.id}
                  type="button"
                  className={`shop-chip shop-chip--sm ${sort === option.id ? "active" : ""}`}
                  onClick={() => setSort(option.id)}
                >
                  {t(option.labelKey)}
                </button>
              ))}
              <button
                type="button"
                className={`shop-chip shop-chip--sm ${inStockOnly ? "active" : ""}`}
                onClick={() => setInStockOnly((value) => !value)}
                aria-pressed={inStockOnly}
              >
                <SlidersHorizontal size={12} strokeWidth={2.6} />
                {t("shop.filterInStock")}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {items.length === 0 && <p className="empty-state">{businessCopy.customerEmpty}</p>}
      {items.length > 0 && processed.length === 0 && (
        <p className="empty-state">{t("shop.searchEmpty")}</p>
      )}

      <div className="shop-item-list">
        {visibleRows.map(({ item, soldOut }) => (
          <ShopItemCard
            key={item.id}
            item={item}
            businessCopy={businessCopy}
            cart={cart}
            setQty={setQty}
            soldOut={soldOut || undefined}
            onOpenOptions={setOptionsItem}
          />
        ))}
        {hasMore ? (
          <button type="button" className="list-load-more" onClick={loadMore}>
            {t("common.loadMoreLeft").replace("{count}", String(remaining))}
          </button>
        ) : null}
      </div>

      {optionsItem ? (
        <VariantSheet
          item={optionsItem}
          cart={cart}
          setQty={setQty}
          onClose={() => setOptionsItem(null)}
        />
      ) : null}
    </section>
  );
}
