import { driveFileId } from "../../../lib/drive";

export const runtime = "nodejs";

/**
 * Google Drive image proxy.
 *
 * GET /api/img?id=<driveFileId>&w=1200
 *
 * Why a proxy: Drive share links (drive.google.com/file/d/...) return an HTML
 * page, not an image, so they cannot be used in <img src>. This route fetches
 * the actual bytes from Google's CDN and caches them on Vercel's edge, so the
 * seller's Drive folder stays the single source of truth.
 *
 * SSRF guard: only a bare file id is accepted — never an arbitrary URL.
 */
export async function GET(request) {
  const { searchParams } = new URL(request.url);
  const id = (searchParams.get("id") || "").trim();
  const requested = Number.parseInt(searchParams.get("w") || "1200", 10);
  const width = Number.isFinite(requested) ? Math.min(Math.max(requested, 64), 2000) : 1200;

  if (!/^[A-Za-z0-9_-]{10,}$/.test(id)) {
    return new Response("Invalid image id", { status: 400 });
  }

  const upstream = `https://lh3.googleusercontent.com/d/${id}=w${width}`;

  try {
    const response = await fetch(upstream, {
      redirect: "follow",
      headers: { Accept: "image/*" },
      next: { revalidate: 86400 },
    });

    if (!response.ok) {
      return new Response("Image unavailable", { status: 404 });
    }

    const contentType = response.headers.get("content-type") || "image/jpeg";
    if (!contentType.startsWith("image/")) {
      return new Response("Not an image", { status: 415 });
    }

    return new Response(response.body, {
      status: 200,
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400, s-maxage=604800, stale-while-revalidate=86400",
      },
    });
  } catch (error) {
    console.error("img proxy failed", driveFileId(upstream) ? "drive" : String(error?.message || error));
    return new Response("Upstream error", { status: 502 });
  }
}
