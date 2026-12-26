(function (root, factory) {
  if (typeof module === "object") module.exports = factory();
  else root.CalendarData = factory();
})(globalThis, function () {
  "use strict";

  const COLLECTIONS = ["types", "records", "routines"];
  const TONES = Object.freeze({
    mint: "Yeşil",
    purple: "Mor",
    blue: "Mavi",
    peach: "Şeftali",
    sun: "Sarı",
    red: "Kırmızı",
    orange: "Turuncu",
    rose: "Pembe",
    berry: "Böğürtlen",
    indigo: "Lacivert",
    sky: "Gök mavisi",
    teal: "Turkuaz",
    olive: "Zeytin",
    slate: "Arduvaz",
  });
  const REMINDERS = new Set(["", "0", "15", "30", "60"]);
  const ID = /^[a-zA-Z0-9_-]{1,80}$/;
  const DATE = /^\d{4}-\d{2}-\d{2}$/;
  const TIME = /^(?:[01]\d|2[0-3]):[0-5]\d$/;
  const MAX_BYTES = 8 * 1024 * 1024;

  function requireValue(condition) {
    if (!condition) throw new Error("Takvim dosyası geçersiz veya bu sürümle uyumlu değil.");
  }

  function object(value) {
    return value !== null && typeof value === "object" && !Array.isArray(value);
  }

  function text(value, max, required = false) {
    requireValue(typeof value === "string" && value.length <= max && (!required || value.trim().length));
    return value;
  }

  function date(value) {
    requireValue(typeof value === "string" && DATE.test(value));
    const parsed = new Date(value + "T00:00:00Z");
    requireValue(Number.isFinite(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value);
    return value;
  }

  function time(value, optional = false) {
    requireValue(typeof value === "string" && (TIME.test(value) || (optional && value === "")));
    return value;
  }

  function instant(value) {
    const parsed = new Date(value);
    requireValue((typeof value === "string" || value instanceof Date) && Number.isFinite(parsed.getTime()));
    return parsed.toISOString();
  }

  function annualDate(year, { month, ordinal, weekday }) {
    const result = new Date(0);
    if (ordinal === -1) {
      result.setUTCFullYear(year, month, 0);
      if (weekday !== null) result.setUTCDate(result.getUTCDate() - (result.getUTCDay() - weekday + 7) % 7);
    } else {
      result.setUTCFullYear(year, month - 1, 1);
      const day = weekday === null ? ordinal : 1 + (weekday - result.getUTCDay() + 7) % 7 + 7 * (ordinal - 1);
      result.setUTCDate(day);
    }
    return result;
  }

  function gmtOffset(value) {
    requireValue(Number.isInteger(value) && value % 15 === 0 && value >= -720 && value <= 840);
    return value;
  }

  function normalizeItem(collection, value) {
    requireValue(
      object(value) && typeof value.id === "string" && ID.test(value.id) && Object.hasOwn(TONES, value.tone),
    );
    const item = { id: value.id, title: text(value.title, 80, true), tone: value.tone };
    item.location = text(value.location ?? "", 160);
    if (collection === "types" || collection === "routines") {
      item.time = time(value.time);
      requireValue(Number.isSafeInteger(value.minutes) && value.minutes >= 1 && value.minutes <= 43200);
      item.minutes = value.minutes;
    }
    if (collection === "routines") {
      item.date = date(value.date);
      const end = new Date(item.date + "T00:00:00Z");
      end.setUTCDate(end.getUTCDate() + value.days - 1);
      requireValue(
        Number.isSafeInteger(value.days) &&
          value.days >= 1 &&
          Number.isFinite(end.getTime()) &&
          end.getUTCFullYear() <= 9999,
      );
      item.days = value.days;
      item.routineReminder = time(value.routineReminder ?? "", true);
      item.note = text(value.note ?? "", 500);
      return item;
    }
    if (collection === "records") {
      requireValue(["event", "holiday", "important"].includes(value.kind));
      item.kind = value.kind;
      item.note = text(value.note ?? "", 500);
      if (value.kind !== "event") {
        item.date = date(value.date);
        item.repeat = value.repeat === true;
        item.remindTime = time(value.remindTime ?? "", true);
        if (value.dateRule != null) {
          requireValue(item.kind === "important" && item.repeat && object(value.dateRule));
          const { month, ordinal, weekday } = value.dateRule;
          requireValue(Number.isInteger(month) && month >= 1 && month <= 12 &&
            [-1, 1, 2, 3, 4].includes(ordinal) &&
            (weekday === null || Number.isInteger(weekday) && weekday >= 0 && weekday <= 6));
          item.dateRule = { month, ordinal, weekday };
          requireValue(annualDate(Number(item.date.slice(0, 4)), item.dateRule).toISOString().slice(0, 10) === item.date);
        }
        if (value.remindDate != null) {
          requireValue(item.kind === "important" && item.remindTime !== "");
          item.remindDate = date(value.remindDate);
          requireValue(item.remindDate <= item.date);
          item.remindGmtOffset = gmtOffset(value.remindGmtOffset);
        }
        if (value.importantReminders != null) {
          requireValue(item.kind === "important" && !item.remindTime && !item.remindDate &&
            Array.isArray(value.importantReminders) && value.importantReminders.length > 1);
          const reminders = new Map();
          for (const reminder of value.importantReminders) {
            requireValue(object(reminder));
            const day = date(reminder.date);
            const hour = time(reminder.time);
            requireValue(day <= item.date);
            reminders.set(day + "T" + hour, { date: day, time: hour });
          }
          requireValue(reminders.size === value.importantReminders.length);
          item.importantReminders = [...reminders.keys()].sort().map((key) => reminders.get(key));
          item.remindGmtOffset = gmtOffset(value.remindGmtOffset);
        }
        return item;
      }
      item.start = instant(value.start);
      item.end = instant(value.end);
      const span = Date.parse(item.end) - Date.parse(item.start);
      requireValue(span > 0 && span <= 43200 * 60000);
      if (value.gmtOffset != null) {
        item.gmtOffset = gmtOffset(value.gmtOffset);
      }
      if (value.reminderAt != null) {
        item.reminderAt = instant(value.reminderAt);
        requireValue(Date.parse(item.reminderAt) <= Date.parse(item.start));
      }
      if (value.remindersAt != null) {
        requireValue(Array.isArray(value.remindersAt) && value.remindersAt.length > 1 && !item.reminderAt);
        item.remindersAt = value.remindersAt.map(instant).sort();
        requireValue(new Set(item.remindersAt).size === item.remindersAt.length &&
          item.remindersAt.every((when) => Date.parse(when) <= Date.parse(item.start)));
      }
    }
    item.reminder = value.reminder ?? "";
    requireValue(
      REMINDERS.has(item.reminder) || (collection === "types" && typeof item.reminder === "string" &&
        /^(0|[1-9]\d*)$/.test(item.reminder) && Number(item.reminder) <= Number.MAX_SAFE_INTEGER / 60000),
    );
    item.atEnd = value.atEnd === true;
    if (collection === "records" && value.completed === true) item.completed = true;
    return item;
  }

  function empty(version = 1) {
    return { format: "takvimim", version, types: [], records: [], routines: [] };
  }

  function validate(input) {
    requireValue(object(input) && input.format === "takvimim" && [1, 2, 3, 4, 5, 6, 7].includes(input.version));
    const result = empty(input.version);
    for (const collection of COLLECTIONS) {
      requireValue(Array.isArray(input[collection]));
      const ids = new Set();
      for (const entry of input[collection]) {
        requireValue(
          object(entry) &&
            typeof entry.id === "string" &&
            ID.test(entry.id) &&
            !ids.has(entry.id) &&
            object(entry.clock),
        );
        const revisions = Object.entries(entry.clock);
        requireValue(
          revisions.length > 0 &&
            revisions.every(([replica, counter]) => ID.test(replica) && Number.isSafeInteger(counter) && counter > 0),
        );
        const value = entry.value === null ? null : normalizeItem(collection, entry.value);
        requireValue(value === null || value.id === entry.id);
        if (value?.importantReminders) result.version = 7;
        if (value?.dateRule || value?.remindDate) result.version = Math.max(result.version, 6);
        if (value?.gmtOffset != null) result.version = Math.max(result.version, 5);
        if (value?.remindersAt) result.version = Math.max(result.version, 4);
        if (value?.completed) result.version = Math.max(result.version, 3);
        if (value?.reminderAt || (collection === "types" && value && !REMINDERS.has(value.reminder))) {
          result.version = Math.max(result.version, 2);
        }
        result[collection].push({ id: entry.id, clock: Object.fromEntries(revisions), value });
        ids.add(entry.id);
      }
    }
    return result;
  }

  function values(calendar, collection) {
    return calendar[collection].flatMap((entry) => (entry.value === null ? [] : [entry.value]));
  }

  function same(first, second) {
    return JSON.stringify(first) === JSON.stringify(second);
  }

  function joinClock(first, second) {
    const ids = new Set([...Object.keys(first), ...Object.keys(second)]);
    return Object.fromEntries(
      [...ids].map((id) => [
        id,
        Math.max(Object.hasOwn(first, id) ? first[id] : 0, Object.hasOwn(second, id) ? second[id] : 0),
      ]),
    );
  }

  function bump(clock, replica) {
    const next = { ...clock, [replica]: (Object.hasOwn(clock, replica) ? clock[replica] : 0) + 1 };
    requireValue(Number.isSafeInteger(next[replica]));
    return next;
  }

  function applyChanges(previous, lists, replica) {
    const hasCustomReminder = lists.records.some((record) => record.reminderAt != null) ||
      lists.types.some((type) => !REMINDERS.has(type.reminder ?? ""));
    const hasCompletedEvent = lists.records.some((record) => record.completed);
    const hasMultipleReminders = lists.records.some((record) => record.remindersAt != null);
    const hasEventZone = lists.records.some((record) => record.gmtOffset != null);
    const hasImportantDayDetails = lists.records.some((record) => record.dateRule != null || record.remindDate != null);
    const hasImportantReminders = lists.records.some((record) => record.importantReminders != null);
    const version = hasImportantReminders ? 7 : hasImportantDayDetails ? 6 :
      hasEventZone ? 5 : hasMultipleReminders ? 4 : hasCompletedEvent ? 3 : hasCustomReminder ? 2 : 1;
    const updated = empty(Math.max(previous.version, version));
    for (const collection of COLLECTIONS) {
      const old = new Map(previous[collection].map((entry) => [entry.id, entry]));
      const next = new Map(lists[collection].map((item) => [item.id, normalizeItem(collection, item)]));
      for (const id of new Set([...old.keys(), ...next.keys()])) {
        const before = old.get(id);
        const value = next.get(id) ?? null;
        updated[collection].push(
          before && same(value, before.value) ? before : { id, value, clock: bump(before?.clock ?? {}, replica) },
        );
      }
    }
    return updated;
  }

  function dominates(first, second) {
    let greater = false;
    for (const [id, value] of Object.entries(joinClock(first, second))) {
      const a = Object.hasOwn(first, id) ? first[id] : 0;
      const b = Object.hasOwn(second, id) ? second[id] : 0;
      if (a < value) return false;
      greater ||= a > b;
    }
    return greater;
  }

  function merge(local, remote, replica, choices = new Map(), replace = false) {
    const calendar = empty(Math.max(local.version, remote.version));
    const conflicts = [];
    for (const collection of COLLECTIONS) {
      const left = new Map(local[collection].map((entry) => [entry.id, entry]));
      const right = new Map(remote[collection].map((entry) => [entry.id, entry]));
      for (const id of new Set([...left.keys(), ...right.keys()])) {
        const here = left.get(id);
        const there = right.get(id);
        if (replace) {
          const value = there?.value ?? null;
          const united = joinClock(here?.clock ?? {}, there?.clock ?? {});
          calendar[collection].push({
            id,
            value,
            clock: same(here?.value, value) && same(there?.value, value) ? united : bump(united, replica),
          });
        } else if (!here || !there) {
          calendar[collection].push(here ?? there);
        } else if (same(here.value, there.value)) {
          calendar[collection].push({ ...here, clock: joinClock(here.clock, there.clock) });
        } else if (dominates(here.clock, there.clock)) {
          calendar[collection].push(here);
        } else if (dominates(there.clock, here.clock)) {
          calendar[collection].push(there);
        } else {
          const key = collection + ":" + id;
          if (choices.has(key)) {
            calendar[collection].push({
              id,
              clock: bump(joinClock(here.clock, there.clock), replica),
              value: choices.get(key) === "local" ? here.value : there.value,
            });
          } else {
            conflicts.push({ key, collection, id, local: here.value, remote: there.value });
          }
        }
      }
    }
    return { calendar, conflicts };
  }

  function parse(text) {
    requireValue(typeof text === "string" && new TextEncoder().encode(text).length <= MAX_BYTES);
    return validate(JSON.parse(text.replace(/^\uFEFF/, "")));
  }

  return { COLLECTIONS, MAX_BYTES, TONES, empty, validate, parse, values, applyChanges, merge, annualDate, ID };
});
