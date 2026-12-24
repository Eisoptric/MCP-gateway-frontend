import assert from "node:assert/strict";
import test from "node:test";

const { ApiError, apiErrorMessage } = await import("../src/lib/api/transport.ts");
const { login, reauthenticate } = await import("../src/lib/api/auth.ts");
const { useAuthStore } = await import("../src/lib/auth.ts");

const json = (status, body) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json" } });

function recordFetch(answers) {
  const calls = [];
  globalThis.fetch = async (url, init) => {
    calls.push({ url: String(url), body: init?.body ? JSON.parse(init.body) : undefined });
    return answers[Math.min(calls.length - 1, answers.length - 1)]();
  };
  return calls;
}

test("a step-up that needs a second factor says which one", async () => {
  const totp = await apiErrorMessage(
    json(403, { detail: { message: "Enter the code from your authenticator app", second_factor: "totp" } }),
  );
  assert.deepEqual(totp, { message: "Enter the code from your authenticator app", migration: undefined, secondFactor: "totp" });
  const passkey = await apiErrorMessage(json(403, { detail: { message: "Confirm with your passkey", second_factor: "passkey" } }));
  assert.equal(passkey.secondFactor, "passkey");
  const email = await apiErrorMessage(json(403, { detail: { message: "Enter the code we emailed you", second_factor: "email" } }));
  assert.equal(email.secondFactor, "email");
  // Anything else is not a second factor the form knows how to ask for.
  assert.equal((await apiErrorMessage(json(403, { detail: { message: "x", second_factor: "sms" } }))).secondFactor, undefined);
  assert.equal((await apiErrorMessage(json(403, { detail: "Reauthentication required" }))).secondFactor, undefined);
});

test("the step-up sends the authenticator code with the password, and rejects with the factor", async () => {
  useAuthStore.setState({ user: { email: "member@example.com" } });
  const calls = recordFetch([() => json(403, { detail: { message: "Enter the code", second_factor: "totp" } })]);
  await assert.rejects(reauthenticate("correct horse"), (error) => error instanceof ApiError && error.secondFactor === "totp");
  assert.equal(calls[0].body.totp_code, undefined);
  const sent = recordFetch([() => new Response(null, { status: 204 })]);
  await reauthenticate("correct horse", "123456");
  assert.equal(sent[0].url, "/gateway-api/auth/reauth");
  assert.equal(sent[0].body.totp_code, "123456");
  assert.match(sent[0].body.password, /^v2\./);
});

test("an account with emailed codes sends the code with the password at step-up", async () => {
  useAuthStore.setState({ user: { email: "member@example.com" } });
  const calls = recordFetch([() => json(403, { detail: { message: "Enter the code we emailed you", second_factor: "email" } })]);
  await assert.rejects(reauthenticate("correct horse"), (error) => error instanceof ApiError && error.secondFactor === "email");
  assert.equal(calls[0].body.code, undefined);
  const sent = recordFetch([() => new Response(null, { status: 204 })]);
  await reauthenticate("correct horse", undefined, "654321");
  assert.equal(sent[0].body.code, "654321");
  assert.equal(sent[0].body.totp_code, undefined);
  assert.match(sent[0].body.password, /^v2\./);
});

test("unauthenticated migration hints never make sign-in send legacy proofs", async () => {
  for (const migration of ["v1", "password", true]) {
    const calls = recordFetch([
      () => json(401, { detail: { message: "Invalid email or password", migration } }),
    ]);
    await assert.rejects(login("member@example.com", "correct horse"), (error) => error instanceof ApiError && error.status === 401);
    assert.equal(calls.length, 1);
    assert.match(calls[0].body.password, /^v2\.[0-9a-f]{64}$/);
    assert.equal(JSON.stringify(calls[0].body).includes("correct horse"), false);
    assert.equal(calls[0].body.legacy_v1, undefined);
    assert.equal(calls[0].body.legacy_password, undefined);
  }
});

test("a failure without the hint is not retried, so no legacy proof leaves the browser", async () => {
  const calls = recordFetch([() => json(401, { detail: "Invalid email or password" })]);
  await assert.rejects(login("member@example.com", "correct horse"));
  assert.equal(calls.length, 1);
});
