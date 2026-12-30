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
  const spokenNumber = [...words.keys()].sort((a, b) => b.length - a.length).join("|");
  const number = "(?:\\d{1,2}|" + spokenNumber + ")";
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
  const polite = "(?:\\s+m[ui]s[ui]n)?";
  const createVerb = "(?:kur(?:ar)?|yaz(?:ar)?|ekle(?:r)?|ayarla(?:r)?|olustur(?:ur)?|kaydet|kaydeder)";
  const noticeNoun = "(?:bildirim(?:i|ini|leri)?|hatirlatma(?:yi|lari)?|alarm(?:i|ini|lari)?|uyari(?:yi|lari)?)";
  const noticeAction = "(?:" + createVerb + "|ver(?:ir)?|gonder(?:ir)?|yap(?:ar)?)" + polite;
  const notify = "(?:(?:bana|beni)\\s+)?(?:(?:hatirlat(?:ir)?|bildir(?:ir)?|haber ver(?:ir)?|haberdar et(?:er)?|" +
    "uyar(?:ir)?)" + polite + "|" + noticeNoun + "\\s+" + noticeAction + ")";
  const noticePrefix = "(?:(?:bana|beni)\\s+)?(?:" + noticeNoun + "(?:\\s+icin)?\\s+)";
  const timeUnit = "(dakika|dk|saat|gun)";
  const amount = "(?:(?:\\d{1,4}|" + spokenNumber + ")(?:\\s+bucuk)?|yarim|bucuk)";
  const join = "(?:\\s*,\\s*|\\s+(?:ve|ayrica)\\s+)";
  const before = "\\s+(?:oncesinde|oncesine|onceden|onceye|once|kala|kalinca)";
  const duration = "(" + amount + "(?:" + join + amount + ")*)\\s+" + timeUnit;
  const compound = "(" + amount + ")\\s+saat\\s+(" + amount + ")\\s+dakika";
  const offset = "(?:" + compound + "|" + duration + ")" + before;
  const offsets = "(?:(?:bana|beni|etkinlikten|baslamadan)\\s+)*(" + offset + "(?:" + join + offset + ")*)";
  const relativeReminders = [
    new RegExp(left + offsets + "\\s+" + notify + right, "u"),
    new RegExp(left + noticePrefix + offsets + "\\s+" + noticeAction + right, "u"),
    new RegExp(left + noticePrefix + noticeAction + "[,;]?\\s+" + offsets + right, "u"),
  ];
  const offsetParts = new RegExp(offset, "gu");
  const atStartReminder = new RegExp(left + "(?:baslangicta|baslarken|baslayinca|basladiginda)\\s+" + notify + right, "u");
  const reminderDateTime = "(?:(?:" + dates.join("|") + ")" + right + "\\s+)?" + clockText + right;
  const timedReminders = [
    new RegExp(left + reminderDateTime + "\\s+" + notify + right, "u"),
    new RegExp(left + noticePrefix + reminderDateTime + "\\s+" + noticeAction + right, "u"),
  ];
  const endTime = "(?:bitince|bitiste|bitimine|sonunda|bittiginde|sona erince|etkinlik bitince)";
  const atEndReminders = [
    new RegExp(left + endTime + "\\s+(" + notify + "|bildirme|hatirlatma)" + right, "u"),
    new RegExp(left + noticePrefix + endTime + "\\s+(" + noticeAction + ")" + right, "u"),
  ];
  const noReminders = new RegExp(left + "(?:bildirimsiz|bildirim (?:istemiyorum|olmasin|verme|gonderme)|bildirimleri kapat|" +
    "hatirlatma (?:istemiyorum|olmasin|ekleme))" + right, "u");
  const reminderCue = /\b(?:bildir\w*|hatirlat\w*|uyar\w*|haberdar\s+et\w*|haber\s+ver\w*|unutmay\w*|alarm\s+(?:kur|ayarla)\w*|(?:saat|gun|dakika|dk)\s+(?:once\w*|kala))\b/u;
  const eventVerb = "(?:" + createVerb +
    "|planla(?:r)?|koy(?:ar)?|not (?:al(?:ir)?|et(?:er)?)|isaretle(?:r)?|isle(?:r)?|var)";
  const actionEnding = new RegExp(left + eventVerb + polite + "(?:\\s+lutfen)?[\\s,.!?;]*$", "u");
  const actionOpening = /^(?:(?:lutfen|takvime|takvimime|takvimim['’]e|takvimde|takvimimde|benim icin|bana|bir etkinlik olarak)[\s,:;]+)+/u;
  const actionFirst = new RegExp("^" + createVerb + polite + "[\\s,:;]+", "u");
  const titleBoundary = new RegExp(left + eventVerb + polite + right, "gu");
  const reminderBoundary = /[,;]|\.\s|\b(?:ve|ayrica|ama|bana|beni)\s+/gu;
  const rememberEnding = /\s+oldugunu\s+unutmayayim[\s,.!?;]*$/u;

  function firstMatch(patterns, text) {
    return patterns.reduce((first, pattern) => {
      const match = pattern.exec(text);
      return match && (!first || match.index < first.index ||
        match.index === first.index && match[0].length > first[0].length) ? match : first;
    }, null);
  }

  function asNumber(text) {
    return words.has(text) ? words.get(text) : Number(text);
  }

  function amountInMinutes(text, scale) {
    if (text === "yarim" || text === "bucuk") return scale / 2;
    if (text.endsWith(" bucuk")) return (asNumber(text.slice(0, -6)) + 0.5) * scale;
    return asNumber(text) * scale;
  }

  function readOffsets(text) {
    const scales = { dakika: 1, dk: 1, saat: 60, gun: 1440 };
    return [...text.matchAll(offsetParts)].flatMap((match) => {
      if (match[1]) return [amountInMinutes(match[1], 60) + amountInMinutes(match[2], 1)];
      return match[3].split(joinRegex).map((value) => amountInMinutes(value, scales[match[4]]));
    });
  }

  const joinRegex = new RegExp(join, "u");

  function separateUnresolvedReminder(text, remindersResolved) {
    const normalized = fold(text);
    const remember = rememberEnding.exec(normalized);
    if (remember) return { event: text.slice(0, remember.index), detected: !remindersResolved, hasBoundary: true };
    const cue = reminderCue.exec(normalized);
    if (!cue) return { event: text, detected: false, hasBoundary: true };
    const beforeCue = normalized.slice(0, cue.index);
    const verb = [...beforeCue.matchAll(titleBoundary)].at(-1);
    const separator = [...beforeCue.matchAll(reminderBoundary)].at(-1);
    const end = verb ? verb.index + verb[0].length : separator?.index;
    return { event: end === undefined ? text : text.slice(0, end), detected: true, hasBoundary: end !== undefined };
  }

  function readTitle(text, hasNotificationClause) {
    let title = text.replace(/^[\s,;:.!?]+|[\s,;:.!?]+$/gu, "").replace(/\s+/gu, " ");
    const conjunction = hasNotificationClause && /(?:^|[\s,;])(?:ve|ayrica|sonra)$/u.exec(fold(title));
    if (conjunction) title = title.slice(0, conjunction.index).trim();
    const opening = actionOpening.exec(fold(title));
    if (opening) title = title.slice(opening[0].length);
    const first = actionFirst.exec(fold(title));
    if (first) title = title.slice(first[0].length);
    const normalized = fold(title);
    const ending = actionEnding.exec(normalized);
    if (ending) {
      title = title.slice(0, ending.index).trim();
      const destination = /\s+(?:takvime|takvimime|takvimim['’]e|icin\s+etkinlik|diye|olarak)$/u.exec(fold(title));
      if (destination) title = title.slice(0, destination.index);
    }
    title = title.trim().replace(/[,;:.!?]+$/u, "").trim();
    const normalizedTitle = fold(title);
    const addedLetters = ({ nobetim: 2, randevum: 1, dersim: 2, sinavim: 2, gorusmem: 1,
      nobeti: 1, toplantiyi: 2, randevuyu: 2 })[normalizedTitle];
    if (Number.isInteger(addedLetters)) title = title.slice(0, -addedLetters);
    return title;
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
    while ((match = firstMatch(relativeReminders, lower()))) {
      for (const minutes of readOffsets(match[1])) {
        if (Number.isSafeInteger(minutes) && minutes >= 0) reminders.push({ minutes });
        else reminderUnclear = true;
      }
      remove(match);
    }
    while ((match = atStartReminder.exec(lower()))) {
      reminders.push({ minutes: 0 });
      remove(match);
    }
    while ((match = firstMatch(timedReminders, lower()))) {
      const reminderDate = readDate(match[0], todayKey);
      const clockText = reminderDate.match ? match[0].slice(reminderDate.match.index + reminderDate.match[0].length) : match[0];
      const { time } = readTime(clockText);
      if (time && (!reminderDate.match || reminderDate.date)) reminders.push({ date: reminderDate.date, time });
      else reminderUnclear = true;
      remove(match);
    }
    let atEnd = null;
    while ((match = firstMatch(atEndReminders, lower()))) {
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

    const unresolved = separateUnresolvedReminder(remaining, reminders.length > 0 || atEnd === true);
    remaining = unresolved.event;
    reminderUnclear ||= unresolved.detected;
    const { match: dateMatch, date } = readDate(lower(), todayKey);
    if (dateMatch) remove(dateMatch);
    const { match: hourMatch, time } = readTime(lower());
    if (hourMatch) remove(hourMatch);

    const title = unresolved.hasBoundary ? readTitle(remaining, reminders.length > 0 || atEnd !== null || Boolean(disabled)) : "";
    return {
      title: title.slice(0, 80), date, time,
      invalidTime: !time && (Boolean(hourMatch) || /\bsaat\b/u.test(lower())),
      reminders, atEnd, notificationsDisabled: Boolean(disabled), reminderUnclear,
      unclear: reminderUnclear || title.length > 80 || readDate(lower(), todayKey).match !== undefined ||
        Boolean(readTime(lower()).match),
    };
  }

  return { parse };
});
