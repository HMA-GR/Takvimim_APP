"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const https = require("node:https");
const fs = require("node:fs/promises");
const { tmpdir } = require("node:os");
const path = require("node:path");
const Data = require("../tasarim/calendar-data.js");
const { openStore } = require("../desktop/store.cjs");
const { startLan } = require("../desktop/lan.cjs");

function record(title = "Antrenman", location = "Spor salonu") {
  return {
    id: "event-id",
    kind: "event",
    title,
    tone: "mint",
    location,
    note: "",
    start: "2026-12-20T10:00:00.000Z",
    end: "2026-12-20T11:00:00.000Z",
    reminder: "15",
    atEnd: true,
  };
}
function change(previous, replica, items) {
  return Data.applyChanges(previous, { types: [], records: items, routines: [] }, replica);
}

test("multiple important-day reminders survive backup and sync alongside older records", () => {
  const earlier = { date: "2027-05-07", time: "17:30" };
  const sameDay = { date: "2027-05-09", time: "09:00" };
  const important = {
    id: "important", kind: "important", title: "Önemli Gün", tone: "sun",
    date: "2027-05-09", repeat: true, dateRule: { month: 5, ordinal: 2, weekday: 0 },
    importantReminders: [sameDay, earlier], remindGmtOffset: 180,
  };
  const older = {
    id: "older", kind: "important", title: "Tek hatırlatma", tone: "sun",
    date: "2027-06-10", remindDate: "2027-06-09", remindTime: "20:00", remindGmtOffset: 180,
  };
  const backup = Data.parse(JSON.stringify(change(Data.empty(), "phone", [important, older, { ...record(), gmtOffset: 180 }])));
  assert.equal(backup.version, 7);
  const merged = Data.merge(Data.empty(), backup, "windows").calendar;
  const [restored, previous] = Data.values(merged, "records");
  assert.deepEqual(restored.importantReminders, [earlier, sameDay]);
  assert.equal(restored.remindGmtOffset, 180);
  assert.equal(previous.remindDate, older.remindDate);
  assert.equal(previous.remindTime, older.remindTime);
  assert.throws(() => change(Data.empty(), "phone", [{ ...important, importantReminders: [sameDay, sameDay] }]));
  assert.throws(() => change(Data.empty(), "phone", [{ ...important, importantReminders: [earlier, { ...sameDay, date: "2027-05-10" }] }]));
});

test("important days calculate annual dates and keep their dated reminders in backups and sync", () => {
  const secondSunday = { month: 5, ordinal: 2, weekday: 0 };
  const lastFebruary = { month: 2, ordinal: -1, weekday: null };
  const lastMonday = { month: 2, ordinal: -1, weekday: 1 };
  const occurrence = (year, rule) => Data.annualDate(year, rule).toISOString().slice(0, 10);
  assert.equal(occurrence(2026, secondSunday), "2026-05-10");
  assert.equal(occurrence(2027, secondSunday), "2027-05-09");
  assert.equal(occurrence(2027, lastFebruary), "2027-02-28");
  assert.equal(occurrence(2028, lastFebruary), "2028-02-29");
  assert.equal(occurrence(2028, lastMonday), "2028-02-28");

  const specialDay = {
    id: "important-day", kind: "important", title: "Özel gün", tone: "sun",
    date: "2026-05-10", repeat: true, dateRule: secondSunday,
    remindDate: "2026-05-08", remindTime: "17:30", remindGmtOffset: 180,
  };
  const legacy = {
    id: "legacy-important-day", kind: "important", title: "Eski hatırlatma", tone: "sun",
    date: "2026-12-21", repeat: false, remindTime: "08:00",
  };
  const saved = change(Data.empty(), "phone", [specialDay, { ...record(), gmtOffset: 180 }, legacy]);
  const backup = Data.parse(JSON.stringify(saved));
  const merged = Data.merge(Data.empty(), backup, "windows").calendar;
  assert.deepEqual(merged, saved);
  assert.equal(Data.validate({ ...saved, version: 1 }).version, 6);
  const [restored, , old] = Data.values(merged, "records");
  assert.deepEqual(restored.dateRule, secondSunday);
  assert.equal(restored.remindDate, specialDay.remindDate);
  assert.equal(restored.remindTime, specialDay.remindTime);
  assert.equal(restored.remindGmtOffset, specialDay.remindGmtOffset);
  assert.equal(old.remindTime, legacy.remindTime);
  assert.equal(old.remindDate, undefined);
  assert.throws(() => change(Data.empty(), "phone", [{ ...specialDay, remindDate: "2026-05-11" }]));
  assert.throws(() => change(Data.empty(), "phone", [{ ...specialDay, dateRule: { ...secondSunday, ordinal: 5 } }]));
  assert.throws(() => change(Data.empty(), "phone", [{ ...specialDay, date: "2026-05-09" }]));
});

test("repeated backup imports are idempotent, and a deleted record stays deleted", () => {
  const first = change(Data.empty(), "phone", [record()]);
  const tombstone = change(first, "windows", []);
  assert.deepEqual(Data.merge(tombstone, first, "windows").calendar, tombstone);
  const backup = Data.parse(JSON.stringify(first));
  assert.deepEqual(Data.merge(first, backup, "phone").calendar, first);
});

test("concurrent edit and deletion need a choice, which then converges on both replicas", () => {
  const initial = change(Data.empty(), "phone", [record()]);
  const edited = change(initial, "phone", [record("Akşam antrenmanı")]);
  const removed = change(initial, "windows", []);
  const { conflicts } = Data.merge(edited, removed, "phone");
  assert.equal(conflicts.length, 1);
  assert.equal(conflicts[0].remote, null);
  const takeLocal = new Map([[conflicts[0].key, "local"]]);
  const merged = Data.merge(edited, removed, "phone", takeLocal);
  assert.equal(Data.values(merged.calendar, "records")[0].title, "Akşam antrenmanı");
  const reply = Data.merge(removed, merged.calendar, "windows");
  assert.equal(reply.conflicts.length, 0);
  assert.deepEqual(reply.calendar, merged.calendar);
});

test("backup replacement records deletions and validates dates before applying", () => {
  const local = change(Data.empty(), "phone", [record()]);
  const replacement = Data.merge(local, Data.empty(), "phone", new Map(), true).calendar;
  assert.equal(replacement.records[0].value, null);
  assert.throws(() => Data.parse('{"format":"takvimim","version":9}'), /uyumlu değil/);
  const invalid = change(Data.empty(), "phone", [record()]);
  invalid.records[0].value.end = "2026-12-01T00:00:00.000Z";
  assert.throws(() => Data.validate(invalid), /geçersiz/);
});

test("dated reminders survive backups and merges while old relative reminders stay readable", () => {
  const legacy = change(Data.empty(), "phone", [record()]);
  assert.equal(Data.values(Data.parse(JSON.stringify(legacy)), "records")[0].reminder, "15");

  const custom = { ...record(), reminder: "", reminderAt: "2026-12-17T06:25:00.000Z" };
  const edited = change(legacy, "phone", [custom]);
  const backup = Data.parse(JSON.stringify(edited));
  assert.equal(backup.version, 2);
  const restored = Data.merge(legacy, backup, "windows").calendar;
  assert.equal(restored.version, 2);
  assert.deepEqual(Data.values(restored, "records")[0], custom);
  assert.throws(
    () => change(edited, "phone", [{ ...custom, reminderAt: "2026-12-21T06:25:00.000Z" }]),
    /geçersiz/,
  );
  const type = { id: "type-id", title: "Ders", tone: "mint", time: "09:00", minutes: 60, reminder: "2903" };
  const withType = Data.applyChanges(legacy, { types: [type], records: [record()], routines: [] }, "phone");
  assert.equal(withType.version, 2);
  assert.equal(Data.values(Data.validate(withType), "types")[0].reminder, type.reminder);
});

test("event completion survives backup, sync and a later edit without losing the chosen tone", () => {
  const legacy = change(Data.empty(), "phone", [record()]);
  const completed = change(legacy, "phone", [{ ...record(), completed: true }]);
  assert.equal(completed.version, 3);
  const merged = Data.merge(legacy, Data.parse(JSON.stringify(completed)), "windows").calendar;
  const event = Data.values(merged, "records")[0];
  assert.equal(event.completed, true);
  assert.equal(event.tone, "mint");
  const edited = change(merged, "windows", [{ ...event, tone: "purple" }]);
  assert.equal(Data.values(Data.validate(edited), "records")[0].completed, true);
  assert.equal(edited.version, 3);
});

test("multiple before-event reminders round-trip independently of the end notification", () => {
  const legacy = change(Data.empty(), "phone", [record()]);
  const times = ["2026-12-19T18:00:00.000Z", "2026-12-20T09:45:00.000Z"];
  const input = { ...record(), completed: true, reminder: "", remindersAt: [...times].reverse() };
  const backup = Data.parse(JSON.stringify(change(legacy, "phone", [input])));
  const merged = Data.merge(legacy, backup, "windows").calendar;
  assert.equal(merged.version, 4);
  assert.deepEqual(Data.values(merged, "records")[0].remindersAt, times);
  assert.equal(Data.values(merged, "records")[0].atEnd, true);
  const single = change(merged, "windows", [{ ...record(), reminderAt: times[0] }]);
  assert.equal(single.version, 4);
  assert.throws(() => change(merged, "phone", [{ ...input, remindersAt: [times[0], times[0]] }]), /geçersiz/);
  assert.throws(() => change(merged, "phone", [{ ...input, remindersAt: [times[0], "2026-12-20T10:01:00Z"] }]), /geçersiz/);
});

test("fixed event GMT survives backup and merge without changing the saved instant", () => {
  const legacy = change(Data.empty(), "phone", [record()]);
  const withZone = change(legacy, "phone", [{ ...record(), gmtOffset: 0 }]);
  const backup = Data.parse(JSON.stringify(withZone));
  const merged = Data.merge(legacy, backup, "windows").calendar;
  assert.equal(merged.version, 5);
  assert.equal(Data.values(merged, "records")[0].gmtOffset, 0);
  assert.equal(Data.values(merged, "records")[0].start, record().start);
  assert.throws(() => change(legacy, "phone", [{ ...record(), gmtOffset: -735 }]), /geçersiz/);
});

test("TLS pairing rejects another key, and stale revisions cannot overwrite a newer file", async (t) => {
  const root = await fs.mkdtemp(path.join(tmpdir(), "takvimim-test-"));
  t.after(() => fs.rm(root, { recursive: true, force: true }));
  const file = path.join(root, "takvimim.json");
  const identity = path.join(root, "tls.json");
  const store = openStore(file);
  const observed = [];
  const lan = await startLan({
    file: identity,
    store,
    onChange: (value) => observed.push(value),
    port: 0,
    allowLoopback: true,
  });
  t.after(() => lan.close());
  const pairing = JSON.parse(Buffer.from(lan.codes(["127.0.0.1"])[0].code, "base64url"));
  const { cert } = JSON.parse(await fs.readFile(identity, "utf8"));

  function request(route, token, payload) {
    return new Promise((resolve, reject) => {
      const req = https.request(
        {
          host: "127.0.0.1",
          port: pairing.port,
          path: route,
          method: payload ? "POST" : "GET",
          ca: cert,
          checkServerIdentity: (_host, peer) =>
            peer.fingerprint256.replaceAll(":", "").toLowerCase() === pairing.fingerprint
              ? undefined
              : new Error("Unexpected certificate"),
          headers: { Authorization: "Bearer " + token },
        },
        (response) => {
          let body = "";
          response
            .setEncoding("utf8")
            .on("data", (chunk) => {
              body += chunk;
            })
            .on("end", () => resolve({ status: response.statusCode, payload: JSON.parse(body) }));
        },
      );
      req.on("error", reject);
      req.end(payload ? JSON.stringify(payload) : undefined);
    });
  }

  assert.equal((await request("/snapshot", "0".repeat(64))).status, 403);
  const first = (await request("/snapshot", pairing.token)).payload;
  const updated = change(first.calendar, "phone", [record()]);
  assert.equal((await request("/apply", pairing.token, { revision: first.revision, calendar: updated })).status, 200);
  assert.equal(
    (await request("/apply", pairing.token, { revision: first.revision, calendar: Data.empty() })).status,
    409,
  );
  assert.equal(observed.length, 1);
  const reopened = await openStore(file).load();
  assert.deepEqual(reopened.calendar, updated);
  assert.equal(Object.hasOwn((await request("/snapshot", pairing.token)).payload, "replica"), false);
});
