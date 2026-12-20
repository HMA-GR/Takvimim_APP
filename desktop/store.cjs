"use strict";
const fs = require("node:fs/promises");
const { createHash, randomUUID } = require("node:crypto");
const Data = require("../tasarim/calendar-data.js");

function revision(calendar) {
  return createHash("sha256").update(JSON.stringify(calendar)).digest("hex");
}

async function atomicWrite(file, contents) {
  const temporary = file + "." + randomUUID() + ".tmp";
  try {
    await fs.writeFile(temporary, contents, { mode: 0o600, flag: "wx", flush: true });
    await fs.rename(temporary, file);
  } finally {
    await fs.rm(temporary, { force: true });
  }
}

function openStore(file) {
  let pending = Promise.resolve();
  let state;

  function transact(operation) {
    const current = pending.then(operation);
    pending = current.catch(() => {});
    return current;
  }

  async function load() {
    if (state) return state;
    try {
      const stat = await fs.stat(file);
      if (stat.size > Data.MAX_BYTES + 1024) throw new Error("Takvim dosyası çok büyük.");
      const saved = JSON.parse(await fs.readFile(file, "utf8"));
      if (typeof saved.replica !== "string" || !Data.ID.test(saved.replica)) throw new Error("Cihaz kimliği geçersiz.");
      state = { replica: saved.replica, calendar: Data.validate(saved.calendar) };
    } catch (error) {
      if (error.code !== "ENOENT") throw error;
      const initial = { replica: randomUUID(), calendar: Data.empty() };
      await atomicWrite(file, JSON.stringify(initial));
      state = initial;
    }
    return state;
  }

  async function snapshot() {
    const current = await load();
    return { ...current, revision: revision(current.calendar) };
  }

  return {
    load: () => transact(snapshot),
    save: (expected, calendar) =>
      transact(async () => {
        const current = await snapshot();
        if (expected !== current.revision) return { conflict: true, ...current };
        const next = { replica: current.replica, calendar: Data.validate(calendar) };
        const contents = JSON.stringify(next);
        if (Buffer.byteLength(contents) > Data.MAX_BYTES) throw new Error("Takvim dosyası çok büyük.");
        await atomicWrite(file, contents);
        state = next;
        return { ...next, revision: revision(next.calendar) };
      }),
  };
}

module.exports = { openStore, atomicWrite };
