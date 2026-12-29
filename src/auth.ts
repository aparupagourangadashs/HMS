import NextAuth from "next-auth";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import { prisma } from "@/lib/prisma";
import { authConfig } from "@/auth.config";
import { clearFailures, isLocked, recordFailure } from "@/lib/loginThrottle";

export const { handlers, auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      credentials: {
        username: { label: "Username" },
        password: { label: "Password", type: "password" },
      },
      async authorize(credentials) {
        const username = String(credentials?.username ?? "").trim().toLowerCase();
        const password = String(credentials?.password ?? "");
        if (!username || !password || isLocked(username)) return null;

        const user = await prisma.user.findUnique({ where: { username } });
        const valid = user?.active ? await bcrypt.compare(password, user.passwordHash) : false;
        if (!user || !valid) {
          recordFailure(username);
          return null;
        }
        clearFailures(username);
        await prisma.auditLog.create({
          data: { userId: user.id, action: "SIGN_IN", entity: "User", entityId: String(user.id) },
        });
        return {
          id: String(user.id),
          name: user.name,
          role: user.role,
          sessionVersion: user.sessionVersion,
        };
      },
    }),
  ],
});
