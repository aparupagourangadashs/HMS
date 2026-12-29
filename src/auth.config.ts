import type { NextAuthConfig } from "next-auth";

/** Edge-safe Auth.js settings shared by the proxy and the full server config. */
export const authConfig = {
  trustHost: true,
  session: { strategy: "jwt", maxAge: 12 * 60 * 60 },
  pages: { signIn: "/login" },
  providers: [],
  callbacks: {
    jwt({ token, user }) {
      if (user) {
        const u = user as { id?: string; role?: string; sessionVersion?: number };
        token.uid = Number(u.id);
        token.role = u.role;
        token.sv = u.sessionVersion;
      }
      return token;
    },
    session({ session, token }) {
      const s = session as typeof session & { uid?: number; role?: string; sv?: number };
      s.uid = token.uid as number;
      s.role = token.role as string;
      s.sv = token.sv as number;
      return s;
    },
  },
} satisfies NextAuthConfig;
