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

test("voice draft titles exclude calendar commands and conversational endings", () => {
  for (const command of [
    "Takvime yarın saat 14.30’da nöbet yaz",
    "Takvimime yarın saat 14.30’da nöbet koy",
    "Yarın saat 14.30’da nöbet takvime yaz",
    "Bana yarın saat 14.30’da nöbet yazar mısın?",
    "Yarın saat 14.30’da nöbetim var",
  ]) {
    const result = Voice.parse(command, "2027-01-10");
    assert.equal(result.title, "nöbet", command);
    assert.equal(result.date, "2027-01-11", command);
    assert.equal(result.time, "14:30", command);
    assert.equal(result.unclear, false, command);
  }
  assert.equal(Voice.parse("Yarın 14.30’da sesli alarm planla", "2027-01-10").title, "sesli alarm");
});

test("voice commands support natural reminder offsets and leave notification words out of the title", () => {
  const examples = [
    ["Yarın 14.30’a nöbet koy, yarım saat kala bana haber ver", [30]],
    ["Yarın 14.30’a nöbet koy ve yarım saat kala bana haber ver", [30]],
    ["Yarın 14.30’da nöbetim var, bana bir saat önceden bildirim gönder", [60]],
    ["Yarın 14.30’da nöbet planla, 15 dakika önce ve 30 dakika önce hatırlat", [15, 30]],
    ["Yarın 14.30’da nöbet planla, 15 dakika kala ve 1 saat 20 dakika önce bildir", [15, 80]],
    ["Yarın 14.30’da nöbetim olduğunu unutmayayım, bana 30 dakika kala haber verir misin?", [30]],
    ["Yarın 14.30’da nöbet yazar mısın? 1 buçuk saat önceden bildir", [90]],
  ];
  for (const [command, minutes] of examples) {
    const result = Voice.parse(command, "2027-01-10");
    assert.equal(result.title, "nöbet", command);
    assert.deepEqual(result.reminders, minutes.map((value) => ({ minutes: value })), command);
    assert.equal(result.reminderUnclear, false, command);
  }
});

test("unresolved notification clauses never count as a successful reminder parse", () => {
  for (const command of [
    "Yarın 14.30’da nöbet yaz, bir ara hatırlat",
    "Yarın 14.30’da nöbet koy bana uygun bir zamanda haber verir misin?",
    "Yarın 14.30’da nöbet planla, sonra beni haberdar et",
  ]) {
    const result = Voice.parse(command, "2027-01-10");
    assert.equal(result.title, "nöbet", command);
    assert.equal(result.reminderUnclear, true, command);
    assert.equal(result.unclear, true, command);
    assert.deepEqual(result.reminders, [], command);
  }
  const missing = Voice.parse("Yarın 14.30’da beni bir ara hatırlat", "2027-01-10");
  assert.equal(missing.title, "");
  assert.equal(missing.reminderUnclear, true);
});

test("calendar creation verbs and reminder creation verbs remain separate", () => {
  const variants = [
    ["Yarın 14.30’da nöbeti kur", []],
    ["Kur yarına saat 14.30 nöbet", []],
    ["Yarın 14.30’da nöbeti ayarla, 30 dakika önce alarm kur", [{ minutes: 30 }]],
    ["Yarın 14.30’da nöbet yaz, bildirimi 30 dakika önceye ayarla", [{ minutes: 30 }]],
    ["Yarın 14.30’da nöbet yaz, bildirimleri 15 ve 30 dakika önceye ayarla", [{ minutes: 15 }, { minutes: 30 }]],
    ["Yarın 14.30’da nöbet ekle, hatırlatma kur yarım saat önce", [{ minutes: 30 }]],
    ["Yarın 14.30’da nöbet ayarla, uyarıyı saat 13’e yaz", [{ date: "", time: "13:00" }]],
    ["Yarın 14.30’da nöbet kur, alarmı bugün 18:00’e ayarla", [{ date: "2027-01-10", time: "18:00" }]],
  ];
  for (const [command, reminders] of variants) {
    const result = Voice.parse(command, "2027-01-10");
    assert.equal(result.title, "nöbet", command);
    assert.equal(result.date, "2027-01-11", command);
    assert.equal(result.time, "14:30", command);
    assert.deepEqual(result.reminders, reminders, command);
    assert.equal(result.unclear, false, command);
  }
  const finish = Voice.parse("Yarın 14.30’da nöbet ekle, bildirimi bitince ayarla", "2027-01-10");
  assert.equal(finish.title, "nöbet");
  assert.equal(finish.atEnd, true);
  assert.equal(finish.reminderUnclear, false);
});
