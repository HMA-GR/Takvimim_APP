"use strict";
const assert = require("node:assert/strict");
const test = require("node:test");
const Voice = require("../tasarim/voice-command.js");

test("Turkish voice dates use the next occurrence unless the year is explicit", () => {
  for (const message of ["16 Ocak için nöbet planla", "On altı Ocak için nöbet planla"]) {
    assert.deepEqual(Voice.parse(message, "2027-12-30"), {
      title: "nöbet", date: "2028-01-16", time: "", invalidTime: false,
    });
  }
  assert.equal(Voice.parse("16 Ocak 2027 için nöbet ekle", "2027-12-30").date, "2027-01-16");
  assert.equal(Voice.parse("29 Şubat için kontrol ekle", "2027-12-30").date, "2028-02-29");
  assert.equal(Voice.parse("31 Şubat için kontrol ekle", "2027-12-30").date, "");
});

test("voice commands read numeric and spoken times without keeping command words in the title", () => {
  assert.deepEqual(Voice.parse("Yarın saat on dört otuzda ekip toplantısı ekle", "2027-12-31"), {
    title: "ekip toplantısı", date: "2028-01-01", time: "14:30", invalidTime: false,
  });
  assert.deepEqual(Voice.parse("Lütfen 16 Ocak saat 14.30’da Nöbet planla.", "2027-12-30"), {
    title: "Nöbet", date: "2028-01-16", time: "14:30", invalidTime: false,
  });
  assert.deepEqual(Voice.parse("Bugün 9:05 kahvaltı ekle", "2027-12-30"), {
    title: "kahvaltı", date: "2027-12-30", time: "09:05", invalidTime: false,
  });
  for (const message of ["Yarın saat 25:10 toplantı ekle", "Yarın saat bilinmiyor toplantı ekle"]) {
    assert.equal(Voice.parse(message, "2027-12-30").invalidTime, true);
  }
});
