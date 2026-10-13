import { NextResponse, type NextRequest } from "next/server";

const LANGS = ["en", "ar"] as const;

/** `/` picks a language from the browser, defaulting to English. */
export default function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  if (LANGS.some((l) => pathname === `/${l}` || pathname.startsWith(`/${l}/`))) {
    return NextResponse.next();
  }

  const header = request.headers.get("accept-language") ?? "";
  const prefersArabic = header
    .split(",")
    .some((part) => part.trim().toLowerCase().startsWith("ar"));

  const url = request.nextUrl.clone();
  url.pathname = `/${prefersArabic ? "ar" : "en"}${pathname === "/" ? "" : pathname}`;
  return NextResponse.redirect(url);
}

export const config = {
  matcher: ["/((?!api|_next/static|_next/image|assets|favicon.ico|.*\\.).*)"],
};
