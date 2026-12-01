const test = require("node:test");
const assert = require("node:assert/strict");
const { callClaude } = require("../api/_lib");

const listing = { price_month: 1200, size_m2: 60, area: "Poblenou" };

function setup(t, respond, overrides = {}) {
  const keys = ["CLAUDE_MODEL", "CLAUDE_FALLBACK_MODEL", "CLAUDE_MAX_ATTEMPTS"];
  const original = Object.fromEntries(keys.map(key => [key, process.env[key]]));
  for (const key of keys) delete process.env[key];
  process.env.CLAUDE_MAX_ATTEMPTS = "1";
  Object.assign(process.env, overrides);
  t.after(() => {
    for (const key of keys) {
      if (original[key] === undefined) delete process.env[key];
      else process.env[key] = original[key];
    }
  });
  const requests = [];
  t.mock.method(global, "fetch", async (url, options) => {
    assert.equal(url, "https://api.anthropic.com/v1/messages");
    const body = JSON.parse(options.body);
    requests.push(body);
    const { status = 200, ...payload } = respond(body, requests.length);
    return new Response(JSON.stringify(payload), { status });
  });
  return requests;
}

function success() {
  return {
    stop_reason: "end_turn",
    content: [
      { type: "thinking", thinking: "", signature: "test" },
      { type: "text", text: JSON.stringify(listing) }
    ]
  };
}

function parse() {
  return callClaude({ apiKey: "test-key", listingText: "Piso en Poblenou, 60 m², 1.200 EUR/mes" });
}

test("parses text blocks using Sonnet 5.5 without up-front thinking", async t => {
  const requests = setup(t, success);
  assert.deepEqual(await parse(), listing);
  assert.equal(requests.length, 1);
  assert.equal(requests[0].model, "claude-sonnet-5-5");
  assert.deepEqual(requests[0].thinking, { type: "between_tools" });
  assert.deepEqual(requests[0].output_config, { effort: "low" });
  assert.equal(requests[0].max_tokens, 4096);
});

test("switches directly to Haiku 5.5 when the primary model is unavailable", async t => {
  const requests = setup(t, (_body, count) => count === 1
    ? { status: 404, error: { type: "not_found_error", message: "model not found" } }
    : success(), { CLAUDE_MAX_ATTEMPTS: "2" });
  assert.deepEqual(await parse(), listing);
  assert.deepEqual(requests.map(body => body.model), ["claude-sonnet-5-5", "claude-haiku-5-5"]);
  assert.equal(requests[1].thinking, undefined);
  assert.deepEqual(requests[1].output_config, { effort: "low" });
});

test("uses the fallback after a rate limit", async t => {
  const requests = setup(t, (_body, count) => count === 1
    ? { status: 429, error: { type: "rate_limit_error", message: "rate limited" } }
    : success());
  assert.deepEqual(await parse(), listing);
  assert.equal(requests[1].model, "claude-haiku-5-5");
});

test("returns authentication and invalid request errors without fallback", async t => {
  for (const status of [401, 400]) {
    await t.test(String(status), async t => {
      const requests = setup(t, () => ({ status, error: { message: "request rejected" } }));
      await assert.rejects(parse(), { message: "request rejected", statusCode: status });
      assert.equal(requests.length, 1);
    });
  }
});

test("honors model overrides without sending unsupported thinking settings", async t => {
  const requests = setup(t, (_body, count) => count === 1
    ? { status: 404, error: { type: "not_found_error", message: "model not found" } }
    : success(), { CLAUDE_MODEL: "custom-primary", CLAUDE_FALLBACK_MODEL: "custom-fallback" });
  assert.deepEqual(await parse(), listing);
  assert.deepEqual(requests.map(body => body.model), ["custom-primary", "custom-fallback"]);
  for (const request of requests) {
    assert.equal(request.thinking, undefined);
    assert.equal(request.output_config, undefined);
  }
});

test("rejects truncated output even if it contains valid JSON", async t => {
  setup(t, () => ({ ...success(), stop_reason: "max_tokens" }));
  await assert.rejects(parse(), /truncated/);
});
