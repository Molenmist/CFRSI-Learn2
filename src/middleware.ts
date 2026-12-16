import NextAuth from "next-auth";
import { authConfig } from "@/auth.config";

export const { auth: middleware } = NextAuth(authConfig);

export const config = {
  matcher: ["/dashboard/:path*", "/profile/:path*", "/progress/:path*", "/settings/:path*", "/admin/:path*", "/instructor/:path*", "/notifications/:path*", "/achievements/:path*", "/certificates/:path*", "/projects/review/:path*", "/community/new", "/materials/:path*"],
};
