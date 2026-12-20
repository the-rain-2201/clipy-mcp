#!/usr/bin/env node
// wait_for_artifacts and download_recording driven over stdio against a mock
// Clipy API: the wait must not overrun timeoutSeconds, and a download that
// breaks mid-stream must not leave a truncated file behind.

import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { existsSync, mkdtempSync } from "node:fs";
import { createServer } from "node:http";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const entry = fileURLToPath(new URL("../dist/index.js", import.meta.url));
const dir = mkdtempSync(join(tmpdir(), "clipy-mcp-read-"));

const calls = [];
let apiUrl = "";
const api = createServer((req, res) => {
  calls.push({ method: req.method, url: req.url });
  const send = (status, body) => res.writeHead(status, { "content-type": "application/json" }).end(JSON.stringify(body));
  const path = req.url.split("?")[0];
  if (path === "/api/v1/recordings/rec-1/transcript") return send(200, { status: "processing", stage: "transcribing" });
  if (path === "/api/v1/recordings/rec-1") {
    return send(200, { recording: { status: "ready", videoUrl: `${apiUrl}/cdn/rec-1.mp4` } });
  }
  if (path === "/cdn/rec-1.mp4") {
    // Promise 1000 bytes, send 100, then drop the connection.
    res.writeHead(200, { "content-type": "video/mp4", "content-length": "1000" });
    res.write(Buffer.alloc(100));
    setTimeout(() => res.socket.destroy(), 50);
    return;
  }
  send(404, { error: `unexpected ${req.method} ${req.url}` });
});
await new Promise((resolve) => api.listen(0, "127.0.0.1", resolve));
apiUrl = `http://127.0.0.1:${api.address().port}`;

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

  // wait_for_artifacts stops at timeoutSeconds instead of finishing a full 10s
  // poll nap first (55s + 10s would blow a client's 60s tool timeout).
  const started = Date.now();
  let r = await call("wait_for_artifacts", { id: "rec-1", timeoutSeconds: 5 });
  const elapsedMs = Date.now() - started;
  assert.ok(!r.isError, r.text);
  assert.equal(JSON.parse(r.text).timedOut, true);
  assert.ok(elapsedMs < 8_000, `wait_for_artifacts overran its 5s timeout: ${elapsedMs}ms`);
  // ...and it spends the time left on one last poll at the deadline.
  assert.equal(calls.filter((c) => c.url === "/api/v1/recordings/rec-1/transcript").length, 2);

  // a download that breaks mid-stream fails and removes the partial file
  const dest = join(dir, "out.mp4");
  r = await call("download_recording", { id: "rec-1", outputPath: dest });
  assert.ok(r.isError, r.text);
  assert.equal(existsSync(dest), false, "a truncated download was left on disk");

  console.log("read tools: ok");
} finally {
  child.kill();
  api.close();
}
