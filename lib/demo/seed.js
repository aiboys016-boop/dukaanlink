// Demo seed data — Pithoragarh startup demo (no Supabase needed).
// Shared by browser (localStorage) and server (read-only snapshot).

const now = Date.parse("2026-12-20T10:00:00+05:30");
const iso = (offsetMin = 0) => new Date(now + offsetMin * 60000).toISOString();

export const DEMO_USER = {
  id: "demo-user-1",
  email: "demo@pithoragarh.in",
  password: "demo1234",
  created_at: iso(-1440),
};

export const DEMO_BUSINESS = {
  id: "demo-biz-1",
  owner_id: "demo-user-1",
  name: "Pithoragarh Kirana & General Store",
  category: "Retail / kirana",
  whatsapp_number: "+919876543210",
  slug: "pithoragarh-kirana-101",
  logo_url: "https://images.unsplash.com/photo-1604719312566-8912e9227c6a?w=400&q=80",
  cover_url: "https://images.unsplash.com/photo-1578916171728-46686eac8398?w=1200&q=80",
  description:
    "Pithoragarh ka apna kirana store — atta, dal, tel, chawal aur roz ka saman, WhatsApp par order karein.",
  city: "Pithoragarh",
  address: "Main Market, Pithoragarh, Uttarakhand 262501",
  seo_title: "Pithoragarh Kirana & General Store — Order on WhatsApp",
  seo_description:
    "Fresh groceries and daily essentials in Pithoragarh. Browse the catalog and order directly on WhatsApp.",
  opening_hours: null,
  payment_qr_url: null,
  upi_id: "9876543210@upi",
  payment_mode: "both",
  closed_today_date: null,
  require_customer_whatsapp: false,
  created_at: iso(-1440),
};

const item = (id, name, price, category, photo, description, extra = {}) => ({
  id,
  business_id: "demo-biz-1",
  name,
  price,
  category,
  description,
  photo_url: photo,
  in_stock: true,
  sort_order: 0,
  quantity: null,
  quantity_unit: null,
  gst_mode: "no_gst",
  gst_rate: null,
  stock_tracking_enabled: false,
  alert_below: null,
  created_at: iso(0),
  ...extra,
});

export const DEMO_MENU_ITEMS = [
  item("itm-atta", "Atta (Whole Wheat Flour)", 260, "Staples & Grains",
    "https://images.unsplash.com/photo-1509440159596-0249088772ff?w=600&q=80",
    "10 kg pack — chakki fresh atta"),
  item("itm-rice", "Basmati Rice", 520, "Staples & Grains",
    "https://images.unsplash.com/photo-1586201375761-83865001e31c?w=600&q=80",
    "5 kg — aged basmati, long grain"),
  item("itm-dal", "Toor Dal (Arhar)", 165, "Dal & Pulses",
    "https://images.unsplash.com/photo-1596097635121-14b63b7a0c19?w=600&q=80",
    "1 kg — unpolished toor dal"),
  item("itm-sugar", "Sugar (Chini)", 45, "Staples & Grains",
    "https://images.unsplash.com/photo-1581441363689-1f3c3c414635?w=600&q=80",
    "1 kg — fine grain sugar"),
  item("itm-oil", "Mustard Oil (Kachi Ghani)", 175, "Oils & Ghee",
    "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?w=600&q=80",
    "1 litre — cold pressed"),
  item("itm-tea", "Tea Leaves (Chai Patti)", 135, "Beverages",
    "https://images.unsplash.com/photo-1594631252845-29fc4cc8cde9?w=600&q=80",
    "250 g — strong Assam blend"),
  item("itm-maggi", "Maggi Noodles (12 pack)", 168, "Snacks",
    "https://images.unsplash.com/photo-1612929633738-8fe44f7ec841?w=600&q=80",
    "Masala flavour, family pack"),
  item("itm-parle", "Parle-G Biscuits", 90, "Snacks",
    "https://images.unsplash.com/photo-1558961363-fa8fdf82db35?w=600&q=80",
    "800 g family pack"),
  item("itm-surf", "Surf Excel Easy Wash", 115, "Home Care",
    "https://images.unsplash.com/photo-1585421514738-01798e348b17?w=600&q=80",
    "1 kg — front load friendly"),
  item("itm-butter", "Amul Butter", 285, "Dairy",
    "https://images.unsplash.com/photo-1589985270826-4b7bb135bc9d?w=600&q=80",
    "500 g — refrigerated"),
];

export const DEMO_ITEM_VARIANTS = [
  {
    id: "var-rice-5",
    menu_item_id: "itm-rice",
    variant_type: "weight",
    label: "5 kg",
    color_hex: null,
    price: 520,
    in_stock: true,
    sort_order: 0,
  },
  {
    id: "var-rice-10",
    menu_item_id: "itm-rice",
    variant_type: "weight",
    label: "10 kg",
    color_hex: null,
    price: 980,
    in_stock: true,
    sort_order: 1,
  },
];

export const DEMO_ORDERS = [
  {
    id: "ord-demo-1",
    business_id: "demo-biz-1",
    items: [
      { name: "Atta (Whole Wheat Flour)", price: 260, qty: 1, menu_item_id: "itm-atta" },
      { name: "Toor Dal (Arhar)", price: 165, qty: 2, menu_item_id: "itm-dal" },
    ],
    total: 590,
    customer_note: "Please deliver before 6 pm",
    customer_whatsapp: "919812345678",
    customer_name: "Rahul",
    status: "received",
    created_at: iso(-35),
  },
  {
    id: "ord-demo-2",
    business_id: "demo-biz-1",
    items: [
      { name: "Mustard Oil (Kachi Ghani)", price: 175, qty: 1, menu_item_id: "itm-oil" },
    ],
    total: 175,
    customer_note: null,
    customer_whatsapp: "919765432109",
    customer_name: "Sunita",
    status: "done",
    created_at: iso(-1440),
  },
];

export function seedDb() {
  return {
    users: [{ ...DEMO_USER }],
    session: null,
    businesses: [{ ...DEMO_BUSINESS }],
    menu_items: DEMO_MENU_ITEMS.map((row) => ({ ...row })),
    item_variants: DEMO_ITEM_VARIANTS.map((row) => ({ ...row })),
    orders: DEMO_ORDERS.map((row) => ({ ...row })),
    flagged_customers: [],
    uploads: {},
  };
}
