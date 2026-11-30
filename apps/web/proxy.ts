import { NextResponse, type NextRequest } from "next/server";
import { wwwRedirect } from "./lib/host";
import { mayExist } from "./lib/poetry/exists";

/** An address no poet has: `[poet]` builds only the known poets (`dynamicParams = false`), so Next answers it with the 404 page it sends whole. */
const NOWHERE = "/yb-missing";

// www.yebeyt.com goes to the apex (this is Next's middleware; version 16 calls the file `proxy`).
// An address that surely has nothing (an unknown poet or poem of a bundled book) is shown the real 404 page.
export function proxy(request: NextRequest) {
  const { pathname, search } = request.nextUrl;
  const target = wwwRedirect(request.headers.get("host"), pathname + search);
  if (target) return NextResponse.redirect(target, 308);
  return mayExist(pathname) ? NextResponse.next() : NextResponse.rewrite(new URL(NOWHERE, request.url));
}

export const config = { matcher: ["/((?!_next/static|_next/image|fonts/).*)"] };
