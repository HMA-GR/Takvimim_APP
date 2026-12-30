(function (root, factory) {
  if (typeof module === "object") module.exports = factory();
  else root.TakvimVoice = factory();
})(globalThis, function () {
  "use strict";

  const months = ["ocak", "şubat", "mart", "nisan", "mayıs", "haziran", "temmuz", "ağustos", "eylül", "ekim", "kasım", "aralık"];
  const units = ["sıfır", "bir", "iki", "üç", "dört", "beş", "altı", "yedi", "sekiz", "dokuz"];
  const tens = ["", "on", "yirmi", "otuz", "kırk", "elli"];
  function fold(text) {
    return text.toLocaleLowerCase("tr-TR").replace(/[çğıöşü]/g, (letter) => ({
      ç: "c", ğ: "g", ı: "i", ö: "o", ş: "s", ü: "u",
    })[letter]);
  }
  const words = new Map(Array.from({ length: 60 }, (_, value) => [
    fold(value < 10 ? units[value] : tens[Math.floor(value / 10)] + (value % 10 ? " " + units[value % 10] : "")),
    value,
  ]));
  const number = "(?:\\d{1,2}|" + [...words.keys()].sort((a, b) => b.length - a.length).join("|") + ")";
  const left = "(?<![\\p{L}\\p{N}])";
  const right = "(?![\\p{L}\\p{N}])";
  const suffix = "(?:['’]?(?:ta|te|da|de|a|e))?";
  const connector = "(?:\\s+icin" + right + ")?";
  const monthNames = months.map(fold);
  const month = "(?:" + monthNames.join("|") + "|ocag|aralig)";
  const namedDate = "(" + number + ")\\s+(" + month + ")(?:\\s+(\\d{4}))?" + suffix;
  const reverseDate = "(" + month + ")(?:\\s+ayinin)?\\s+(" + number + ")" +
    "(?:['’]?(?:inda|inde|unda|unde|sinda|sinde|i|si|u|su))?(?:\\s+(\\d{4}))?";
  const numericDate = "(\\d{1,2})[/.-](\\d{1,2})(?:[/.-](\\d{4}))" + suffix;
  const shortNumericDate = "(\\d{1,2})/(\\d{1,2})" + suffix;
  const weekdayNames = ["pazar", "pazartesi", "sali", "carsamba", "persembe", "cuma", "cumartesi"];
  const relative = "(bugun(?:e|ku)?|yarin(?:a|ki)?|(?:obur|ertesi) gun(?:e|ku)?)";
  const weekday = "(?:(gelecek|haftaya|bu)\\s+)?(" + weekdayNames.join("|") + ")" + suffix;
  const clockText = "(?:(?:(sabah|ogleden sonra|ogle|aksam|gece)\\s+(?:saat\\s+)?|saat\\s+)(" + number +
    ")(?:\\s*[:.]\\s*(" + number + ")|\\s+(" + number + "|bucuk))?|(\\d{1,2})\\s*[:.]\\s*(\\d{2}))" + suffix;
  const dates = [namedDate, reverseDate, numericDate, shortNumericDate, relative, weekday];
  const datePatterns = dates.map((pattern) => new RegExp(left + pattern + right + connector, "u"));
  const clock = new RegExp(left + clockText + right + connector, "u");
  const notify = "(?:bana\\s+)?(?:hatirlat(?:ma (?:ekle|kur|yap))?|bildir(?:im (?:ekle|ver|gonder|kur))?|haber ver|uyar)";
  const timeUnit = "(dakika|dk|saat|gun)";
  const amount = "(?:\\d{1,4}|" + number + ")";
  const duration = "(" + amount + "(?:(?:\\s*,\\s*|\\s+ve\\s+)" + amount + ")*)\\s+" + timeUnit;
  const relativeReminder = new RegExp(left + "(?:(?:etkinlikten|baslamadan)\\s+)?" + duration + "\\s+once\\s+" + notify + right, "u");
  const compoundReminder = new RegExp(left + "(?:(?:etkinlikten|baslamadan)\\s+)?(" + amount + ")\\s+saat\\s+(" +
    amount + ")\\s+dakika\\s+once\\s+" + notify + right, "u");
  const atStartReminder = new RegExp(left + "(?:baslangicta|baslarken|baslayinca|basladiginda)\\s+" + notify + right, "u");
  const timedReminder = new RegExp(left + "(?:(?:" + dates.join("|") +
    ")" + right + "\\s+)?" + clockText + right + "\\s+" + notify + right, "u");
  const atEndReminder = new RegExp(left + "(?:bitince|bitiste|sonunda|bittiginde|etkinlik bitince)\\s+" +
    "(" + notify + "|bildirme|hatirlatma)" + right, "u");
  const noReminders = new RegExp(left + "(?:bildirimsiz|bildirim (?:istemiyorum|olmasin|verme|gonderme)|bildirimleri kapat|" +
    "hatirlatma (?:istemiyorum|olmasin|ekleme))" + right, "u");

  function asNumber(text) {
    return words.has(text) ? words.get(text) : Number(text);
  }

  function dateFor(day, month, explicitYear, today) {
    const firstYear = explicitYear ? Number(explicitYear) : today.getUTCFullYear();
    const lastYear = explicitYear ? firstYear : Math.min(9999, firstYear + 8);
    for (let year = firstYear; year <= lastYear; year++) {
      const candidate = new Date(0);
      candidate.setUTCFullYear(year, month, day);
      if (candidate.getUTCMonth() === month && candidate.getUTCDate() === day && (explicitYear || candidate >= today)) {
        return candidate.toISOString().slice(0, 10);
      }
    }
    return "";
  }

  function readDate(text, todayKey) {
    const today = new Date(todayKey + "T00:00:00Z");
    for (const [index, pattern] of datePatterns.entries()) {
      const match = pattern.exec(text);
      if (!match) continue;
      if (index <= 1) {
        const word = match[index === 0 ? 2 : 1];
        const name = ({ ocag: "ocak", aralig: "aralik" })[word] ?? word;
        return { match, date: dateFor(asNumber(match[index === 0 ? 1 : 2]), monthNames.indexOf(name), match[3], today) };
      }
      if (index <= 3) return { match, date: dateFor(Number(match[1]), Number(match[2]) - 1, match[3], today) };
      if (index === 4) {
        const offset = match[1].startsWith("bugun") ? 0 : match[1].startsWith("obur") ? 2 : 1;
        today.setUTCDate(today.getUTCDate() + offset);
      } else {
        const day = weekdayNames.indexOf(match[2]);
        const offset = match[1] === "gelecek" || match[1] === "haftaya"
          ? 7 - (today.getUTCDay() + 6) % 7 + (day + 6) % 7
          : (day - today.getUTCDay() + 7) % 7;
        today.setUTCDate(today.getUTCDate() + offset);
      }
      return { match, date: today.toISOString().slice(0, 10) };
    }
    return { date: "" };
  }

  function readTime(text) {
    const match = clock.exec(text);
    if (!match) return { time: "" };
    const period = match[1];
    let hour = asNumber(match[2] ?? match[5]);
    const minuteText = match[3] ?? match[4] ?? match[6] ?? "0";
    const minute = minuteText === "bucuk" ? 30 : asNumber(minuteText);
    if (period && hour >= 1 && hour < 12 && ["ogleden sonra", "ogle", "aksam"].includes(period)) hour += 12;
    if (period === "gece" && hour === 12) hour = 0;
    const time = hour <= 23 && minute <= 59 ? String(hour).padStart(2, "0") + ":" + String(minute).padStart(2, "0") : "";
    return { match, time };
  }

  function parse(transcript, todayKey) {
    const text = transcript.normalize("NFC").trim().replace(/\s+/gu, " ");
    let remaining = text;
    const lower = () => fold(remaining);
    function remove(match) {
      remaining = remaining.slice(0, match.index) + " " + remaining.slice(match.index + match[0].length);
    }

    const reminders = [];
    let reminderUnclear = false;
    let match;
    while ((match = compoundReminder.exec(lower()))) {
      reminders.push({ minutes: 60 * asNumber(match[1]) + asNumber(match[2]) });
      remove(match);
    }
    while ((match = relativeReminder.exec(lower()))) {
      const scale = { dakika: 1, dk: 1, saat: 60, gun: 1440 }[match[2]];
      for (const value of match[1].split(/\s*,\s*|\s+ve\s+/u)) {
        reminders.push({ minutes: asNumber(value) * scale });
      }
      remove(match);
    }
    while ((match = atStartReminder.exec(lower()))) {
      reminders.push({ minutes: 0 });
      remove(match);
    }
    while ((match = timedReminder.exec(lower()))) {
      const reminderDate = readDate(match[0], todayKey);
      const clockText = reminderDate.match ? match[0].slice(reminderDate.match[0].length) : match[0];
      const { time } = readTime(clockText);
      if (time && (!reminderDate.match || reminderDate.date)) reminders.push({ date: reminderDate.date, time });
      else reminderUnclear = true;
      remove(match);
    }
    let atEnd = null;
    while ((match = atEndReminder.exec(lower()))) {
      const enabled = !["bildirme", "hatirlatma"].includes(match[1]);
      if (atEnd !== null && atEnd !== enabled) reminderUnclear = true;
      atEnd = enabled;
      remove(match);
    }
    const disabled = noReminders.exec(lower());
    if (disabled) {
      if (reminders.length || atEnd === true) reminderUnclear = true;
      remove(disabled);
    }

    const { match: dateMatch, date } = readDate(lower(), todayKey);
    if (dateMatch) remove(dateMatch);
    const { match: hourMatch, time } = readTime(lower());
    if (hourMatch) remove(hourMatch);

    const ending = /(?:^|[^\p{L}\p{N}])(?:planla|ekle|olustur|kaydet|ayarla)(?:\s+lutfen)?[\s,.!?;]*$/u.exec(lower());
    if (ending) remove(ending);
    const opening = /^\s*lutfen[\s,]+/u.exec(lower());
    if (opening) remove(opening);
    const title = remaining.replace(/^[\s,;.!?]+|[\s,;.!?]+$/gu, "").replace(/\s+/gu, " ");
    return {
      title: title.slice(0, 80), date, time,
      invalidTime: !time && (Boolean(hourMatch) || /\bsaat\b/u.test(lower())),
      reminders, atEnd, notificationsDisabled: Boolean(disabled),
      unclear: reminderUnclear || title.length > 80 || readDate(lower(), todayKey).match !== undefined ||
        Boolean(readTime(lower()).match) || /\b(?:bildirim\w*|hatirlat\w*|uyar\w*|haber ver|bildir(?:me)?|(?:saat|gun|dakika|dk)\s+once)\b/u.test(lower()),
    };
  }

  return { parse };
});
