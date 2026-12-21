export const dynamic = "force-static";

/** Manifesto da app instalável (adicionar ao ecrã principal). */
export function GET() {
  const manifest = {
    name: "INVENTARIUS · Porto Space Team",
    short_name: "INVENTARIUS",
    description: "Inventário da Porto Space Team",
    start_url: "/inventory",
    scope: "/inventory",
    display: "standalone",
    orientation: "any",
    background_color: "#ffffff",
    theme_color: "#8C2D19",
    icons: [{ src: "/logo-black.png", sizes: "any", type: "image/png", purpose: "any" }],
  };
  return new Response(JSON.stringify(manifest), { headers: { "content-type": "application/manifest+json" } });
}
