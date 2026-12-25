/**
 * Google Drive image support.
 *
 * Design rule (user's requirement): the seller keeps their own Drive structure —
 *   Pitho_Bazaar/{seller_id}/...
 * and pastes a normal Drive share link into the app. We never move or re-upload
 * their files; we only rewrite share links into a proxy URL at render time.
 */

const DRIVE_HOSTS = new Set([
  "drive.google.com",
  "docs.google.com",
  "photos.google.com",
  "lh3.googleusercontent.com",
]);

const ID_PATTERNS = [
  /\/file\/d\/([A-Za-z0-9_-]{10,})/,
  /\/d\/([A-Za-z0-9_-]{10,})/,
  /[?&]id=([A-Za-z0-9_-]{10,})/,
  /\/open\?id=([A-Za-z0-9_-]{10,})/,
];

/** Pulls the Drive file id out of any common share-link shape. */
export function driveFileId(url) {
  const raw = String(url || "").trim();
  if (!raw) return null;
  for (const pattern of ID_PATTERNS) {
    const match = raw.match(pattern);
    if (match) return match[1];
  }
  return null;
}

export function isDriveUrl(url) {
  const id = driveFileId(url);
  if (id) return true;
  try {
    return DRIVE_HOSTS.has(new URL(String(url)).hostname);
  } catch {
    return false;
  }
}

/**
 * Turns a stored image URL into something a browser can actually load.
 * Drive share links become /api/img?id=... (cached, proxied); everything else
 * passes through untouched.
 */
export function resolveImage(url, width = 1200) {
  const id = driveFileId(url);
  if (!id) return url;
  return `/api/img?id=${id}&w=${width}`;
}

/** Folder layout the seller should use inside their own Drive. */
export function driveFolderPath(sellerId) {
  return `Pitho_Bazaar/${sellerId}`;
}

export function driveFolderUrl(folderId) {
  return folderId ? `https://drive.google.com/drive/folders/${folderId}` : "https://drive.google.com/drive/my-drive";
}

/** Loose slug for category landing pages: "Retail / kirana" -> "retail-kirana". */
export function categorySlug(name) {
  return String(name || "")
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60);
}
