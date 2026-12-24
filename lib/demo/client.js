// In-browser Supabase-compatible demo client.
// Implements the subset of the Supabase API this app uses, backed by
// lib/demo/store.js (localStorage + BroadcastChannel). No network needed.

import { getDb, saveDb, notifyChange, subscribeChanges } from "./store";

function uuid() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  return `id-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

function tableDefaults(table, row) {
  const base = { created_at: row.created_at || new Date().toISOString() };
  if (table === "businesses") {
    return { payment_mode: "both", require_customer_whatsapp: false, ...base, ...row };
  }
  if (table === "menu_items") {
    return {
      in_stock: true,
      sort_order: 0,
      gst_mode: "no_gst",
      stock_tracking_enabled: false,
      ...base,
      ...row,
    };
  }
  if (table === "orders") {
    return { status: "received", ...base, ...row };
  }
  if (table === "item_variants") {
    return { in_stock: true, sort_order: 0, ...base, ...row };
  }
  return { ...base, ...row };
}

function matchFilter(filter, row) {
  if (!filter) return true;
  // Supports the single "field=eq.value" filters this app uses.
  return String(filter)
    .split(",")
    .every((part) => {
      const m = part.trim().match(/^([a-zA-Z0-9_]+)=eq\.(.*)$/);
      if (!m) return true;
      return String(row[m[1]]) === String(m[2]);
    });
}

function project(rows, cols) {
  if (!cols || cols.trim() === "*") return rows;
  if (cols.includes("item_variants")) {
    const db = getDb();
    const variants = db.item_variants || [];
    return rows.map((row) => ({
      ...row,
      item_variants: variants.filter((v) => v.menu_item_id === row.id),
    }));
  }
  const keys = cols.split(",").map((s) => s.trim()).filter(Boolean);
  return rows.map((row) => {
    const out = {};
    for (const key of keys) out[key] = row[key];
    return out;
  });
}

class DemoQuery {
  constructor(table) {
    this.table = table;
    this.op = "select";
    this.cols = "*";
    this.opts = {};
    this.selectRequested = false;
    this.filters = [];
    this.orders = [];
    this.limitN = null;
    this.singleMode = null; // "single" | "maybe" | null
    this.insertRows = null;
    this.patch = null;
    this.upsertOpts = null;
  }

  select(cols = "*", opts = {}) {
    // Marks that the caller wants rows back — used by insert/update/upsert
    // chains like .insert({...}).select().single()
    this.selectRequested = true;
    this.cols = cols;
    this.opts = opts || {};
    return this;
  }

  insert(rows) {
    this.op = "insert";
    this.insertRows = rows;
    this.selectRequested = false;
    return this;
  }

  update(patch) {
    this.op = "update";
    this.patch = patch;
    this.selectRequested = false;
    return this;
  }

  delete() {
    this.op = "delete";
    this.selectRequested = false;
    return this;
  }

  upsert(rows, opts = {}) {
    this.op = "upsert";
    this.insertRows = rows;
    this.upsertOpts = opts;
    this.selectRequested = false;
    return this;
  }

  eq(field, value) {
    this.filters.push({ field, value });
    return this;
  }

  in(field, values) {
    this.filters.push({ field, in: new Set((values || []).map(String)) });
    return this;
  }

  not(field, operator, value) {
    if (operator === "in") {
      const list = String(value || "")
        .replace(/^\(/, "")
        .replace(/\)$/, "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      this.filters.push({ field, notIn: new Set(list) });
    }
    return this;
  }

  order(field, opts = {}) {
    this.orders.push({ field, ascending: opts.ascending !== false });
    return this;
  }

  limit(n) {
    this.limitN = n;
    return this;
  }

  single() {
    this.singleMode = "single";
    return this;
  }

  maybeSingle() {
    this.singleMode = "maybe";
    return this;
  }

  matches(row) {
    return this.filters.every((f) => {
      if (f.in) return f.in.has(String(row[f.field]));
      if (f.notIn) return !f.notIn.has(String(row[f.field]));
      return row[f.field] === f.value;
    });
  }

  sort(rows) {
    if (!this.orders.length) return rows;
    const sorted = [...rows];
    sorted.sort((a, b) => {
      for (const { field, ascending } of this.orders) {
        const av = a[field];
        const bv = b[field];
        if (av === bv) continue;
        if (av == null) return 1;
        if (bv == null) return -1;
        const cmp = av < bv ? -1 : 1;
        return ascending ? cmp : -cmp;
      }
      return 0;
    });
    return sorted;
  }

  finishSelect(matched) {
    const { count, head } = this.opts;
    if (count === "exact" && head) {
      return { count: matched.length, data: null, error: null };
    }
    let rows = this.sort(matched);
    if (this.limitN != null) rows = rows.slice(0, this.limitN);
    const data = project(rows, this.cols);
    if (this.singleMode === "single") {
      if (data.length !== 1) {
        return {
          data: null,
          error: { message: "JSON object requested, multiple (or no) rows returned" },
          count: null,
        };
      }
      return { data: data[0], error: null, count: null };
    }
    if (this.singleMode === "maybe") {
      return { data: data[0] ?? null, error: null, count: null };
    }
    return { data, error: null, count: count === "exact" ? matched.length : null };
  }

  async exec() {
    try {
      const db = getDb();
      if (!Array.isArray(db[this.table])) db[this.table] = [];
      const rows = db[this.table];

      if (this.op === "select") {
        return this.finishSelect(rows.filter((r) => this.matches(r)));
      }

      if (this.op === "insert") {
        const list = Array.isArray(this.insertRows) ? this.insertRows : [this.insertRows];
        const inserted = list.map((row) => {
          const full = tableDefaults(this.table, {
            ...row,
            id: row.id || uuid(),
          });
          rows.push(full);
          return full;
        });
        this.persist(db);
        for (const row of inserted) {
          notifyChange({ table: this.table, type: "INSERT", row });
        }
        if (this.selectRequested) return this.finishSelect(inserted);
        return { data: null, error: null, count: null };
      }

      if (this.op === "update") {
        const matched = rows.filter((r) => this.matches(r));
        const updated = matched.map((row) => Object.assign(row, this.patch));
        if (updated.length) {
          this.persist(db);
          for (const row of updated) {
            notifyChange({ table: this.table, type: "UPDATE", row: { ...row } });
          }
        }
        if (this.selectRequested) return this.finishSelect(updated);
        return { data: null, error: null, count: null };
      }

      if (this.op === "delete") {
        const matched = rows.filter((r) => this.matches(r));
        if (matched.length) {
          db[this.table] = rows.filter((r) => !this.matches(r));
          this.persist(db);
          for (const row of matched) {
            notifyChange({ table: this.table, type: "DELETE", row });
          }
        }
        return { data: null, error: null, count: null };
      }

      if (this.op === "upsert") {
        const list = Array.isArray(this.insertRows) ? this.insertRows : [this.insertRows];
        const conflictCols = String(this.upsertOpts.onConflict || "")
          .split(",")
          .map((s) => s.trim())
          .filter(Boolean);
        const results = [];
        for (const row of list) {
          let target = null;
          if (conflictCols.length) {
            target = rows.find((r) =>
              conflictCols.every((col) => r[col] != null && r[col] === row[col])
            );
          }
          if (target) {
            Object.assign(target, row);
            results.push(target);
            notifyChange({ table: this.table, type: "UPDATE", row: { ...target } });
          } else {
            const full = tableDefaults(this.table, { ...row, id: row.id || uuid() });
            rows.push(full);
            results.push(full);
            notifyChange({ table: this.table, type: "INSERT", row: full });
          }
        }
        this.persist(db);
        if (this.selectRequested) return this.finishSelect(results);
        return { data: null, error: null, count: null };
      }

      return { data: null, error: { message: `Unsupported demo operation on ${this.table}` } };
    } catch (err) {
      return { data: null, error: { message: err?.message || "Demo store error" }, count: null };
    }
  }

  persist(db) {
    saveDb(db); // throws QuotaExceededError → caught by exec()
  }

  then(onFulfilled, onRejected) {
    return this.exec().then(onFulfilled, onRejected);
  }

  catch(onRejected) {
    return this.exec().catch(onRejected);
  }
}

class DemoChannel {
  constructor(topic) {
    this.topic = topic;
    this.handlers = [];
    this.unsubscribe = null;
    this.closed = false;
  }

  on(type, config, callback) {
    this.handlers.push({ type, config, callback });
    return this;
  }

  subscribe(callback) {
    this.closed = false;
    this.unsubscribe = subscribeChanges((change) => {
      if (this.closed) return;
      for (const handler of this.handlers) {
        if (handler.type !== "postgres_changes") continue;
        if (handler.config?.table !== change.table) continue;
        if (handler.config?.event && handler.config.event !== change.type) continue;
        if (!matchFilter(handler.config?.filter, change.row)) continue;
        try {
          handler.callback({
            eventType: change.type,
            new: change.row,
            old: null,
            schema: "public",
            table: change.table,
          });
        } catch {
          /* ignore listener errors */
        }
      }
    });
    if (typeof callback === "function") {
      setTimeout(() => {
        if (!this.closed) callback("SUBSCRIBED");
      }, 0);
    }
    return this;
  }

  close() {
    this.closed = true;
    if (this.unsubscribe) this.unsubscribe();
    this.unsubscribe = null;
  }
}

function readAsDataURL(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(new Error("Could not read the selected file."));
    reader.readAsDataURL(file);
  });
}

const MAX_DEMO_UPLOAD_BYTES = 2_500_000; // keep localStorage healthy

function createDemoClient() {
  const auth = {
    async getSession() {
      const db = getDb();
      const session = db.session
        ? { user: db.session.user, access_token: "demo-token" }
        : null;
      return { data: { session }, error: null };
    },
    async getUser() {
      const { data } = await this.getSession();
      if (!data.session) {
        return { data: { user: null }, error: { message: "JWT session expired" } };
      }
      return { data: { user: data.session.user }, error: null };
    },
    async signUp({ email, password }) {
      const db = getDb();
      const normalized = String(email || "").toLowerCase().trim();
      if (!normalized || !password) {
        return {
          data: { session: null, user: null },
          error: { message: "Email and password are required." },
        };
      }
      if (String(password).length < 6) {
        return {
          data: { session: null, user: null },
          error: { message: "Password should be at least 6 characters." },
        };
      }
      if (db.users.some((u) => u.email === normalized)) {
        return {
          data: { session: null, user: null },
          error: { message: "User already registered" },
        };
      }
      const user = { id: uuid(), email: normalized, created_at: new Date().toISOString() };
      db.users.push({ ...user, password });
      db.session = { user };
      saveDb(db);
      return {
        data: { session: { user, access_token: "demo-token" }, user },
        error: null,
      };
    },
    async signInWithPassword({ email, password }) {
      const db = getDb();
      const normalized = String(email || "").toLowerCase().trim();
      const user = db.users.find((u) => u.email === normalized && u.password === password);
      if (!user) {
        return {
          data: { session: null, user: null },
          error: { message: "Invalid login credentials" },
        };
      }
      const safeUser = { id: user.id, email: user.email, created_at: user.created_at };
      db.session = { user: safeUser };
      saveDb(db);
      return {
        data: { session: { user: safeUser, access_token: "demo-token" }, user: safeUser },
        error: null,
      };
    },
    async signOut() {
      const db = getDb();
      db.session = null;
      saveDb(db);
      return { error: null };
    },
    onAuthStateChange() {
      return { data: { subscription: { unsubscribe() {} } }, error: null };
    },
  };

  const storage = {
    from(bucket) {
      return {
        async upload(path, file) {
          try {
            if (file && file.size > MAX_DEMO_UPLOAD_BYTES) {
              return {
                data: null,
                error: {
                  message: "Demo mode: file too large (2.5 MB max). Supabase connect hone par unlimited.",
                },
              };
            }
            const dataUrl = await readAsDataURL(file);
            const db = getDb();
            db.uploads = db.uploads || {};
            db.uploads[`${bucket}/${path}`] = dataUrl;
            saveDb(db);
            return { data: { path: `${bucket}/${path}` }, error: null };
          } catch (err) {
            return {
              data: null,
              error: {
                message:
                  err?.name === "QuotaExceededError"
                    ? "Demo storage full — Supabase connect karne ke baad unlimited milega."
                    : err?.message || "Upload failed",
              },
            };
          }
        },
        getPublicUrl(path) {
          const db = getDb();
          const key = path.includes("/") && db.uploads?.[path] ? path : `${bucket}/${path}`;
          const stored = db.uploads?.[key] || db.uploads?.[path];
          return { data: { publicUrl: stored || path } };
        },
        remove() {
          return { data: null, error: null };
        },
      };
    },
  };

  return {
    auth,
    storage,
    from(table) {
      return new DemoQuery(table);
    },
    channel(topic) {
      return new DemoChannel(topic);
    },
    removeChannel(channel) {
      try {
        channel?.close?.();
      } catch {
        /* ignore */
      }
      return Promise.resolve();
    },
    rpc() {
      return Promise.resolve({ data: null, error: { message: "rpc not available in demo mode" } });
    },
  };
}

export { createDemoClient };
