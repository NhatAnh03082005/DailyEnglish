import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { createHash, randomUUID } from "node:crypto";
import { setTimeout as delay } from "node:timers/promises";

const web = new URL(process.env.DAILYENGLISH_TEST_ORIGIN ?? "http://localhost:3091");
const mail = new URL(process.env.DAILYENGLISH_TEST_MAIL_ORIGIN ?? "http://localhost:8091");
const project = process.env.DAILYENGLISH_TEST_COMPOSE_PROJECT;
assert.match(project ?? "", /^dailyenglish-(?:b101|ci)-[a-z0-9-]+$/, "Use an isolated Docker project.");
assert.ok(web.hostname === "localhost" && web.port && web.port !== "3000");
assert.ok(mail.hostname === "localhost" && mail.port && mail.port !== "8025");
const compose = (args) => execFileSync("docker", ["compose", "-p", project, ...args], { encoding: "utf8", timeout: 20000 }).trim();
assert.equal(compose(["port", "web", "3000"]), `127.0.0.1:${web.port}`);
assert.equal(compose(["port", "mailpit", "8025"]), `127.0.0.1:${mail.port}`);
const sql = (statement) => compose(["exec", "-T", "db", "psql", "-qAt", "-v", "ON_ERROR_STOP=1",
  "-U", "dailyenglish_local", "-d", "dailyenglish_dev", "-c", statement]);

function request(path, { cookie, body, origin = web.origin } = {}) {
  return fetch(new URL(path, web), {
    method: body ? "POST" : "GET", body: body && JSON.stringify(body),
    headers: { Origin: origin, ...(cookie && { Cookie: cookie }), ...(body && { "Content-Type": "application/json" }) },
    redirect: "manual", signal: AbortSignal.timeout(15000),
  });
}

async function api(operation, status, options) {
  const response = await request(`/api/backend/auth/${operation}`, options);
  assert.equal(response.status, status, operation);
  assert.equal(response.headers.get("cache-control"), "no-store");
  return response;
}
async function rejects(operation, body, code, cookie) {
  const response = await api(operation, 400, { body, cookie });
  assert.equal((await response.json()).code, code);
}
async function search(email) {
  const url = new URL("/api/v1/search", mail);
  url.searchParams.set("query", `to:${email}`);
  const response = await fetch(url, { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  return (await response.json()).messages;
}
async function findToken(email, expectedCount) {
  let messages;
  for (let poll = 0; poll < 75; poll++) {
    messages = await search(email);
    if (messages.length >= expectedCount) break;
    await delay(200);
  }
  assert.equal(messages.length, expectedCount, "Recovery email count");
  const response = await fetch(new URL(`/api/v1/message/${messages[0].ID}`, mail), { signal: AbortSignal.timeout(5000) });
  assert.equal(response.status, 200);
  const message = await response.json();
  assert.equal(message.Subject, "Đặt lại mật khẩu DailyEnglish");
  assert.ok(message.To.some(recipient => recipient.Address === email));
  const url = message.Text.match(/https?:\/\/\S+\/reset-password#token=[a-f0-9]{64}/)?.[0];
  assert.ok(url, "Email should contain the recovery link");
  const link = new URL(url);
  assert.equal(link.origin, web.origin);
  assert.equal(link.pathname, "/reset-password");
  assert.equal(link.search, "");
  assert.match(message.HTML, /Đặt lại mật khẩu<\/a>/u);
  return { link, token: new URLSearchParams(link.hash.slice(1)).get("token") };
}

const email = `b101-${randomUUID()}@example.test`;
const unrelated = `unregistered-${randomUUID()}@example.test`;
const oldPassword = randomUUID();
const login = (password, status = 200) => api("login", status, { body: { email, password, remember: true } });
const cookieFor = (response) => response.headers.get("set-cookie").split(";")[0];
const register = await api("register", 201, { body: { displayName: "Kiểm thử mật khẩu", email, password: oldPassword } });
const { userId } = await register.json();
assert.match(userId, /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/);
const id = `'${userId}'`;
const session1 = cookieFor(register);
const session2 = cookieFor(await login(oldPassword));
const isolatedSession = cookieFor(await api("login", 200, { body: { email: "admin@dailyenglish.local",
  password: process.env.DAILYENGLISH_DOCKER_SEED_PASSWORD ?? "B1-local-demo-A7-only" } }));

const page = await request("/app/account/password");
assert.equal(page.status, 307);
assert.equal(new URL(page.headers.get("location"), web).searchParams.get("returnTo"), "/app/account/password");
assert.match(await (await request("/app/account/password", { cookie: session1 })).text(), /Mật khẩu hiện tại/u);
assert.match(await (await request("/login")).text(), /Quên mật khẩu/u);
await api("change-password", 401, { body: { currentPassword: oldPassword, newPassword: randomUUID() } });
await api("forgot-password", 403, { origin: "http://other.example.test", body: { email } });
await api("change-password", 403, { origin: "http://other.example.test", cookie: session1,
  body: { currentPassword: oldPassword, newPassword: randomUUID() } });
await rejects("forgot-password", { email: "not-an-email" }, "invalid_email");

const forgot = (address = email) => api("forgot-password", 202, { body: { email: address } }).then(response => response.json());
const unknownReply = await forgot(unrelated);
const firstReply = await forgot(email.toUpperCase());
assert.deepEqual(firstReply, unknownReply);
assert.deepEqual(await forgot(), firstReply);
const first = await findToken(email, 1);
assert.deepEqual(await search(unrelated), []);
const hash = createHash("sha256").update(first.token, "ascii").digest("hex");
assert.equal(sql(`SELECT "TokenHash" FROM password_resets WHERE "UserId" = ${id}`), hash);
assert.equal(sql(`SELECT extract(epoch FROM "ExpiresAt" - "RequestedAt")::int FROM password_resets WHERE "UserId" = ${id}`), "1800");
const resetPage = await request(first.link.pathname);
assert.equal(resetPage.status, 200);
assert.match(await resetPage.text(), /no-referrer/u);

function permitResend() {
  sql(`UPDATE password_resets SET "RequestedAt" = now() - interval '65 seconds' WHERE "UserId" = ${id}`);
}
permitResend();
await forgot();
const second = await findToken(email, 2);
assert.ok(second.token !== first.token, "Resending should produce a different token");
await rejects("reset-password", { token: first.token, newPassword: randomUUID() }, "invalid_reset_token");
sql(`UPDATE password_resets SET "ExpiresAt" = now() - interval '1 second' WHERE "UserId" = ${id}`);
await rejects("reset-password", { token: second.token, newPassword: randomUUID() }, "invalid_reset_token");
permitResend();
await forgot();
const third = await findToken(email, 3);
await rejects("reset-password", { token: third.token, newPassword: "short" }, "invalid_password");
await rejects("reset-password", { token: third.token, newPassword: oldPassword }, "new_password_unchanged");

for (let failure = 0; failure < 5; failure++) await login(randomUUID(), 401);
await login(oldPassword, 401);
const resetPassword = randomUUID();
const resetPayload = { token: third.token, newPassword: resetPassword };
const resets = await Promise.all([request("/api/backend/auth/reset-password", { body: resetPayload }),
  request("/api/backend/auth/reset-password", { body: resetPayload })]);
assert.deepEqual(resets.map(response => response.status).sort(), [204, 400]);
assert.equal((await resets.find(response => response.status === 400).json()).code, "invalid_reset_token");
assert.equal(sql(`SELECT count(*) FROM password_resets WHERE "UserId" = ${id}`), "0");
await api("session", 401, { cookie: session1 });
await api("session", 401, { cookie: session2 });
await api("session", 200, { cookie: isolatedSession });
await login(oldPassword, 401);
const session3 = cookieFor(await login(resetPassword));
const session4 = cookieFor(await login(resetPassword));
await rejects("change-password", { currentPassword: oldPassword, newPassword: randomUUID() }, "current_password_invalid", session3);
await rejects("change-password", { currentPassword: resetPassword, newPassword: resetPassword }, "new_password_unchanged", session3);
await api("session", 200, { cookie: session3 });
await forgot();
const pending = await findToken(email, 4);

const newPassword = randomUUID();
const [change, racingLogin] = await Promise.all([
  api("change-password", 204, { cookie: session3, body: { currentPassword: resetPassword, newPassword } }),
  request("/api/backend/auth/login", { body: { email, password: resetPassword } }),
]);
assert.match(change.headers.get("set-cookie"), /dailyenglish_session=;/);
assert.ok([200, 401].includes(racingLogin.status));
if (racingLogin.status === 200) await api("session", 401, { cookie: cookieFor(racingLogin) });
await api("session", 401, { cookie: session3 });
await api("session", 401, { cookie: session4 });
await rejects("reset-password", { token: pending.token, newPassword: randomUUID() }, "invalid_reset_token");
await login(resetPassword, 401);
const fresh = cookieFor(await login(newPassword));
assert.equal((await api("session", 200, { cookie: fresh }).then(response => response.json())).userId, userId);
console.log("B10.1 passed: Mailpit delivery, generic response, token hashing, expiry, single use, password changes, and session revocation.");
