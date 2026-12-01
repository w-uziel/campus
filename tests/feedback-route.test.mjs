import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import vm from "node:vm";
import ts from "typescript";

// Exercise the actual route in isolation: no real credentials or external writes.
function loadRoute({ token = "test-only-token", emailKey = "", emailFrom = "", fetch = async () => Response.json({ number: 42 }, { status: 201 }) } = {}) {
  const cache = new Map();
  function load(path) {
    if (cache.has(path)) return cache.get(path);
    const exports = {};
    cache.set(path, exports);
    const source = ts.transpileModule(fs.readFileSync(path, "utf8"), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    vm.runInNewContext(source, {
      exports, require: (id) => {
        assert.equal(id, "@/lib/feedback");
        return load("lib/feedback.ts");
      },
      Request, Response, URL, TextDecoder, Uint8Array, AbortSignal, fetch,
      console: { warn() {} },
      process: { env: { CAMPUS_FEEDBACK_GITHUB_TOKEN: token, RESEND_API_KEY: emailKey, CAMPUS_FEEDBACK_EMAIL_FROM: emailFrom } },
    }, { filename: path });
    return exports;
  }
  return load("app/api/feedback/route.ts").POST;
}

const draft = { category: "bug", title: "Calendar & keyboard", details: "The next-day button doesn’t respond.\nExpected: move to the next day.", page: "/calendar" };
function request(value = draft, { origin = "http://localhost:3000", type = "application/json", body } = {}) {
  return new Request("http://localhost:3000/api/feedback", {
    method: "POST", headers: { "Content-Type": type, Origin: origin }, body: body ?? JSON.stringify(value),
  });
}

test("confirmed delivery creates a correctly formatted issue using a server-only credential", async () => {
  let sent;
  const post = loadRoute({ fetch: async (url, options) => { sent = { url, options }; return Response.json({ number: 42 }, { status: 201 }); } });
  const response = await post(request());
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true, delivery: { github: true, email: null } });
  assert.equal(sent.url, "https://api.github.com/repos/w-uziel/campus/issues");
  assert.equal(sent.options.headers.Authorization, "Bearer test-only-token");
  const issue = JSON.parse(sent.options.body);
  assert.equal(issue.title, "[Bug fix] Calendar & keyboard");
  assert.ok(issue.body.includes(draft.details));
  assert.ok(issue.body.includes("### School View page\n/calendar"));
});

test("missing delivery configuration returns unavailable and never calls GitHub", async () => {
  const response = await loadRoute({ token: "", fetch: () => assert.fail("unexpected external request") })(request());
  assert.equal(response.status, 503);
  assert.ok((await response.json()).error.includes("isn’t available"));
});

test("invalid categories, blank text, oversized fields, and malformed JSON are rejected", async () => {
  const post = loadRoute({ fetch: () => assert.fail("invalid reports must not be sent") });
  for (const value of [null, [], { ...draft, category: "other" }, { ...draft, title: "  " }, { ...draft, details: "\n " }, { ...draft, title: "a".repeat(101) }, { ...draft, details: "a".repeat(1501) }, { ...draft, page: "a".repeat(161) }]) {
    assert.equal((await post(request(value))).status, 400);
  }
  assert.equal((await post(request(draft, { body: "{" }))).status, 400);
  assert.equal((await post(request(draft, { body: "x".repeat(12001) }))).status, 413);
});

test("other origins and non-JSON requests are rejected", async () => {
  const post = loadRoute({ fetch: () => assert.fail("unexpected external request") });
  assert.equal((await post(request(draft, { origin: "https://other.example" }))).status, 403);
  assert.equal((await post(request(draft, { type: "text/plain" }))).status, 415);
});

test("delivery errors and unconfirmed responses never become success or expose provider details", async () => {
  for (const fetch of [
    async () => Response.json({ message: "provider diagnostic" }, { status: 401 }),
    async () => Response.json({}, { status: 201 }),
    async () => Response.json({ number: -1 }, { status: 201 }),
    async () => { throw new Error("provider diagnostic"); },
  ]) {
    const response = await loadRoute({ fetch })(request());
    assert.equal(response.status, 502);
    const body = await response.text();
    assert.ok(!body.includes("test-only-token"));
    assert.ok(!body.includes("provider diagnostic"));
    assert.ok(!body.includes('"ok":true'));
  }
});

test("the sixth submission within a minute is throttled", async () => {
  let sends = 0;
  const post = loadRoute({ fetch: async () => { sends++; return Response.json({ number: sends }, { status: 201 }); } });
  for (let i = 0; i < 5; i++) assert.equal((await post(request())).status, 200);
  const response = await post(request());
  assert.equal(response.status, 429);
  assert.equal(response.headers.get("Retry-After"), "60");
  assert.equal(sends, 5);
});

test("email uses the exact destination and subject prefix without requiring GitHub", async () => {
  let sent;
  const post = loadRoute({ token: "", emailKey: "test-email-key", emailFrom: "School View <feedback@example.com>", fetch: async (url, options) => {
    sent = { url, options };
    return Response.json({ id: "email-test-id" });
  } });
  const response = await post(request({ ...draft, to: "unexpected@example.com" }));
  assert.deepEqual(await response.json(), { ok: true, delivery: { github: null, email: true } });
  assert.equal(sent.url, "https://api.resend.com/emails");
  assert.equal(sent.options.headers.Authorization, "Bearer test-email-key");
  const email = JSON.parse(sent.options.body);
  assert.deepEqual(email.to, ["william.m.uziel@gmail.com"]);
  assert.equal(email.from, "School View <feedback@example.com>");
  assert.equal(email.subject, "School View Feedback: [Bug fix] Calendar & keyboard");
  assert.ok(email.text.includes(draft.details));
  assert.ok(email.text.includes("### School View page\n/calendar"));
});

test("both providers run independently and partial failures do not lose a confirmed receipt", async () => {
  for (const failing of [null, "github", "email"]) {
    const destinations = [];
    const post = loadRoute({ emailKey: "test-email-key", emailFrom: "feedback@example.com", fetch: async (url) => {
      const provider = url.includes("resend") ? "email" : "github";
      destinations.push(provider);
      if (provider === failing) throw new Error("test failure");
      return provider === "email" ? Response.json({ id: "email-test-id" }) : Response.json({ number: 42 }, { status: 201 });
    } });
    const response = await post(request());
    assert.equal(response.status, 200);
    assert.deepEqual((await response.json()).delivery, { github: failing !== "github", email: failing !== "email" });
    assert.deepEqual(destinations.sort(), ["email", "github"]);
  }
});

test("email errors and unconfirmed responses do not become success", async () => {
  for (const fetch of [async () => Response.json({ message: "provider diagnostic" }, { status: 403 }), async () => Response.json({}), async () => Response.json({ id: "" })]) {
    const response = await loadRoute({ token: "", emailKey: "test-email-key", emailFrom: "feedback@example.com", fetch })(request());
    assert.equal(response.status, 502);
    assert.ok(!(await response.text()).includes("provider diagnostic"));
  }
});

test("email needs an API key and sender, and subject line breaks are normalized", async () => {
  for (const config of [{ emailKey: "test-email-key" }, { emailFrom: "feedback@example.com" }]) {
    assert.equal((await loadRoute({ token: "", ...config, fetch: () => assert.fail("incomplete email config must not send") })(request())).status, 503);
  }
  let subject;
  await loadRoute({ token: "", emailKey: "test-email-key", emailFrom: "feedback@example.com", fetch: async (_url, options) => {
    subject = JSON.parse(options.body).subject;
    return Response.json({ id: "email-test-id" });
  } })(request({ ...draft, title: "Title\r\nAnother line" }));
  assert.equal(subject, "School View Feedback: [Bug fix] Title Another line");
});
