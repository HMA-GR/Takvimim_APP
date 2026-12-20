"use strict";
const https = require("node:https");
const { networkInterfaces } = require("node:os");
const { randomBytes, timingSafeEqual, X509Certificate } = require("node:crypto");
const fs = require("node:fs/promises");
const selfsigned = require("selfsigned");
const { atomicWrite } = require("./store.cjs");
const { MAX_BYTES } = require("../tasarim/calendar-data.js");

function privateAddress(address = "") {
  const match = /^(?:.*:ffff:)?(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/i.exec(address);
  if (!match || match.slice(1).some((part) => Number(part) > 255)) return false;
  const [a, b] = match.slice(1).map(Number);
  return a === 10 || (a === 172 && b >= 16 && b <= 31) || (a === 192 && b === 168);
}

function pairingAddresses() {
  return [
    ...new Set(
      Object.values(networkInterfaces())
        .flat()
        .filter((entry) => !entry.internal && entry.family === "IPv4" && privateAddress(entry.address))
        .map((entry) => entry.address),
    ),
  ];
}

async function identity(file) {
  try {
    return JSON.parse(await fs.readFile(file, "utf8"));
  } catch (error) {
    if (error.code !== "ENOENT") throw error;
  }
  const notAfterDate = new Date();
  notAfterDate.setFullYear(notAfterDate.getFullYear() + 10);
  const { private: key, cert } = await selfsigned.generate([{ name: "commonName", value: "Takvimim Yerel Ağ" }], {
    algorithm: "sha256",
    keySize: 2048,
    notBeforeDate: new Date(Date.now() - 24 * 60 * 60 * 1000),
    notAfterDate,
    extensions: [{ name: "basicConstraints", cA: false }],
  });
  const saved = { key, cert, token: randomBytes(32).toString("hex") };
  await atomicWrite(file, JSON.stringify(saved));
  return saved;
}

function send(response, status, data) {
  response.writeHead(status, { "Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store" });
  response.end(JSON.stringify(data));
}

async function readBody(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > MAX_BYTES + 1024) throw new Error("İstek çok büyük.");
    chunks.push(chunk);
  }
  return JSON.parse(Buffer.concat(chunks).toString("utf8"));
}

async function startLan({ file, store, onChange, port = 39617, allowLoopback = false }) {
  const { key, cert, token } = await identity(file);
  const fingerprint = new X509Certificate(cert).fingerprint256.replaceAll(":", "").toLowerCase();
  const auth = Buffer.from("Bearer " + token);
  const server = https.createServer({ key, cert, minVersion: "TLSv1.2" }, async (request, response) => {
    const proposed = Buffer.from(request.headers.authorization ?? "");
    const address = request.socket.remoteAddress;
    if (
      (!privateAddress(address) && !(allowLoopback && address === "127.0.0.1")) ||
      proposed.length !== auth.length ||
      !timingSafeEqual(proposed, auth)
    ) {
      send(response, 403, { error: "Bu cihaz eşleştirilmemiş." });
      return;
    }
    try {
      if (request.method === "GET" && request.url === "/snapshot") {
        const { calendar, revision } = await store.load();
        send(response, 200, { calendar, revision });
        return;
      }
      if (request.method === "POST" && request.url === "/apply") {
        const body = await readBody(request);
        const result = await store.save(body.revision, body.calendar);
        if (result.conflict) {
          send(response, 409, { error: "Windows takvimi değişti. Eşitlemeyi tekrar başlat." });
          return;
        }
        onChange(result);
        send(response, 200, { revision: result.revision });
        return;
      }
      send(response, 404, { error: "Eşitleme isteği tanınamadı." });
    } catch (error) {
      if (!response.destroyed) send(response, 400, { error: error.message });
    }
  });
  server.requestTimeout = 15000;
  server.headersTimeout = 8000;
  server.maxConnections = 8;
  await new Promise((resolve, reject) => {
    server.once("error", reject);
    server.listen(port, allowLoopback ? "127.0.0.1" : "0.0.0.0", resolve);
  });
  return {
    close: () => new Promise((resolve) => server.close(resolve)),
    codes: (addresses = pairingAddresses()) =>
      addresses.map((address) => ({
        address,
        code: Buffer.from(
          JSON.stringify({ version: 1, address, port: server.address().port, fingerprint, token }),
        ).toString("base64url"),
      })),
  };
}

module.exports = { startLan, privateAddress };
