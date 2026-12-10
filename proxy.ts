import { NextResponse } from "next/server";
import type { NextRequest } from "next/server";

const protectedRoutes = [
  "/onboarding",
  "/dashboard",
  "/equipment-selection",
  "/workout",
  "/exercise",
  "/rest",
  "/complete",
];
const authRoutes = ["/auth", "/login", "/signup", "/forgot-password"];

const BASE_URL =
  process.env.BACKEND_API_URL ??
  (process.env.NODE_ENV === "development"
    ? "http://localhost:8080/api/v1"
    : "https://flexfit-rjw3.onrender.com/api/v1");

function extractSetCookies(headers: Headers): string[] {
  if (typeof headers.getSetCookie === "function") {
    return headers.getSetCookie();
  }
  const single = headers.get("set-cookie");
  return single ? [single] : [];
}

function appendCookies(response: NextResponse, cookies: string[]): NextResponse {
  for (const cookie of cookies) {
    response.headers.append("set-cookie", cookie);
  }
  return response;
}

async function refreshAccessToken(request: NextRequest): Promise<string[] | null> {
  try {
    const refreshToken = request.cookies.get("REFRESH_TOKEN")?.value;
    if (!refreshToken) return null;

    const res = await fetch(`${BASE_URL}/auth/refresh`, {
      method: "POST",
      headers: {
        Cookie: `REFRESH_TOKEN=${refreshToken}`,
      },
    });

    if (!res.ok) return null;

    const json = await res.json();
    if (!json.success) return null;

    return extractSetCookies(res.headers);
  } catch {
    return null;
  }
}

export async function proxy(request: NextRequest) {
  const hasAccessToken = request.cookies.has("ACCESS_TOKEN");
  const { pathname } = request.nextUrl;

  const isProtected = protectedRoutes.some((r) => pathname.startsWith(r));
  const isAuthRoute = authRoutes.some((r) => pathname.startsWith(r));

  if (!hasAccessToken) {
    const hasRefreshToken = request.cookies.has("REFRESH_TOKEN");

    if (hasRefreshToken) {
      const cookies = await refreshAccessToken(request);
      if (cookies) {
        if (isAuthRoute) {
          return appendCookies(
            NextResponse.redirect(new URL("/onboarding", request.url)),
            cookies,
          );
        }
        return appendCookies(NextResponse.next(), cookies);
      }
    }

    if (isProtected) {
      return NextResponse.redirect(new URL("/login", request.url));
    }
  }

  if (isAuthRoute && hasAccessToken) {
    return NextResponse.redirect(new URL("/onboarding", request.url));
  }
}

export const config = {
  matcher: [
    "/auth",
    "/login",
    "/signup",
    "/forgot-password",
    "/onboarding/:path*",
    "/dashboard/:path*",
    "/equipment-selection/:path*",
    "/workout/:path*",
    "/exercise/:path*",
    "/rest/:path*",
    "/complete/:path*",
  ],
};
