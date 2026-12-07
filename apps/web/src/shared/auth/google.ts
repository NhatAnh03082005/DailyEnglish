import "server-only";

import NextAuth from "next-auth";
import Google from "next-auth/providers/google";

import { routes } from "@/shared/lib/routes";

import { googleAuthEnabled } from "./config";

export const { auth, handlers, signIn, signOut } = NextAuth({
  providers: googleAuthEnabled ? [Google] : [],
  pages: { signIn: routes.login, error: routes.login },
  session: { strategy: "jwt", maxAge: 60 * 60 * 24 * 7 },
  callbacks: {
    signIn({ account, profile }) {
      return account?.provider === "google" && Boolean(account.providerAccountId)
        && profile?.email_verified === true;
    },
    jwt({ token, account }) {
      if (account?.provider === "google") token.sub = account.providerAccountId;
      return token;
    },
    session({ session, token }) {
      if (session.user && token.sub) session.user.id = token.sub;
      return session;
    },
  },
});
