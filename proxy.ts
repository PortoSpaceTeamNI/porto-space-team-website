import createMiddleware from "next-intl/middleware";
import { routing } from "./i18n/routing";

export default createMiddleware(routing);

export const config = {
  // Tudo exceto api, admin, inventory (área autónoma), ficheiros estáticos e internos do Next
  matcher: "/((?!api|admin|inventory|_next|_vercel|.*\\..*).*)",
};
