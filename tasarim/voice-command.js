(function (root, factory) {
  if (typeof module === "object") module.exports = factory();
  else root.TakvimVoice = factory();
})(globalThis, function () {
  "use strict";

  const months = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
  const units = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
  const tens = ["", "on", "yirmi", "otuz", "kırk", "elli"];
  const words = new Map(Array.from({ length: 60 }, (_, value) => [
    value < 10 ? units[value] : tens[Math.floor(value / 10)] + (value % 10 ? " " + units[value % 10] : ""),
    value,
  ]));
  const number = "(?:\\d{1,2}|" + [...words.keys()].sort((a, b) => b.length - a.length).join("|") + ")";
  const left = "(?<![\\p{L}\\p{N}])";
  const right = "(?![\\p{L}\\p{N}])";
  const suffix = "(?:['’]?(?:ta|te|da|de|a|e))?";
  const connector = "(?:\\s+için" + right + ")?";
  const calendarDate = new RegExp(left + "(" + number + ")\\s+(" + months.join("|") +
    "|ocağ|aralığ)(?:\\s+(\\d{4}))?" + suffix + right + connector, "u");
  const relativeDate = new RegExp(left + "(bugün(?:e)?|yarın(?:a)?|öbür gün(?:e)?)" + right + connector, "u");
  const clock = new RegExp(left + "(?:saat\\s+(" + number + ")(?:\\s*[:.]\\s*(" + number + ")|\\s+(" +
    number + "))?|(\\d{1,2})\\s*[:.]\\s*(\\d{2}))" + suffix + right + connector, "u");

  function asNumber(text) {
    return words.has(text) ? words.get(text) : Number(text);
  }

  function dateFor(match, today) {
    const day = asNumber(match[1]);
    const month = months.indexOf(({ ocağ: "ocak", aralığ: "aralık" })[match[2]] ?? match[2]);
    const firstYear = match[3] ? Number(match[3]) : today.getUTCFullYear();
    const lastYear = match[3] ? firstYear : Math.min(9999, firstYear + 8);
    for (let year = firstYear; year <= lastYear; year++) {
      const candidate = new Date(0);
      candidate.setUTCFullYear(year, month, day);
      if (candidate.getUTCMonth() === month && candidate.getUTCDate() === day && (match[3] || candidate >= today)) {
        return candidate.toISOString().slice(0, 10);
      }
    }
    return "";
  }

  function parse(transcript, todayKey) {
    const text = transcript.normalize("NFC").trim().replace(/\s+/gu, " ");
    const today = new Date(todayKey + "T00:00:00Z");
    let remaining = text;
    const lower = () => remaining.toLocaleLowerCase("tr-TR");
    function remove(match) {
      remaining = remaining.slice(0, match.index) + " " + remaining.slice(match.index + match[0].length);
    }

    let date = "";
    const absolute = calendarDate.exec(lower());
    const relative = !absolute && relativeDate.exec(lower());
    if (absolute) {
      date = dateFor(absolute, today);
      remove(absolute);
    } else if (relative) {
      today.setUTCDate(today.getUTCDate() + (relative[1].startsWith("yarın") ? 1 : relative[1].startsWith("öbür") ? 2 : 0));
      date = today.toISOString().slice(0, 10);
      remove(relative);
    }

    let time = "";
    const hourMatch = clock.exec(lower());
    if (hourMatch) {
      const hour = asNumber(hourMatch[1] ?? hourMatch[4]);
      const minute = asNumber(hourMatch[2] ?? hourMatch[3] ?? hourMatch[5] ?? "0");
      if (hour <= 23 && minute <= 59) {
        time = String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0");
      }
      remove(hourMatch);
    }

    const ending = /(?:^|[^\p{L}\p{N}])(?:planla|ekle|oluştur|kaydet|ayarla)(?:\s+lütfen)?[\s.!?]*$/u.exec(lower());
    if (ending) remove(ending);
    const opening = /^\s*lütfen[\s,]+/u.exec(lower());
    if (opening) remove(opening);
    const title = remaining.replace(/^[\s,;.!?]+|[\s,;.!?]+$/gu, "").replace(/\s+/gu, " ").slice(0, 80);
    return { title, date, time, invalidTime: !time && (Boolean(hourMatch) || /\bsaat\b/u.test(lower())) };
  }

  return { parse };
});
