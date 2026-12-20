#!/usr/bin/env node
// Integration tools (list_integrations, list_integration_targets,
// send_recording_to_integration) driven over stdio against a mock Clipy API.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "clipy-mcp-integrations-"));

const calls = [];
let sendFails = false;
let sendForbidden = false;
const api = createServer(async (req, res) => {
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const raw = Buffer.concat(chunks).toString("utf8");
  calls.push({ method: req.method, url: req.url, body: raw ? JSON.parse(raw) : undefined });
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  const path = req.url.split("?")[0];
  if (path === "/api/v1/integrations") {
    return send(200, { integrations: [{ provider: "jira", connected: true }, { provider: "linear", connected: false }] });
  }
  if (path === "/api/v1/integrations/jira/targets") {
    return send(200, { targets: [{ id: "10000", name: "WEB", issueTypes: [{ id: "10004", name: "Bug" }] }] });
  }
  if (path === "/api/v1/integrations/linear/targets") return send(404, { error: "Linear is not connected" });
  if (path === "/api/v1/recordings/rec-1/send" && req.method === "POST") {
    if (sendFails) return res.writeHead(504, { "content-type": "text/html" }).end("<html>Gateway Timeout</html>");
    if (sendForbidden) return send(403, { error: "API key missing required scope(s): recordings:write" });
    return send(201, { destination: "jira", key: "WEB-12", url: "https://example.atlassian.net/browse/WEB-12" });
  }
  send(404, { error: `unexpected ${req.method} ${req.url}` });
});
await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));
const apiUrl = `http://127.0.0.1:${api.address().port}`;

const child = spawn(process.execPath, [entry], {
  env: { ...process.env, CLIPY_API_KEY: "clipy_sk_test", CLIPY_API_URL: apiUrl, HOME: dir, XDG_CONFIG_HOME: dir },
  stdio: ["pipe", "pipe", "ignore"],
});
let buffer = "";
const pending = new Map();
child.stdout.on("data", (chunk) => {
  buffer += chunk;
  let newline;
  while ((newline = buffer.indexOf("\n")) >= 0) {
    const line = buffer.slice(0, newline);
    buffer = buffer.slice(newline + 1);
    if (!line.trim()) continue;
    const message = JSON.parse(line);
    pending.get(message.id)?.(message);
  }
});
let nextId = 1;
function rpc(method, params) {
  const id = nextId++;
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", id, method, params })}\n`);
  return new Promise((resolve) => pending.set(id, resolve));
}
async function call(name, args) {
  const { result } = await rpc("tools/call", { name, arguments: args });
  return { isError: Boolean(result.isError), text: result.content[0].text };
}

try {
  await rpc("initialize", { protocolVersion: "2025-06-18", capabilities: {}, clientInfo: { name: "test", version: "1" } });
  child.stdin.write(`${JSON.stringify({ jsonrpc: "2.0", method: "notifications/initialized" })}\n`);

  // the listing tools are read-only; sending is a non-destructive write that
  // reaches outside Clipy and is not idempotent without its requestKey
  const { result: listed } = await rpc("tools/list", {});
  const byName = Object.fromEntries(listed.tools.map((tool) => [tool.name, tool]));
  for (const name of ["list_integrations", "list_integration_targets"]) {
    assert.equal(byName[name].annotations?.readOnlyHint, true, name);
  }
  const sendTool = byName.send_recording_to_integration;
  assert.equal(sendTool.annotations?.readOnlyHint, false);
  assert.equal(sendTool.annotations?.destructiveHint, false);
  assert.equal(sendTool.annotations?.idempotentHint, false);
  assert.equal(sendTool.annotations?.openWorldHint, true);
  assert.deepEqual(sendTool.inputSchema.properties.destination.enum, [
    "jira", "confluence", "linear", "monday", "asana", "clickup", "notion",
  ]);

  // list_integrations passes the connections through and says where to connect more
  let r = await call("list_integrations", {});
  assert.ok(!r.isError, r.text);
  let body = JSON.parse(r.text);
  assert.equal(body.integrations[0].provider, "jira");
  assert.equal(body.connectUrl, `${apiUrl}/settings/integrations`);

  r = await call("list_integration_targets", { destination: "jira" });
  assert.ok(!r.isError, r.text);
  assert.equal(JSON.parse(r.text).targets[0].issueTypes[0].id, "10004");
  assert.equal(calls.at(-1).url, "/api/v1/integrations/jira/targets");

  // a tool that is not connected points at list_integrations and the settings page,
  // not at a missing recording
  r = await call("list_integration_targets", { destination: "linear" });
  assert.ok(r.isError);
  assert.match(r.text, /not connected/);
  assert.match(r.text, /list_integrations/);
  assert.match(r.text, /\/settings\/integrations/);
  assert.doesNotMatch(r.text, /No recording with that id/);

  // send accepts a watch URL, sends only the fields given, and returns its requestKey
  r = await call("send_recording_to_integration", {
    id: "https://clipy.online/video/rec-1",
    destination: "jira",
    targetId: "10000",
    issueTypeId: "10004",
    title: "Checkout button does nothing",
  });
  assert.ok(!r.isError, r.text);
  body = JSON.parse(r.text);
  assert.equal(body.key, "WEB-12");
  const sent = calls.at(-1);
  assert.equal(sent.method, "POST");
  assert.equal(sent.url, "/api/v1/recordings/rec-1/send");
  assert.match(sent.body.requestKey, /^[0-9a-f-]{36}$/);
  assert.equal(body.requestKey, sent.body.requestKey);
  assert.deepEqual(sent.body, {
    destination: "jira",
    targetId: "10000",
    issueTypeId: "10004",
    title: "Checkout button does nothing",
    requestKey: sent.body.requestKey,
  });

  // a caller's requestKey is passed through unchanged, so a retry dedupes
  r = await call("send_recording_to_integration", { id: "rec-1", destination: "linear", targetId: "team-1", requestKey: "retry-key-1" });
  assert.ok(!r.isError, r.text);
  assert.deepEqual(calls.at(-1).body, { destination: "linear", targetId: "team-1", requestKey: "retry-key-1" });

  // a failed send is tried exactly once and hands back the key to retry with
  sendFails = true;
  const before = calls.length;
  r = await call("send_recording_to_integration", { id: "rec-1", destination: "jira", targetId: "10000" });
  sendFails = false;
  assert.ok(r.isError);
  assert.equal(calls.length - before, 1, "a send must never be retried automatically");
  const failedKey = calls.at(-1).body.requestKey;
  assert.ok(r.text.includes(failedKey), r.text);
  assert.match(r.text, /same requestKey/);

  // a key without recordings:write is told which scope to get
  sendForbidden = true;
  r = await call("send_recording_to_integration", { id: "rec-1", destination: "jira", targetId: "10000" });
  sendForbidden = false;
  assert.ok(r.isError);
  assert.match(r.text, /recordings:write/);
  assert.doesNotMatch(r.text, /ingest/);

  console.log("integrations: ok");
} finally {
  child.kill();
  api.close();
}
