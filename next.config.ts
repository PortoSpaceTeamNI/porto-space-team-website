import createNextIntlPlugin from "next-intl/plugin";
import type { NextConfig } from "next";

const withNextIntl = createNextIntlPlugin("./i18n/request.ts");

const nextConfig: NextConfig = {
  reactCompiler: true,
  images: {
    remotePatterns: [{ protocol: "https", hostname: "*.public.blob.vercel-storage.com" }],
  },
  async redirects() {
    // atalhos fáceis de escrever no telemóvel
    return [
      { source: "/inventarius", destination: "/inventory", permanent: false },
      { source: "/inventarius/:path*", destination: "/inventory/:path*", permanent: false },
    ];
  },
  experimental: {
    // permite forbidden()/unauthorized() no admin
    authInterrupts: true,
    // CV + carta (limite combinado ~4.2 MB; o Vercel limita pedidos a 4.5 MB)
    serverActions: { bodySizeLimit: "5mb" },
  },
};

export default withNextIntl(nextConfig);
