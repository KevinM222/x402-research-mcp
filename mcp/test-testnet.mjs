// Testnet opt-in: X402_NETWORK=eip155:84532 still works (separate process so env is clean). Local mock, throwaway key, nothing broadcast.
import http from "node:http"; import assert from "node:assert";
import { generatePrivateKey } from "viem/accounts";
const TREASURY = "0xa26f179e42836bc4ae0cea997fdfc9602d5b8147";
let offer, sig = null;
const sep = () => ({ scheme: "exact", network: "eip155:84532", amount: "3000", asset: "0x036CbD53842c5426634e7929541eC2318f3dCF7e", payTo: TREASURY, maxTimeoutSeconds: 60, extra: { name: "USDC", version: "2" } });
const srv = http.createServer((q, r) => {
  sig = q.headers["payment-signature"] || null;
  if (sig) { r.writeHead(200, { "content-type": "application/json", "payment-response": Buffer.from('{"success":true}').toString("base64") }); return r.end('{"ok":1}'); }
  r.writeHead(402, { "payment-required": Buffer.from(JSON.stringify({ x402Version: 2, resource: { url: "x" }, accepts: [offer] })).toString("base64") }); r.end("{}");
}).listen(0);
await new Promise((ok) => srv.on("listening", ok));
for (const k of ["X402_PREVIEW", "X402_SESSION_CAP_USDC", "X402_MAX_PRICE_USDC"]) delete process.env[k];
Object.assign(process.env, { X402_NETWORK: "eip155:84532", X402_RESEARCH_URL: `http://127.0.0.1:${srv.address().port}`, X402_BUYER_PRIVATE_KEY: generatePrivateKey() });
const m = await import("./server.mjs");
assert.equal(m.NETWORK, "eip155:84532"); assert.equal(m.MAINNET, false); assert.equal(m.SESSION_CAP, 500000); assert.equal(m.MAX_PRICE, 100000);
offer = sep(); let r = await m.callPaid("signal", "/s"); assert.ok(r.paid); assert.ok(sig);
m._resetSession(); offer = { ...sep(), network: "eip155:8453", asset: "0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913" }; sig = null;
r = await m.callPaid("signal", "/s"); assert.equal(r.refused, "wrongNetwork"); assert.equal(sig, null);
m._resetSession(); offer = { ...sep(), payTo: "0xacfca8bc6567e7db35ad8c814756695dad1cfb30" }; sig = null;
r = await m.callPaid("signal", "/s"); assert.equal(r.refused, "payToNotAllowlisted"); assert.equal(sig, null);
srv.close(); console.log("PASS testnet opt-in (X402_NETWORK=eip155:84532 pays Sepolia offers, refuses mainnet offers and non-treasury payTo)");
