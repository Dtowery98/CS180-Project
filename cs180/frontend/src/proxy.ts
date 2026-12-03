// Runs before every page: refreshes the Supabase session cookie so logged-in users stay logged in
import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";

export async function proxy(request: NextRequest) {
  // start with a "let the request continue" response
  let response = NextResponse.next({ request });

  // Brandon's fake backend has no Supabase session to refresh
  if (process.env.USE_FAKE_BACKEND === "true") return response;

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          // 1. Update the request, so pages rendering *this* request see the fresh session
          cookiesToSet.forEach(({ name, value }) => request.cookies.set(name, value));
          response = NextResponse.next({ request });
          // 2. Update the response, so the browser stores the fresh session
          cookiesToSet.forEach(({ name, value, options }) => response.cookies.set(name, value, options));
        },
      },
    }
  );

  // Checks the session; if the access token expired, Supabase refreshes it and setAll saves the new cookies.
  // Don't remove this line, or users get randomly logged out.
  await supabase.auth.getClaims();

  return response;
}

// Runs on every page but skips static files like images and Next.js assets
export const config = {
  matcher: [
    "/((?!_next/static|_next/image|favicon.ico|.*\\.(?:svg|png|jpg|jpeg|gif|webp)$).*)",
  ],
};
