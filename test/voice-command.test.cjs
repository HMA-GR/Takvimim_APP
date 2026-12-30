"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const Voice = require("../tasarim/voice-command.js");

function eventFields(command, today) {
  const { title, date, time, invalidTime } = Voice.parse(command, today);
  return { title, date, time, invalidTime };
}

test("Turkish voice dates use the next occurrence unless the year is explicit", () => {
  for (const message of ["16 Ocak için nöbet planla", "On altı Ocak için nöbet planla"]) {
    assert.deepEqual(eventFields(message, "2027-12-30"), {
      title: "nöbet", date: "2028-01-16", time: "", invalidTime: false,
    });
  }
  assert.equal(Voice.parse("16 Ocak 2027 için nöbet ekle", "2027-12-30").date, "2027-01-16");
  assert.equal(Voice.parse("29 Şubat için kontrol ekle", "2027-12-30").date, "2028-02-29");
  assert.equal(Voice.parse("31 Şubat için kontrol ekle", "2027-12-30").date, "");
});

test("voice commands read numeric and spoken times without keeping command words in the title", () => {
  assert.deepEqual(eventFields("Yarın saat on dört otuzda ekip toplantısı ekle", "2027-12-31"), {
    title: "ekip toplantısı", date: "2028-01-01", time: "14:30", invalidTime: false,
  });
  assert.deepEqual(eventFields("Lütfen 16 Ocak saat 14.30’da Nöbet planla.", "2027-12-30"), {
    title: "Nöbet", date: "2028-01-16", time: "14:30", invalidTime: false,
  });
  assert.deepEqual(eventFields("Bugün 9:05 kahvaltı ekle", "2027-12-30"), {
    title: "kahvaltı", date: "2027-12-30", time: "09:05", invalidTime: false,
  });
  for (const message of ["Yarın saat 25:10 toplantı ekle", "Yarın saat bilinmiyor toplantı ekle"]) {
    assert.equal(Voice.parse(message, "2027-12-30").invalidTime, true);
  }
});

test("voice commands accept weekday, month-first, numeric and accent-free variants", () => {
  assert.deepEqual(eventFields("Gelecek cuma aksam sekiz bucukta toplantı ekle", "2027-12-30"), {
    title: "toplantı", date: "2028-01-07", time: "20:30", invalidTime: false,
  });
  assert.equal(Voice.parse("Ocak ayının 16’sı için nöbet planla", "2027-12-30").date, "2028-01-16");
  assert.equal(Voice.parse("29.02.2028 saat 11:30 kontrol ekle", "2027-12-30").date, "2028-02-29");
  assert.equal(Voice.parse("16/01 nöbet ekle", "2027-12-30").date, "2028-01-16");
});

test("voice commands distinguish notification times, the end option and ambiguous requests", () => {
  const relative = Voice.parse("Yarın saat 9 toplantı ekle, 15 ve 30 dakika önce bildir, bitince bana haber ver", "2027-12-30");
  assert.deepEqual(relative.reminders, [{ minutes: 15 }, { minutes: 30 }]);
  assert.equal(relative.atEnd, true);
  assert.equal(relative.unclear, false);
  assert.equal(relative.title, "toplantı");

  const dated = Voice.parse("16 Ocak saat 9 nöbet planla, 15 Ocak saat 18:00 hatırlat", "2027-12-30");
  assert.equal(dated.date, "2028-01-16");
  assert.deepEqual(dated.reminders, [{ date: "2028-01-15", time: "18:00" }]);

  const compound = Voice.parse("Yarın 09:00 toplantı ekle, 1 saat 15 dakika önce hatırlat, bitişte bildirme", "2027-12-30");
  assert.deepEqual(compound.reminders, [{ minutes: 75 }]);
  assert.equal(compound.atEnd, false);
  assert.equal(compound.unclear, false);
  assert.deepEqual(Voice.parse("Yarın 09:00 toplantı ekle, başlayınca bildir", "2027-12-30").reminders, [{ minutes: 0 }]);
  assert.equal(Voice.parse("Yarın 09:00 toplantı ekle, bildirim istemiyorum", "2027-12-30").notificationsDisabled, true);
  assert.equal(Voice.parse("Yarın 09:00 toplantı ekle, bir ara hatırlat", "2027-12-30").unclear, true);
  assert.equal(Voice.parse("Yarın 09:00 toplantı ekle, bitince bildir, bildirim istemiyorum", "2027-12-30").unclear, true);
});
