import NextAuth from "next-auth";
import { NextResponse } from "next/server";
import { authConfig } from "@/auth.config";

const { auth } = NextAuth(authConfig);

// Optimistic redirect only; every page and server action re-checks the session against the database.
export default auth((request) => {
  const { pathname } = request.nextUrl;
  const isPublic = pathname === "/login" || pathname === "/ratna-hospital-logo.png";
  if (!request.auth && !isPublic) {
    const url = new URL("/login", request.url);
    if (pathname !== "/") url.searchParams.set("next", pathname);
    return NextResponse.redirect(url);
  }
  return NextResponse.next();
});

export const config = {
  matcher: ["/((?!api/auth|_next/static|_next/image|favicon.ico).*)"],
};
