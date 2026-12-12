"use server";
import { redirect } from "next/navigation";
import { eq } from "drizzle-orm";
import { z } from "zod";
import { db } from "@/db/client";
import { users, orgs, roles, people, units, members, sessions, templates, templateItems } from "@/db/schema";
import { getStrings } from "./context";
import { startSession, endSession, userOrgs } from "./auth";
import { hashPassword, verifyPassword, safeNext, slugify } from "@/lib/auth/password";
import { findToken, markTokenUsed, rateLimited, recordAttempt, clientIp } from "./tokens";
import { sendVerifyEmail, sendResetEmail } from "./mail";
import { DEFAULT_ROLES } from "@/db/seed/product";
import { altelyRows } from "@/lib/domain/templates";

export type AuthState = { error?: string; values?: Record<string, string>; done?: boolean };

const SignUp = z.object({
  name: z.string().trim().min(1, "auth.err.name"),
  email: z.string().trim().toLowerCase().email("auth.err.email"),
  password: z.string().min(8, "auth.err.password"),
  org: z.string().trim().min(2, "auth.err.org"),
});

/** Create an account and a new organisation; the person who signs up is its admin. */
export async function signUp(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings();
  const raw = Object.fromEntries(["name", "email", "password", "org"].map((k) => [k, String(form.get(k) ?? "")]));
  const values = { name: raw.name!, email: raw.email!, org: raw.org! };
  const v = SignUp.safeParse(raw);
  if (!v.success) return { error: t[v.error.issues[0]!.message] ?? "", values };
  const { name, email, password, org } = v.data;
  if ((await db.select({ id: users.id }).from(users).where(eq(users.email, email))).length) return { error: t["auth.err.exists"] ?? "", values };

  const [user] = await db.insert(users).values({ email, name, passwordHash: await hashPassword(password) }).returning();
  let slug = slugify(org);
  for (let i = 2; (await db.select({ id: orgs.id }).from(orgs).where(eq(orgs.slug, slug))).length; i++) slug = `${slugify(org)}-${i}`;
  const [o] = await db.insert(orgs).values({ slug, name: org, settings: { language: "English" }, createdBy: user!.id }).returning();
  const roleRows = await db.insert(roles).values(DEFAULT_ROLES.map((r, i) => ({ ...r, orgId: o!.id, isSystem: true, sort: i }))).returning();
  const initials = name.split(/\s+/).map((w) => w[0]).join("").slice(0, 2).toUpperCase();
  const [me] = await db.insert(people).values({ orgId: o!.id, userId: user!.id, name, initials, email, title: "", color: "var(--accent)", roleId: roleRows.find((r) => r.isAdmin)!.id, status: "active", lastActiveAt: new Date() }).returning();
  const [root] = await db.insert(units).values({ orgId: o!.id, name: org, type: "group", leadId: me!.id, headcount: 1 }).returning();
  await db.insert(members).values({ orgId: o!.id, personId: me!.id, unitId: root!.id, role: "admin", isPrimary: true });
  // F17: every organisation starts with Altely's template library.
  const lib = altelyRows(o!.id);
  await db.insert(templates).values(lib.templates);
  await db.insert(templateItems).values(lib.items);
  await sendVerifyEmail(user!);
  await startSession(user!.id);
  redirect(`/${slug}/home`);
}

const SignIn = z.object({ email: z.string().trim().toLowerCase().email(), password: z.string().min(1) });

export async function signIn(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings();
  const email = String(form.get("email") ?? "");
  const v = SignIn.safeParse({ email, password: String(form.get("password") ?? "") });
  const wrong = { error: t["auth.err.wrong"] ?? "", values: { email } };
  if (!v.success) return wrong;
  const ip = await clientIp();
  if (await rateLimited("sign_in", v.data.email, ip)) return { error: t["auth.err.tooMany"] ?? "", values: { email } };
  const [user] = await db.select().from(users).where(eq(users.email, v.data.email));
  const ok = !!user && (await verifyPassword(v.data.password, user.passwordHash));
  await recordAttempt("sign_in", v.data.email, ip, ok);
  if (!user || !ok) return wrong;
  await startSession(user.id);
  const next = safeNext(String(form.get("next") ?? ""));
  const first = (await userOrgs(user.id))[0];
  redirect(next ?? (first ? `/${first.slug}/home` : "/"));
}

export async function signOut() {
  await endSession();
  redirect("/");
}

/** Open the demo organisation (no account needed). */
export async function openDemo() {
  const [demo] = await db.select({ slug: orgs.slug }).from(orgs).where(eq(orgs.isDemo, true)).limit(1);
  redirect(demo ? `/${demo.slug}/home` : "/sign-up");
}

/** Forgot password: always answers the same, so it does not reveal which emails have accounts. */
export async function requestReset(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings();
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  if (!z.string().email().safeParse(email).success) return { error: t["auth.err.email"] ?? "", values: { email } };
  const ip = await clientIp();
  if (await rateLimited("reset", email, ip)) return { error: t["auth.err.tooMany"] ?? "", values: { email } };
  await recordAttempt("reset", email, ip, false);
  const [user] = await db.select().from(users).where(eq(users.email, email));
  if (user) await sendResetEmail(user);
  return { done: true, values: { email } };
}

/** Set a new password from a reset link; signs out every other session. */
export async function resetPassword(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings();
  const password = String(form.get("password") ?? "");
  if (password.length < 8) return { error: t["auth.err.password"] ?? "" };
  const tok = await findToken("reset", String(form.get("token") ?? ""));
  if (!tok?.userId) return { error: t["auth.err.link"] ?? "" };
  await db.update(users).set({ passwordHash: await hashPassword(password), emailVerifiedAt: new Date() }).where(eq(users.id, tok.userId));
  await db.delete(sessions).where(eq(sessions.userId, tok.userId));
  await markTokenUsed(tok.id);
  await startSession(tok.userId);
  const first = (await userOrgs(tok.userId))[0];
  redirect(first ? `/${first.slug}/home` : "/");
}

/** Mark the email as verified (link from the sign-up email). Returns false for an invalid or used link. */
export async function verifyEmail(token: string): Promise<boolean> {
  const tok = await findToken("verify", token);
  if (!tok?.userId) return false;
  await db.update(users).set({ emailVerifiedAt: new Date() }).where(eq(users.id, tok.userId));
  await markTokenUsed(tok.id);
  return true;
}

/** Accept an invitation: create the login (or confirm an existing one) and join the organisation. */
export async function acceptInvite(_: AuthState, form: FormData): Promise<AuthState> {
  const t = await getStrings();
  const tok = await findToken("invite", String(form.get("token") ?? ""));
  if (!tok?.personId) return { error: t["auth.err.link"] ?? "" };
  const password = String(form.get("password") ?? "");
  const name = String(form.get("name") ?? "").trim();
  let [user] = await db.select().from(users).where(eq(users.email, tok.email));
  if (user) {
    if (!(await verifyPassword(password, user.passwordHash))) return { error: t["auth.err.wrong"] ?? "", values: { name } };
  } else {
    if (!name) return { error: t["auth.err.name"] ?? "", values: { name } };
    if (password.length < 8) return { error: t["auth.err.password"] ?? "", values: { name } };
    [user] = await db.insert(users).values({ email: tok.email, name, passwordHash: await hashPassword(password), emailVerifiedAt: new Date() }).returning();
  }
  await db.update(people).set({ userId: user!.id, status: "active", lastActiveAt: new Date(), ...(name ? { name } : {}) }).where(eq(people.id, tok.personId));
  await db.update(members).set({ status: "active" }).where(eq(members.personId, tok.personId));
  await markTokenUsed(tok.id);
  await startSession(user!.id);
  const [p] = await db.select({ slug: orgs.slug }).from(people).innerJoin(orgs, eq(orgs.id, people.orgId)).where(eq(people.id, tok.personId));
  redirect(p ? `/${p.slug}/home` : "/");
}
