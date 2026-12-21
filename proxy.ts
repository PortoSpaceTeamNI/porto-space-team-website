import { NextResponse, type NextRequest } from "next/server";
import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

const intl = createMiddleware(routing);

/**
 * Site público: next-intl (pt/en). Área autónoma /inventory: sem i18n, só passa o
 * caminho pedido no header `x-pathname` para o layout saber se está em /inventory/sign-in.
 */
export default function proxy(req: NextRequest) {
  const { pathname, search } = req.nextUrl;
  if (pathname === "/inventory" || pathname.startsWith("/inventory/")) {
    const headers = new Headers(req.headers);
    headers.set("x-pathname", pathname + search);
    return NextResponse.next({ request: { headers } });
  }
  return intl(req);
}

export const config = {
  // Tudo exceto api, admin, ficheiros estáticos e internos do Next (inventory é tratado acima)
  matcher: "/((?!api|admin|_next|_vercel|.*\\..*).*)",
};
