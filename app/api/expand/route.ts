// Resolve only the redirect from Google's Maps shorteners. Never request its target.
export async function POST(request: Request) {
  const invalid = () =>
    Response.json(
      { error: "Could not expand this Maps link." },
      { status: 400 },
    );
  try {
    const { url } = await request.json();
    if (typeof url !== "string" || url.length > 1024) return invalid();
    const short = new URL(url);
    const allowed =
      (short.hostname === "maps.app.goo.gl" &&
        /^\/[\w-]+\/?$/.test(short.pathname)) ||
      (short.hostname === "goo.gl" &&
        /^\/maps\/[\w-]+\/?$/.test(short.pathname));
    if (
      !allowed ||
      short.protocol !== "https:" ||
      short.port ||
      short.username ||
      short.password
    )
      return invalid();
    const result = await fetch(short.origin + short.pathname, {
      method: "HEAD",
      cache: "no-store",
      redirect: "manual",
      signal: AbortSignal.timeout(6500),
    });
    const location = result.headers.get("location");
    if (!location || result.status < 300 || result.status >= 400)
      return invalid();
    return Response.json(
      { url: location },
      { headers: { "Cache-Control": "no-store" } },
    );
  } catch {
    return invalid();
  }
}
