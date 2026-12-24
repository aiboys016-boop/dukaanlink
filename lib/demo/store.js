// Demo database store.
// - Browser: localStorage (persists across reloads, syncs across tabs via BroadcastChannel)
// - Server:  read-only seed snapshot (for SSR metadata / sitemap)

import { seedDb } from "./seed";

const STORAGE_KEY = "dukaan-demo-db-v1";
const CHANNEL_NAME = "dukaan-demo";

const listeners = new Set();
let sharedChannel = null;

function isBrowser() {
  return typeof window !== "undefined";
}

function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

export function getDb() {
  if (!isBrowser()) return seedDb();
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) {
      const fresh = seedDb();
      window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
      return fresh;
    }
    const parsed = JSON.parse(raw);
    // Merge any new seed tables/rows added in a later version of the demo.
    const base = seedDb();
    for (const key of Object.keys(base)) {
      if (parsed[key] === undefined) parsed[key] = base[key];
    }
    return parsed;
  } catch {
    return seedDb();
  }
}

export function saveDb(db) {
  if (!isBrowser()) return;
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(db));
}

function channel() {
  if (!isBrowser() || typeof BroadcastChannel === "undefined") return null;
  if (!sharedChannel) {
    sharedChannel = new BroadcastChannel(CHANNEL_NAME);
    sharedChannel.onmessage = (event) => {
      const change = event?.data;
      if (!change || !change.table) return;
      listeners.forEach((fn) => {
        try {
          fn(change);
        } catch {
          /* listener errors must not break writes */
        }
      });
    };
  }
  return sharedChannel;
}

/** Notify same-tab and other-tab listeners about a row change. */
export function notifyChange(change) {
  if (!isBrowser()) return;
  try {
    channel()?.postMessage(change);
  } catch {
    /* ignore */
  }
  listeners.forEach((fn) => {
    try {
      fn(change);
    } catch {
      /* ignore */
    }
  });
}

/** Subscribe to row changes (own writes + other tabs). Returns unsubscribe fn. */
export function subscribeChanges(fn) {
  listeners.add(fn);
  channel(); // ensure channel exists so other-tab messages arrive
  return () => listeners.delete(fn);
}

/** Wipe all demo data and restore the seed (used by "Reset demo" actions). */
export function resetDemoDb() {
  if (!isBrowser()) return;
  const fresh = seedDb();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(fresh));
}
