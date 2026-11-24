export default async function handler(req, res) {
  if (req.method !== "GET") {
    res.setHeader("Allow", "GET");
    return res.status(405).json({ details: "Method not allowed" });
  }

  const target = req.query.url;
  let parsed;
  try {
    parsed = new URL(target);
  } catch {
    return res.status(400).json({ details: "A valid Scryfall API URL is required" });
  }

  if (parsed.protocol !== "https:" || parsed.hostname !== "api.scryfall.com") {
    return res.status(400).json({ details: "Only https://api.scryfall.com URLs are permitted" });
  }

  try {
    const upstream = await fetch(parsed.toString(), {
      headers: {
        "Accept": "application/json;q=0.9,*/*;q=0.8",
        "User-Agent": "TableTap/0.1 (https://tabletap.vercel.app)"
      }
    });
    const body = await upstream.text();
    res.status(upstream.status);
    res.setHeader("Content-Type", upstream.headers.get("content-type") || "application/json");
    res.setHeader("Cache-Control", "public, s-maxage=120, stale-while-revalidate=300");
    return res.send(body);
  } catch (error) {
    return res.status(502).json({ details: "Unable to contact Scryfall. Please try again shortly." });
  }
}