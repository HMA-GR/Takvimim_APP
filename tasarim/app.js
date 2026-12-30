"use strict";
const periodTitle = document.querySelector("#period-title");
const monthView = document.querySelector("#month-view");
const calendar = document.querySelector("#calendar");
const schedule = document.querySelector("#schedule");
const dialog = document.querySelector("#dialog");
const dialogBody = document.querySelector("#dialog-body");
const dialogTitle = document.querySelector("#dialog-title");
const dialogSubtitle = document.querySelector("#dialog-subtitle");
const dialogHistory = [];
const toast = document.querySelector("#toast");
const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
const narrowScreen = window.matchMedia("(max-width: 680px)");
let calendarMotion = [];
let dialogMotion;
let closingDialog = false;
let voiceAutoSave;
const calendarHistory = [];
const Data = window.CalendarData;
const Platform = window.TakvimPlatform;
const isPreview = Platform.kind === "preview";
const previewParams = isPreview ? new URLSearchParams(location.search) : null;
const previewView = isPreview ? document.documentElement.dataset.previewView : null;
const showcase = Boolean(previewView || previewParams?.get("ornek") === "1");
const storageStatus = document.querySelector("#storage-status");
let stored;
let working;
let pending = Promise.resolve();
let sequence = 0;

const labels = { event: "Etkinlik", holiday: "Resmî tatil", important: "Önemli Gün" };
const minuteMs = 60000;
const defaultGmt = 180;
const gmtOffsets = Array.from({ length: 105 }, (_, index) => -720 + index * 15);
const gmtPreference = "takvimim-gosterim-gmt";
let displayGmt = defaultGmt;
try {
  const saved = localStorage.getItem(gmtPreference);
  if (saved !== null && gmtOffsets.includes(Number(saved))) displayGmt = Number(saved);
} catch {
  // The calendar can still be used with its default display time.
}
function wallTime(instant, offset = displayGmt) {
  return new Date(Number(instant) + offset * minuteMs);
}
function gmtLabel(offset) {
  const hours = Math.floor(Math.abs(offset) / 60);
  const minutes = Math.abs(offset) % 60;
  return "GMT" + (offset < 0 ? "−" : "+") + hours + (minutes ? ":" + String(minutes).padStart(2, "0") : "");
}
function gmtField(name, offset, label = "GMT") {
  return `<label>${label}<select name="${name}" aria-label="${label}">${gmtOffsets.map((choice) =>
    `<option value="${choice}" ${choice === offset ? "selected" : ""}>${gmtLabel(choice)}</option>`
  ).join("")}</select></label>`;
}
const timeFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", hour: "2-digit", minute: "2-digit", hourCycle: "h23" });
const monthFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", month: "long" });
const batchMonthFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", month: "long", year: "numeric" });
const dayFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long", weekday: "long" });
const weekDateFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "long" });
const shortDate = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", day: "numeric", month: "short" });
const weekdayFormat = new Intl.DateTimeFormat("tr-TR", { timeZone: "UTC", weekday: "short" });
const hiddenKinds = new Set();

function civilDate(year, month, day, hours = 0, minutes = 0) {
  const result = new Date(Date.UTC(2000, 0, 1, hours, minutes));
  result.setUTCFullYear(year, month, day);
  return result;
}
function midnight(date) {
  return civilDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate());
}
function addDays(date, count) {
  return civilDate(date.getUTCFullYear(), date.getUTCMonth(), date.getUTCDate() + count);
}
function startOfWeek(date) {
  return addDays(date, -((date.getUTCDay() + 6) % 7));
}
function daysBetween(first, second) {
  return (midnight(second) - midnight(first)) / 86400000;
}
function formatDate(date) {
  const format = (value) => String(value).padStart(2, "0");
  return [date.getUTCFullYear(), format(date.getUTCMonth() + 1), format(date.getUTCDate())].join("-");
}
function parseDate(date) {
  const [year, month, day] = date.split("-").map(Number);
  return civilDate(year, month - 1, day);
}
function at(date, time, offset = defaultGmt) {
  const [hour, minute] = time.split(":").map(Number);
  return new Date(date.getTime() + (hour * 60 + minute - offset) * minuteMs);
}
function timedInDisplay(record) {
  return { ...record, start: wallTime(record.start), end: wallTime(record.end) };
}
function sameDay(first, second) {
  return formatDate(first) === formatDate(second);
}
function escapeText(value) {
  return String(value ?? "").replace(
    /[&<>"']/g,
    (char) =>
      ({
        "&": "&amp;",
        "<": "&lt;",
        ">": "&gt;",
        '"': "&quot;",
        "'": "&#39;",
      })[char],
  );
}
function duration(minutes) {
  const hours = Math.floor(minutes / 60);
  return [hours ? hours + " sa" : "", minutes % 60 ? (minutes % 60) + " dk" : ""].filter(Boolean).join(" ");
}

let counter = 0;
const id = () => (isPreview ? String(++counter) : crypto.randomUUID());
const types = isPreview
  ? [
      { id: id(), title: "Ekip toplantısı", time: "10:00", minutes: 45, tone: "blue", reminder: "15", atEnd: false },
      { id: id(), title: "Antrenman", time: "18:30", minutes: 60, tone: "mint", reminder: "30", atEnd: false },
      { id: id(), title: "Nöbet", time: "09:30", minutes: 1440, tone: "purple", reminder: "60", atEnd: true },
      { id: id(), title: "Ders", time: "16:00", minutes: 90, tone: "peach", reminder: "15", atEnd: false },
    ]
  : [];
let selected = addDays(midnight(wallTime(Date.now())), showcase ? 1 : 0);
let view = previewView === "day" || (showcase && previewParams.get("gorunum") === "gun") ? "day" : "month";
if (previewView === "week") view = "week";
let toastTimer;

function timed(date, type, overrides = {}) {
  const values = { ...type, ...overrides };
  const start = values.start ?? at(date, values.time, values.gmtOffset);
  return {
    id: overrides.id ?? id(),
    kind: "event",
    title: values.title,
    tone: values.tone,
    start,
    end: new Date(start.getTime() + 60000 * values.minutes),
    gmtOffset: values.gmtOffset,
    reminder: values.reminder ?? "",
    reminderAt: values.reminderAt,
    atEnd: values.atEnd,
    note: values.note ?? "",
    location: values.location ?? "",
  };
}
function allDay(date, title, kind, repeat = false) {
  return {
    id: id(),
    kind,
    title,
    date: formatDate(date),
    repeat,
    tone: kind === "holiday" ? "teal" : "sun",
    note: "",
  };
}
function makeDemo(today) {
  const morning = at(today, "08:30");
  const plan = [
    [-14, 1],
    [-11, 0],
    [-9, 2],
    [-7, 3],
    [-4, 1],
    [-2, 0],
    [1, 3],
    [2, 2],
    [4, 1],
    [6, 0],
    [8, 3],
    [10, 1],
    [12, 0],
    [14, 2],
  ];
  const completed = showcase
    ? at(today, "08:15")
    : new Date(Math.max(at(today, "00:00").getTime(), Math.min(morning.getTime(), Date.now() - 50 * 60000)));
  const upcoming = new Date(Math.max(at(today, "18:30").getTime(), Date.now() + 75 * 60000));
  return [
    ...plan.map(([offset, type]) => timed(addDays(today, offset), types[type])),
    timed(today, types[0], { start: completed, minutes: 30 }),
    timed(today, types[1], { start: upcoming }),
    timed(today, types[0], {
      title: "Proje görüşmesi",
      time: "09:50",
      minutes: 90,
      tone: "indigo",
      location: "Atölye",
    }),
    timed(today, types[3], { title: "Dil dersi", time: "12:35", minutes: 50, tone: "berry" }),
    timed(today, types[1], { title: "Akşam vardiyası", time: "22:10", minutes: 270, tone: "teal" }),
    timed(addDays(today, 3), types[0], { title: "Kontrol", time: "11:20", minutes: 40, tone: "red" }),
    timed(addDays(today, 7), types[3], { title: "Atölye", time: "15:15", minutes: 120, tone: "orange" }),
    timed(addDays(today, 11), types[1], { title: "Doğa yürüyüşü", time: "08:10", minutes: 165, tone: "olive" }),
    allDay(today, "Atölye yıl dönümü", "important", true),
    allDay(addDays(today, 5), "Aile buluşması", "important", true),
  ];
}
const records = isPreview ? makeDemo(selected) : [];
const routines = isPreview
  ? [
      {
        id: id(),
        title: "Sabah yürüyüşü",
        date: formatDate(addDays(selected, -1)),
        days: 5,
        time: "07:30",
        minutes: 30,
        location: "Park",
        tone: "mint",
        routineReminder: "07:15",
        note: "",
      },
    ]
  : [];
const storageKey = "takvimim-tasarim-v2";

function putLists(calendar) {
  types.splice(0, types.length, ...Data.values(calendar, "types"));
  records.splice(
    0,
    records.length,
    ...Data.values(calendar, "records").map((record) =>
      record.kind === "event" ? { ...record, start: new Date(record.start), end: new Date(record.end) } : record,
    ),
  );
  routines.splice(0, routines.length, ...Data.values(calendar, "routines"));
  render();
}

function mergeWithChoice(local, remote) {
  const result = Data.merge(local, remote, stored.replica);
  if (!result.conflicts.length) return Promise.resolve(result.calendar);
  return new Promise((resolve, reject) => {
    const summary = (item) =>
      item === null
        ? "Silinmiş kayıt"
        : [
            item.title,
            item.start
              ? timeRange(timedInDisplay({ ...item, start: new Date(item.start), end: new Date(item.end) }))
              : item.date || item.time || "",
            item.location,
            item.days ? item.days + " gün" : "",
            item.note,
          ]
            .filter(Boolean)
            .join(" · ");
    showDialog(
      "Kayıt sürümlerini seç",
      "Aynı kayıt iki yerde farklı düzenlenmiş.",
      `<form id="resolve-conflicts" class="fields">
      ${result.conflicts
        .map(
          (
            conflict,
            index,
          ) => `<fieldset><legend>${escapeText(conflict.local?.title ?? conflict.remote?.title)}</legend>
        <label class="check"><input type="radio" name="choice-${index}" value="local" required> Bu cihaz · ${escapeText(summary(conflict.local))}</label>
        <label class="check"><input type="radio" name="choice-${index}" value="remote" required> Diğer kopya · ${escapeText(summary(conflict.remote))}</label></fieldset>`,
        )
        .join("")}
      <div class="actions"><button type="submit" class="primary">Seçimleri uygula</button></div></form>`,
    );
    const cancel = () => reject(new Error("İşlem iptal edildi."));
    dialog.addEventListener("close", cancel, { once: true });
    document.querySelector("#resolve-conflicts").addEventListener(
      "submit",
      (event) => {
        event.preventDefault();
        const data = new FormData(event.currentTarget);
        const choices = new Map(result.conflicts.map(({ key }, index) => [key, data.get("choice-" + index)]));
        dialog.removeEventListener("close", cancel);
        dialog.close();
        resolve(Data.merge(local, remote, stored.replica, choices).calendar);
      },
      { once: true },
    );
  });
}

async function commitNative(candidate) {
  let next = await mergeWithChoice(candidate, stored.calendar);
  for (let attempt = 0; attempt < 3; attempt++) {
    const result = await Platform.call("save", { revision: stored.revision, calendar: next });
    stored = result;
    if (!result.conflict) return;
    next = await mergeWithChoice(next, stored.calendar);
  }
  throw new Error("Takvim eşitleme sırasında değişti. Tekrar dene.");
}

function persist() {
  if (isPreview) {
    if (showcase) return;
    try {
      localStorage.setItem(storageKey, JSON.stringify({ types, records, routines, counter }));
    } catch {
      announce("Önizleme verisi tarayıcıya yazılamadı.");
    }
    return;
  }
  const ticket = ++sequence;
  const draft = Data.applyChanges(working, { types, records, routines }, stored.replica);
  working = draft;
  storageStatus.textContent = "Kaydediliyor";
  pending = pending
    .then(async () => {
      await commitNative(draft);
      if (ticket === sequence) {
        working = stored.calendar;
        putLists(working);
        storageStatus.textContent = "Cihaza kaydedildi";
      }
    })
    .catch((error) => {
      storageStatus.textContent = "Kaydedilemedi";
      announce(error.message);
    });
}

async function start() {
  const androidLayout = Platform.kind === "android" || (isPreview && previewParams.get("cihaz") === "android");
  document.documentElement.dataset.syncDevice = androidLayout ? "monitor" : "phone";
  if (showcase) {
    render();
    return;
  }
  if (isPreview) {
    try {
      const saved = JSON.parse(localStorage.getItem(storageKey));
      if (saved) {
        types.splice(0, types.length, ...saved.types);
        records.splice(
          0,
          records.length,
          ...saved.records.map((record) =>
            record.kind === "event" ? { ...record, start: new Date(record.start), end: new Date(record.end) } : record,
          ),
        );
        routines.splice(0, routines.length, ...saved.routines);
        counter = saved.counter;
      }
    } catch {
      // The preview can still use its example data.
    }
    render();
    return;
  }
  document.title = "Takvimim";
  storageStatus.textContent = "Yerel takvim";
  stored = await Platform.call("load");
  working = stored.calendar;
  putLists(working);
  Platform.onCalendar(() => refreshStoredCalendar(true).catch(notifyFailure));
  if (Platform.kind === "android") window.takvimVoiceDraft();
}
async function refreshStoredCalendar(synced = false) {
  if (!stored) return;
  const ticket = sequence;
  await pending;
  if (ticket !== sequence || storageStatus.textContent === "Kaydedilemedi") return;
  const latest = await Platform.call("load");
  if (ticket !== sequence || latest.revision === stored.revision) return;
  stored = latest;
  working = stored.calendar;
  putLists(working);
  storageStatus.textContent = synced ? "Eşitlendi" : "Cihaza kaydedildi";
  if (synced) {
    lastSync = syncTime();
    if (dialog.open && document.querySelector("#dialog-title").textContent === "Cihaz eşitleme") await showSync();
    announce("Android ile eşitlendi.");
  }
}
function routineEntriesOn(date) {
  const endOfDay = addDays(date, 1);
  return routines.flatMap((routine) => {
    const startDate = parseDate(routine.date);
    const index = daysBetween(startDate, date);
    const first = Math.max(index - Math.ceil(routine.minutes / 1440) - 2, 0);
    const last = Math.min(index + 2, routine.days - 1);
    const entries = [];
    for (let offset = first; offset <= last; offset++) {
      const occurrenceDate = addDays(startDate, offset);
      const [hours, minutes] = routine.time.split(":").map(Number);
      const start = new Date(occurrenceDate.getUTCFullYear(), occurrenceDate.getUTCMonth(),
        occurrenceDate.getUTCDate(), hours, minutes);
      const entry = timedInDisplay(timed(occurrenceDate, routine, { start, id: `routine-${routine.id}-${offset}` }));
      if (entry.start < endOfDay && entry.end > date) entries.push({ ...entry, routineId: routine.id });
    }
    return entries;
  });
}

function entriesOn(date) {
  const dateKey = formatDate(date);
  const endOfDay = addDays(date, 1);
  const startsAt = at(date, "00:00", displayGmt);
  const endsAt = at(endOfDay, "00:00", displayGmt);
  const matching = records.flatMap((record) => {
    if (hiddenKinds.has(record.kind)) return [];
    if (record.kind === "event") {
      return record.start < endsAt && record.end > startsAt ? [timedInDisplay(record)] : [];
    }
    if (record.dateRule) return sameDay(Data.annualDate(date.getUTCFullYear(), record.dateRule), date) ? [record] : [];
    return (record.repeat ? record.date.slice(5) === dateKey.slice(5) : record.date === dateKey) ? [record] : [];
  });
  if (!hiddenKinds.has("holiday")) {
    for (const title of window.TurkiyeTatilleri[dateKey] ?? []) {
      const name = title.toLocaleLowerCase("tr");
      if (matching.some((record) => record.kind === "holiday" && record.title.toLocaleLowerCase("tr") === name)) continue;
      matching.push({ kind: "holiday", date: dateKey, title, automatic: true });
    }
  }
  if (!hiddenKinds.has("event")) matching.push(...routineEntriesOn(date));
  return matching.sort((first, second) => {
    if (first.kind !== "event") return second.kind === "event" ? -1 : first.title.localeCompare(second.title, "tr");
    if (second.kind !== "event") return 1;
    return first.start - second.start;
  });
}
function isPast(record, date, now) {
  if (record.kind === "event") return record.end <= now;
  return date < midnight(now);
}
function displayTone(record) {
  if (record.completed) return "mint";
  return record.kind === "holiday" ? "teal" : record.tone;
}
function recordIcon(record) {
  if (record.routineId) return "↻";
  if (record.kind === "holiday") return "⚑";
  if (record.kind === "important") return "★";
  return "◷";
}
function timeRange(record) {
  if (sameDay(record.start, record.end)) return timeFormat.format(record.start) + "–" + timeFormat.format(record.end);
  return (
    shortDate.format(record.start) +
    " " +
    timeFormat.format(record.start) +
    " → " +
    shortDate.format(record.end) +
    " " +
    timeFormat.format(record.end)
  );
}
function recordTarget(record) {
  if (record.automatic) return 'data-action="holiday-details"';
  return record.routineId ? `data-routine="${record.routineId}"` : `data-record="${record.id}"`;
}
function recordPrefix(record, date) {
  if (record.routineId || record.kind !== "event") return recordIcon(record) + " ";
  return record.start < date ? "↪︎ " : "";
}
function monthEntry(record, date, now) {
  const title = escapeText(record.title);
  const time = record.kind === "event" ? timeFormat.format(record.start) : "";
  const timeLabel = record.kind === "event" ? timeRange(record) : labels[record.kind];
  return `<button type="button" class="entry ${record.completed || isPast(record, date, now) ? "done" : ""}"
    data-tone="${displayTone(record)}" ${recordTarget(record)} data-context="${formatDate(date)}"
    aria-label="${title}, ${dayFormat.format(date)}, ${timeLabel}${record.completed ? ", Tamamlandı" : ""}" title="${title} · ${timeLabel}">
    <span class="entry-title">${recordPrefix(record, date)}${title}</span>
    ${time && record.start >= date ? `<time>${time}</time>` : ""}
  </button>`;
}
function renderMonth(now) {
  const month = civilDate(selected.getUTCFullYear(), selected.getUTCMonth(), 1);
  const firstDay = startOfWeek(month);
  const daysInMonth = civilDate(month.getUTCFullYear(), month.getUTCMonth() + 1, 0).getUTCDate();
  const rows = Math.ceil((((month.getUTCDay() + 6) % 7) + daysInMonth) / 7);
  calendar.style.setProperty("--weeks", String(rows));
  periodTitle.textContent = monthFormat.format(month);
  calendar.innerHTML = Array.from({ length: rows * 7 }, (_, index) => {
    const date = addDays(firstDay, index);
    const dateKey = formatDate(date);
    const today = sameDay(now, date);
    const past = date < midnight(now);
    const isSelected = sameDay(date, selected);
    const items = entriesOn(date);
    const classes = [
      "cell",
      index % 7 >= 5 && "weekend",
      date.getUTCMonth() !== month.getUTCMonth() && "outside",
      today && "today",
      past && "past",
      isSelected && "selected",
    ]
      .filter(Boolean)
      .join(" ");
    return `<div class="${classes}">
<button type="button" class="day-select" data-date="${dateKey}" aria-label="${dayFormat.format(date)}, ${items.length} kayıt" aria-pressed="${isSelected}" ${today ? 'aria-current="date"' : ""}><span class="date-number">${date.getUTCDate()}</span></button>
<div class="cell-items">${items
      .slice(0, 3)
      .map((record) => monthEntry(record, date, now))
      .join("")}
${items.length > 3 ? `<button type="button" class="entry more" data-date="${dateKey}" aria-label="${items.length - 3} kayıt daha">+${items.length - 3} daha</button>` : ""}</div>
</div>`;
  }).join("");
}
function scheduleRecord(record, date, now) {
  const summary = labels[record.kind] + (record.repeat ? " · Her yıl" : "");
  return `<button type="button" class="record ${isPast(record, date, now) ? "done" : ""}"
    data-tone="${displayTone(record)}" ${recordTarget(record)} data-context="${formatDate(date)}">
    <span class="record-mark" aria-hidden="true">${recordIcon(record)}</span>
    <span><strong>${escapeText(record.title)}</strong><small>${summary}</small></span>
    <span class="arrow" aria-hidden="true">›</span></button>`;
}
function chooseView(next, focus = false, now, date = selected) {
  if (next === "month") {
    calendarHistory.length = 0;
  } else if (next !== view) {
    const scroller = schedule.querySelector(".timeline-scroll");
    calendarHistory.push({ view, date: selected, scrollTop: scroller?.scrollTop, scrollStyle: scroller?.style.cssText });
  }
  displayView(next, focus, now, date);
}

function displayView(next, focus, now, date) {
  const changed = view !== next;
  view = next;
  selected = date;
  render(now);
  if (focus) periodTitle.focus({ preventScroll: true });
  window.scrollTo(0, 0);
  if (changed) animateCalendar();
}

function animateCalendar(direction = 0) {
  for (const animation of calendarMotion) animation.cancel();
  calendarMotion = [];
  const panel = view === "month" ? monthView : schedule;
  if (reducedMotion.matches || !panel.animate) return;
  // Move the contents so the panel can still receive another swipe while they slide.
  calendarMotion = Array.from(panel.children, (child) => child.animate([
    { transform: direction ? `translateX(${direction * 28}%)` : "translateY(8px)", opacity: direction ? 0.65 : 0.76 },
    { transform: "none", opacity: 1 },
  ], { duration: direction ? 230 : 170, easing: "cubic-bezier(0.22, 1, 0.36, 1)" }));
}
function showNow() {
  const now = new Date();
  chooseView("day", true, now, midnight(wallTime(now)));

  const scroller = schedule.querySelector(".timeline-scroll");
  const track = scroller.querySelector(".timeline-track");
  const marker = track.querySelector(".timeline-now");
  const target = marker.offsetTop - scroller.clientHeight / 2;
  // Give the marker room to reach the center even near either end of the day.
  const before = Math.max(0, -target);
  const after = Math.max(0, target + scroller.clientHeight - track.offsetHeight);
  scroller.style.setProperty("--timeline-before", before + "px");
  scroller.style.setProperty("--timeline-after", after + "px");
  scroller.scrollTop = target + before;
}
const minuteSize = 1.2;
const shortBlockMinutes = 20;
const weekLabelMinutes = 30;
let fitWeekTitles;

function weekMinute(timestamp) {
  const time = new Date(timestamp);
  return time.getUTCHours() * 60 + time.getUTCMinutes() + time.getUTCSeconds() / 60 + time.getUTCMilliseconds() / minuteMs;
}

function layoutDay(records, day, nextDay, labelSizes) {
  const blocks = [];
  let lanes = [];
  let group = [];
  let groupEnd = 0;

  function finishGroup() {
    for (const block of group) blocks.push({ ...block, columns: lanes.length });
    group = [];
    lanes = [];
  }

  const intervals = records.map((record) => {
    const start = (Math.max(record.start, day) - day) / minuteMs;
    const end = (Math.min(record.end, nextDay) - day) / minuteMs;
    return { record, start, end };
  }).sort((first, second) => first.start - second.start);
  for (const { record, start, end } of intervals) {
    // Keep the clickable title clear of the next event in the same lane.
    const labelMinutes = labelSizes ? labelSizes.get(record) ?? weekLabelMinutes : shortBlockMinutes;
    const labelEnd = Math.max(end, start + labelMinutes);
    if (start >= groupEnd) finishGroup();
    let column = lanes.findIndex((laneEnd) => laneEnd <= start);
    if (column < 0) column = lanes.length;
    lanes[column] = labelEnd;
    groupEnd = Math.max(groupEnd, labelEnd);
    group.push({ record, start, end, column, labelMinutes });
  }
  finishGroup();
  return blocks;
}

function timelineLane(block) {
  return {
    "--column-left": (block.column / block.columns) * 100 + "%",
    "--column-width": 100 / block.columns + "%",
  };
}

function fitWeekColumn(container, { events, date, nextDate }) {
  const cards = Array.from(container.children);
  const labelSizes = new Map();
  let needsLayout;
  do {
    const blocks = layoutDay(events, date, nextDate, labelSizes);
    blocks.forEach((block, index) => {
      for (const [property, value] of Object.entries(timelineLane(block))) cards[index].style.setProperty(property, value);
    });
    needsLayout = false;
    blocks.forEach((block, index) => {
      const labelHeight = cards[index].offsetHeight;
      if (labelHeight <= Math.ceil(Math.max(block.end - block.start, block.labelMinutes) * minuteSize)) return;
      // Narrower lanes can add lines. Keep space already reserved until the next resize.
      labelSizes.set(block.record, Math.ceil(labelHeight / minuteSize));
      needsLayout = true;
    });
  } while (needsLayout);
}

function timelineBlock(block, date, nextDate, now) {
  const { record, start, end, labelMinutes } = block;
  const lane = timelineLane(block);
  const title = escapeText(record.title);
  const continuesIn = record.start < date;
  const continuesOut = record.end > nextDate;
  const continuation = [continuesIn ? "Önceki günden" : "", continuesOut ? "Ertesi güne" : ""]
    .filter(Boolean)
    .join(" · ");
  const visibleEndAt = Math.min(record.end, nextDate);
  const muted = record.completed || visibleEndAt <= now;
  return `<button type="button"
    class="timeline-event ${muted ? "done" : ""} ${end - start < shortBlockMinutes ? "compact" : ""}
      ${continuesIn ? "from-previous" : ""} ${continuesOut ? "to-next" : ""}"
    data-tone="${displayTone(record)}" ${recordTarget(record)} data-context="${formatDate(date)}"
    ${record.completed ? "" : `data-end-at="${visibleEndAt - displayGmt * minuteMs}"`}
    style="--start: ${start}; --duration: ${end - start}; --label-minutes: ${labelMinutes}; --column-left: ${lane["--column-left"]}; --column-width: ${lane["--column-width"]}"
    aria-label="${title}${continuation ? ", " + continuation : ""}${record.completed ? ", Tamamlandı" : ""}" title="${title}">
    <strong class="timeline-card-text">${record.routineId ? "↻ " : ""}${title}</strong>
  </button>`;
}

function renderDay(now) {
  const date = selected;
  const dateKey = formatDate(date);
  const nextDate = addDays(date, 1);
  const dayMinutes = (nextDate - date) / minuteMs;
  const entries = entriesOn(date);
  const blocks = layoutDay(
    entries.filter((record) => record.kind === "event"),
    date,
    nextDate,
  );
  const allDay = entries.filter((record) => record.kind !== "event");
  const previous = schedule.querySelector(".timeline-scroll");
  const oldOffset = previous?.dataset.date === dateKey ? previous.scrollTop : null;
  const nowMinute = (now - date) / minuteMs;
  const today = nowMinute >= 0 && nowMinute < dayMinutes;
  const elapsed = Math.min(dayMinutes, Math.max(0, nowMinute));
  schedule.dataset.view = "day";
  periodTitle.textContent = dayFormat.format(date);
  schedule.innerHTML = `
    ${
      allDay.length
        ? `<section class="timeline-all-day" aria-label="Tüm gün">
      <h2>Tüm gün</h2><div>${allDay.map((record) => scheduleRecord(record, date, now)).join("")}</div>
    </section>`
        : ""
    }
    <div class="timeline-scroll" data-date="${dateKey}" tabindex="0" role="region" aria-label="Saatli günlük takvim">
      <div class="timeline-track" style="--day-minutes: ${dayMinutes}; --minute-size: ${minuteSize}px">
        <div class="timeline-elapsed" style="--elapsed: ${elapsed}" aria-hidden="true"></div>
        ${timelineRulers(dayMinutes, (minute) => timeFormat.format(new Date(date.getTime() + minute * minuteMs)), "24:00")}
        ${timelineSlots(date, dayMinutes)}
        <div class="timeline-entries">${blocks.map((block) => timelineBlock(block, date, nextDate, now)).join("")}</div>
        ${today ? `<div class="timeline-now" style="--at: ${nowMinute}"><time aria-label="Şimdi">${timeFormat.format(now)}</time></div>` : ""}
      </div>
    </div>`;
  const scroller = schedule.querySelector(".timeline-scroll");
  if (oldOffset !== null) scroller.style.cssText = previous.style.cssText;
  const firstMinute = blocks[0]?.start ?? (today ? nowMinute : 480);
  scroller.scrollTop = oldOffset ?? Math.max(0, (Math.floor(firstMinute / 60) * 60 - 30) * minuteSize);
}

function timelineSlots(date, dayMinutes, week = false) {
  const key = formatDate(date);
  return Array.from({ length: Math.ceil(dayMinutes / 30) }, (_, index) => {
    const minute = index * 30;
    const time = timeFormat.format(new Date(date.getTime() + minute * minuteMs));
    const label = week ? dayFormat.format(date) + ", " + time : time;
    return `<button type="button" class="timeline-slot" data-slot-time="${time}" data-slot-date="${key}"
      data-slot-minute="${minute}" ${week && minute !== 480 ? 'tabindex="-1"' : ""}
      style="--at: ${minute}; --length: ${Math.min(30, dayMinutes - minute)}"
      aria-label="${label} için etkinlik ekle"></button>`;
  }).join("");
}
function timelineRulers(dayMinutes, hourLabel, endLabel) {
  const ticks = [];
  for (let minute = 0; minute < dayMinutes; minute += 30) {
    const major = minute % 60 === 0;
    ticks.push(`<div class="timeline-tick ${major ? "major" : ""}" style="--at: ${minute}">
      ${major ? `<time>${hourLabel(minute)}</time>` : ""}
    </div>`);
  }
  return `<div class="timeline-rulers" aria-hidden="true">${ticks.join("")}
    <div class="timeline-tick major timeline-last" style="--at: ${dayMinutes}"><time>${endLabel}</time></div>
  </div>`;
}

function renderWeek(now) {
  const first = startOfWeek(selected);
  const weekKey = formatDate(first);
  const dates = Array.from({ length: 7 }, (_, index) => addDays(first, index));
  const today = midnight(now);
  const nowMinute = weekMinute(now);
  const dayMinutes = 24 * 60;
  const previous = schedule.querySelector(".week-scroll");
  const oldOffset = previous?.dataset.week === weekKey ? previous.scrollTop : null;
  const columns = dates.map((date) => {
    const nextDate = addDays(date, 1);
    const isToday = sameDay(date, today);
    const elapsed = date < today ? dayMinutes : isToday ? nowMinute : 0;
    const entries = entriesOn(date);
    const specialDays = entries.filter((record) => record.kind !== "event");
    const events = entries.filter((record) => record.kind === "event");
    const blocks = layoutDay(events, date, nextDate, new Map());
    return { date, nextDate, isToday, elapsed, specialDays, events, blocks };
  });

  schedule.dataset.view = "week";
  periodTitle.textContent = weekDateFormat.format(first) + " – " + weekDateFormat.format(dates.at(-1));
  const headings = columns.map(({ date, isToday, specialDays }) => `<div class="schedule-heading ${date < today ? "past" : ""}">
    <button type="button" class="schedule-date" data-date="${formatDate(date)}" aria-label="${dayFormat.format(date)}"
      ${isToday ? 'aria-current="date"' : ""} aria-pressed="${sameDay(date, selected)}">
      <span class="schedule-weekday">${weekdayFormat.format(date)}</span>
      <span class="schedule-day-number">${date.getUTCDate()}</span></button>
    ${specialDays.map((record) => scheduleRecord(record, date, now)).join("")}</div>`).join("");
  const dayColumns = columns.map(({ date, nextDate, isToday, elapsed, blocks }) => `<div class="week-column">
    <div class="timeline-elapsed" style="--elapsed: ${elapsed}" aria-hidden="true"></div>
    ${timelineSlots(date, dayMinutes, true)}
    <div class="timeline-entries">${blocks.map((block) => timelineBlock(block, date, nextDate, now)).join("")}</div>
    ${isToday ? `<div class="timeline-now" style="--at: ${nowMinute}" aria-hidden="true"></div>` : ""}
  </div>`).join("");
  schedule.innerHTML = `<div class="timeline-scroll week-scroll" data-week="${weekKey}" tabindex="0" role="region" aria-label="Saatli haftalık takvim">
    <div class="schedule-row schedule-header">
      <button type="button" class="schedule-gmt" data-action="display-gmt" aria-label="Takvim saat dilimini değiştir, ${gmtLabel(displayGmt)}">
        ${gmtLabel(displayGmt)}</button>${headings}
    </div>
    <div class="timeline-track week-track schedule-row" style="--day-minutes: ${dayMinutes}; --minute-size: ${minuteSize}px">
      ${timelineRulers(dayMinutes, (minute) => String(minute / 60).padStart(2, "0") + ":00", "23:59")}
      <div class="week-gutter" aria-hidden="true"></div>${dayColumns}
      ${columns.some(({ isToday }) => isToday)
        ? `<div class="timeline-now week-now-label" style="--at: ${nowMinute}"><time aria-label="Şimdi">${timeFormat.format(now)}</time></div>`
        : ""}
    </div>
  </div>`;
  const scroller = schedule.querySelector(".week-scroll");
  const eventColumns = scroller.querySelectorAll(".week-column .timeline-entries");
  fitWeekTitles = () => eventColumns.forEach((container, index) => fitWeekColumn(container, columns[index]));
  fitWeekTitles();
  const firstMinute = columns.find(({ date }) => sameDay(date, selected))?.blocks[0]?.start ?? 480;
  scroller.scrollTop = oldOffset ?? Math.max(0, (Math.floor(firstMinute / 60) * 60 - 30) * minuteSize);
}
function render(instant = new Date()) {
  const now = wallTime(instant);
  monthView.hidden = view !== "month";
  schedule.hidden = view === "month";
  for (const button of document.querySelectorAll("[data-view-mode]")) {
    button.setAttribute("aria-pressed", String(button.dataset.viewMode === view));
  }
  if (view === "month") renderMonth(now);
  else if (view === "day") renderDay(now);
  else renderWeek(now);
  if (view !== "week") fitWeekTitles = undefined;
}

window.addEventListener("resize", () => fitWeekTitles?.());
document.fonts.ready.then(() => fitWeekTitles?.());
function selectDay(date) {
  selected = date;
  render();
}
function navigate(offset) {
  if (view !== "month") {
    selectDay(addDays(selected, offset * (view === "week" ? 7 : 1)));
    return;
  }
  const month = civilDate(selected.getUTCFullYear(), selected.getUTCMonth() + offset, 1);
  const today = midnight(wallTime(Date.now()));
  selectDay(month.getUTCFullYear() === today.getUTCFullYear() && month.getUTCMonth() === today.getUTCMonth() ? today : month);
}
for (const panel of [monthView, schedule]) {
  let swipe;
  let skipClickAt = 0;
  panel.addEventListener("pointerdown", (event) => {
    if (event.isPrimary && event.button === 0 && !dialog.open) {
      skipClickAt = 0;
      swipe = { id: event.pointerId, x: event.clientX, y: event.clientY };
    }
  });
  panel.addEventListener("pointercancel", () => { swipe = null; });
  panel.addEventListener("pointerup", (event) => {
    if (swipe?.id !== event.pointerId) return;
    const horizontal = event.clientX - swipe.x;
    const vertical = event.clientY - swipe.y;
    swipe = null;
    if (Math.abs(horizontal) < 55 || Math.abs(horizontal) < Math.abs(vertical) * 1.5) return;
    skipClickAt = performance.now() + 100;
    const direction = horizontal < 0 ? 1 : -1;
    navigate(direction);
    animateCalendar(direction);
  });
  panel.addEventListener("click", (event) => {
    if (performance.now() < skipClickAt && event.detail) {
      event.preventDefault();
      event.stopPropagation();
    }
  }, true);
}
function announce(message) {
  clearTimeout(toastTimer);
  toast.textContent = message;
  toast.hidden = false;
  toastTimer = setTimeout(() => {
    toast.hidden = true;
  }, 3400);
}
function showDialog(title, subtitle, contents, layout = "") {
  cancelVoiceSave();
  dialog.dataset.layout = layout;
  dialogTitle.textContent = title;
  dialogSubtitle.textContent = subtitle;
  dialogBody.innerHTML = contents;
  if (!dialog.open) {
    dialogHistory.length = 0;
    dialogMotion?.cancel();
    dialogMotion = undefined;
    dialog.showModal();
    animateDialog(false);
  } else if (closingDialog) {
    animateDialog(false);
  }
}

function rememberDialog(trigger = document.activeElement) {
  if (!dialog.open || closingDialog) return;
  dialogHistory.push({
    title: dialogTitle.textContent,
    subtitle: dialogSubtitle.textContent,
    layout: dialog.dataset.layout,
    contents: Array.from(dialogBody.childNodes),
    scrollTop: dialogBody.scrollTop,
    focus: dialog.contains(trigger) ? trigger : null,
  });
}

function restoreDialog() {
  const previous = dialogHistory.pop();
  if (!previous) return false;
  dialogTitle.textContent = previous.title;
  dialogSubtitle.textContent = previous.subtitle;
  dialog.dataset.layout = previous.layout;
  dialogBody.replaceChildren(...previous.contents);
  dialogBody.scrollTop = previous.scrollTop;
  previous.focus?.focus({ preventScroll: true });
  return true;
}

function animateDialog(close, finishClose) {
  const current = dialogMotion && getComputedStyle(dialog);
  const resting = { transform: "none", opacity: 1 };
  const below = { transform: narrowScreen.matches ? "translateY(100%)" : "translateY(40px)", opacity: 0 };
  const from = current ? { transform: current.transform, opacity: current.opacity } : close ? resting : below;
  dialogMotion?.cancel();
  dialogMotion = undefined;
  closingDialog = false;
  if (reducedMotion.matches || !dialog.animate) {
    if (close) finishClose();
    return;
  }
  closingDialog = close;
  const motion = dialog.animate([from, close ? below : resting], {
    duration: close ? 170 : 230,
    easing: close ? "cubic-bezier(0.4, 0, 1, 1)" : "cubic-bezier(0.22, 1, 0.36, 1)",
    fill: close ? "forwards" : "none",
  });
  dialogMotion = motion;
  motion.onfinish = () => {
    if (dialogMotion !== motion) return;
    dialogMotion = undefined;
    closingDialog = false;
    if (close) {
      motion.cancel();
      finishClose();
    }
  };
}

function dismissDialog(nextScreen) {
  if (!dialog.open || closingDialog) return;
  cancelVoiceSave();
  animateDialog(true, () => {
    if (nextScreen) {
      nextScreen();
      if (dialog.open) animateDialog(false);
    } else {
      dialog.close();
    }
  });
}

function backInDialog() {
  dismissDialog(dialogHistory.length ? restoreDialog : undefined);
}
function sheetRow(title, subtitle, action, tone, icon) {
  return `<button type="button" class="sheet-row" ${action} data-tone="${tone}">
    <span class="record-mark" aria-hidden="true">${icon}</span>
    <span><strong>${escapeText(title)}</strong>${subtitle ? `<small>${escapeText(subtitle)}</small>` : ""}</span>
    <span aria-hidden="true">›</span></button>`;
}
function openAddMenu() {
  showDialog(
    "Takvime ekle",
    dayFormat.format(selected),
    `<div class="sheet-list">
    ${sheetRow("Etkinlik", "Yeni etkinlik veya kayıtlı tip", 'data-action="events"', "red", "◷")}
    ${sheetRow("Önemli Gün", "", 'data-action="important"', "sun", "★")}</div>`,
    "entry",
  );
}
function openEventMenu() {
  showDialog(
    "Etkinlik Ekle",
    dayFormat.format(selected),
    `<div class="sheet-list">
    ${sheetRow("Yeni etkinlik", "Saat, süre ve yer", 'data-action="event"', "red", "＋")}</div>
    <h3 class="section-title">Kayıtlı etkinlik tipleri</h3><div class="sheet-list">
    ${types.map((type) => sheetRow(type.title, type.time.replace(":", ".") + " · " + duration(type.minutes), `data-preset="${type.id}"`, type.tone, "◷")).join("") || '<p class="note">Henüz kayıtlı tip yok.</p>'}</div>
    ${types.length ? '<button type="button" class="control" data-action="batch-presets">Birden çok güne ekle</button>' : ""}
    <button type="button" class="text-button" data-action="types">Etkinlik tiplerini düzenle</button>`,
    "entry",
  );
}
let batchPreset;

function openBatchPresets() {
  showDialog("Birden çok güne ekle", "Etkinlik tipini seç.",
    `<div class="sheet-list">${types.map((type) => sheetRow(type.title,
      type.time + " · " + duration(type.minutes), `data-batch-type="${type.id}"`, type.tone, "◷")).join("")}</div>`,
    "entry",
  );
}
function renderBatchDates(focusSelector) {
  const { month, days, type } = batchPreset;
  const blanks = (month.getUTCDay() + 6) % 7;
  const count = civilDate(month.getUTCFullYear(), month.getUTCMonth() + 1, 0).getUTCDate();
  const buttons = Array.from({ length: count }, (_, index) => {
    const date = addDays(month, index);
    const key = formatDate(date);
    return `<button type="button" data-batch-date="${key}" aria-label="${dayFormat.format(date)}"
      aria-pressed="${days.has(key)}">${date.getUTCDate()}</button>`;
  }).join("");
  showDialog("Tarihleri seç", type.title + " · " + type.time + " · " + duration(type.minutes),
    `<div class="batch-header">
      <button type="button" class="icon" data-action="batch-prev" aria-label="Önceki ay">‹</button>
      <h3>${batchMonthFormat.format(month)}</h3>
      <button type="button" class="icon" data-action="batch-next" aria-label="Sonraki ay">›</button>
    </div>
    <div class="batch-grid" role="group" aria-label="Etkinlik tarihleri">
      ${["Pzt", "Sal", "Çar", "Per", "Cum", "Cmt", "Paz"].map((name) => `<span aria-hidden="true">${name}</span>`).join("")}
      ${'<span aria-hidden="true"></span>'.repeat(blanks)}${buttons}
    </div>
    <div class="actions batch-actions"><output>${days.size} tarih seçildi</output>
      <button type="button" class="primary" data-action="batch-save" ${days.size ? "" : "disabled"}>Seçili günlere ekle</button>
    </div>`, "entry",
  );
  if (focusSelector) dialogBody.querySelector(focusSelector)?.focus();
}
function addPresetDates(type, dates) {
  const entries = [];
  for (const date of dates) {
    const entry = timed(date, type, { reminder: "" });
    if (type.reminder) {
      const when = new Date(entry.start.getTime() - Number(type.reminder) * minuteMs);
      if (!Number.isFinite(when.getTime())) {
        announce("Etkinlik tipi için daha kısa bir bildirim süresi gir.");
        return;
      }
      entry.reminderAt = when.toISOString();
    }
    entries.push(entry);
  }
  records.push(...entries);
  persist();
  hiddenKinds.delete("event");
  document.querySelector('[data-filter="event"]').setAttribute("aria-pressed", "true");
  dismissDialog();
  render();
  announce(entries.length === 1 ? type.title + " eklendi." : `${type.title}, ${entries.length} güne eklendi.`);
}
function openTypes() {
  showDialog(
    "Etkinlik tipleri",
    "",
    `<div class="sheet-list">
    ${types.map((type) => sheetRow(type.title, type.time.replace(":", ".") + " · " + duration(type.minutes), `data-type="${type.id}"`, type.tone, "◷")).join("")}
    ${sheetRow("Yeni etkinlik tipi", "", 'data-action="new-type"', "mint", "＋")}</div>`,
  );
}
function routineCard(routine, today) {
  const start = parseDate(routine.date);
  const end = addDays(start, routine.days - 1);
  const remaining = daysBetween(today, end) + 1;
  const badge = start > today ? routine.days + " gün" : remaining + " gün kaldı";
  return `<button type="button" class="routine-card sheet-row" data-routine="${routine.id}">
    <span class="routine-card-heading"><strong>${escapeText(routine.title)}</strong><span class="routine-badge">${badge}</span></span>
    <small>${shortDate.format(start)} – ${shortDate.format(end)} · ${routine.time}
    ${routine.location ? " · " + escapeText(routine.location) : ""}</small>
    <small>${routine.routineReminder ? "Rutin bildirimi · " + routine.routineReminder : "Rutin bildirimi kapalı"}</small>
    </button>`;
}
function openRoutines() {
  const today = midnight(wallTime(Date.now()));
  const active = [];
  const upcoming = [];
  for (const routine of routines) {
    const offset = daysBetween(parseDate(routine.date), today);
    if (offset < 0) upcoming.push(routine);
    else if (offset < routine.days) active.push(routine);
  }
  showDialog(
    "Devam eden rutinlerim",
    "",
    `<div class="sheet-list">
    ${active.map((routine) => routineCard(routine, today)).join("") || '<p class="empty">Devam eden rutin yok.</p>'}</div>
    ${
      upcoming.length
        ? `<h3 class="section-title">Başlayacak rutinler</h3><div class="sheet-list">
      ${upcoming.map((routine) => routineCard(routine, today)).join("")}</div>`
        : ""
    }
    <div class="actions"><button type="button" class="primary" data-action="new-routine">Rutin Oluştur</button></div>`,
  );
}
function locationField(location) {
  return `<label>Yer<input name="location" maxlength="160" value="${escapeText(location)}"></label>`;
}
function openRoutineEdit(existing) {
  const routine = existing ?? {
    title: "",
    date: formatDate(selected),
    days: 7,
    time: "09:00",
    minutes: 30,
    tone: "mint",
    routineReminder: "",
    location: "",
    note: "",
  };
  showDialog(
    existing ? "Rutini düzenle" : "Rutin Oluştur",
    "Başlangıç günü dahil, seçilen gün sayısı kadar her gün tekrarlanır.",
    `<form class="fields" data-form="routine" data-id="${existing?.id ?? ""}">
    <label>Ad<input name="title" maxlength="80" required value="${escapeText(routine.title)}"></label>
    ${locationField(routine.location)}
    <div class="field-pair"><label>Başlangıç tarihi<input type="date" name="date" value="${routine.date}" required></label>
    <label>Gün sayısı<input type="number" name="days" min="1" step="1" value="${routine.days}" required></label></div>
    ${clockFields(routine)}
    <label>Rutin bildirimi (Android)<input type="time" name="routineReminder" value="${routine.routineReminder}"></label>
    <p class="note">Her tekrar için seçtiğin saatte bildirim ayarlanır. Boş bırakırsan bildirim kapalıdır.</p>
    <label>Not<textarea name="note" rows="2" maxlength="500">${escapeText(routine.note)}</textarea></label>
    <div class="actions">${existing ? `<button type="button" class="danger" data-confirm-routine="${routine.id}">Rutini sil</button>` : ""}
    <button type="submit" class="primary">Kaydet</button></div></form>`,
    "entry",
  );
}
function colorPicker(tone) {
  return `<fieldset class="color-picker"><legend>Renk</legend><div class="swatches">
    ${Object.entries(Data.TONES)
      .map(
        ([key, label]) => `<label class="swatch" data-tone="${key}">
      <input type="radio" name="tone" value="${key}" ${key === tone ? "checked" : ""} required>
      <span class="swatch-dot" aria-hidden="true"></span><span>${label}</span>
    </label>`,
      )
      .join("")}
  </div></fieldset>`;
}
function typeReminder(type) {
  return `<label>Varsayılan bildirim · başlangıçtan önceki dakika
    <input name="reminder" type="number" min="0" max="${Math.floor(Number.MAX_SAFE_INTEGER / minuteMs)}" step="1"
      value="${escapeText(type.reminder)}"></label>
    <p class="note">Boş bırakırsan bildirim kapalı kalır. Etkinliği ekledikten sonra bildirim tarihini ve saatini düzenleyebilirsin.</p>${endReminder(type)}`;
}
function endReminder(record) {
  return `<label class="check"><input name="atEnd" type="checkbox" ${record.atEnd ? "checked" : ""}> Bitişte bildir</label>`;
}
function eventReminder(record) {
  const start = record.start ?? at(selected, record.time);
  const reminder = record.reminderAt
    ? new Date(record.reminderAt)
    : record.reminder === "" || record.reminder == null
      ? null
      : new Date(start.getTime() - Number(record.reminder) * minuteMs);
  const reminders = record.remindersAt?.map((value) => new Date(value)) ?? (reminder ? [reminder] : []);
  const rows = reminders.map((when) => {
    const wall = wallTime(when);
    return { date: formatDate(wall), time: timeFormat.format(wall) };
  });
  return reminderFields("Etkinlik öncesi bildirim ver", "Bildirim zamanları", rows,
    rows.length > 0 || record.needsReminderTime) + endReminder(record) +
    (Platform.kind === "android" ? '<div data-event-notification-status hidden></div>' : "");
}

function hasEventNotifications(form) {
  return form.elements.reminderEnabled?.checked || form.elements.atEnd?.checked;
}

function showEventNotificationStatus(form, status) {
  const output = form.querySelector("[data-event-notification-status]");
  if (!output) return;
  const warning = {
    "app-disabled": "Android’de Takvimim bildirimleri kapalı.",
    "channel-disabled": "Android’de Etkinlik hatırlatmaları kategorisi kapalı.",
    inexact: "Tam zamanında alarm izni kapalı. Android bildirimi geciktirebilir.",
  }[status];
  output.hidden = !hasEventNotifications(form) || !warning;
  if (!output.hidden) {
    const exact = status === "inexact";
    output.innerHTML = `<p class="note" role="status">${warning}</p>
      <button type="button" class="control" data-action="${exact ? "exact-alarm-settings" : "event-notification-settings"}">
        ${exact ? "Alarm ayarını aç" : "Bildirim ayarını aç"}
      </button>`;
  }
}

async function refreshEventNotificationStatus(form) {
  if (!form?.querySelector("[data-event-notification-status]")) return;
  const status = hasEventNotifications(form) ? await Platform.call("eventNotificationStatus").catch(() => null) : null;
  if (form.isConnected) showEventNotificationStatus(form, status);
}
function reminderFields(label, legend, reminders, enabled = reminders.length > 0) {
  return `<label class="check"><input name="reminderEnabled" type="checkbox" ${enabled ? "checked" : ""}>
    ${label}</label>
    <fieldset data-reminder-fields ${enabled ? "" : "hidden disabled"}>
      <legend>${legend}</legend>
      <div class="reminder-rows">${reminders.length ? reminders.map(reminderRow).join("") : reminderRow()}</div>
      <button type="button" class="control" data-action="add-reminder">Bildirim ekle</button>
    </fieldset>`;
}
function reminderRow({ date = "", time = "" } = {}) {
  return `<div class="reminder-row">
    <label>Bildirim tarihi<input type="date" name="reminderDate" value="${date}" required></label>
    <label>Bildirim saati<input type="time" name="reminderTime" value="${time}" required></label>
    <button type="button" class="icon" data-action="remove-reminder" aria-label="Bildirimi kaldır">×</button>
  </div>`;
}
function clockFields(info, eventGmt) {
  return `<div class="field-pair ${eventGmt === undefined ? "" : "event-clock"}"><label>Başlangıç saati<input type="time" name="time" required value="${info.time}"></label>
    <label>Süre (dakika)<input type="number" name="minutes" min="1" max="43200" required value="${info.minutes}"></label>
    ${eventGmt === undefined ? "" : gmtField("eventGmt", eventGmt)}</div>
${colorPicker(info.tone)}`;
}
function openTypeEdit(existing) {
  const type = existing ?? { title: "", time: "09:00", minutes: 60, tone: "red", reminder: "", atEnd: false };
  showDialog(
    existing ? "Etkinlik tipini düzenle" : "Yeni etkinlik tipi",
    "",
    `<form class="fields" data-form="type" data-id="${existing?.id ?? ""}">
    <label>Tip adı<input name="title" maxlength="80" required value="${escapeText(type.title)}"></label>${locationField(type.location)}${clockFields(type)}${typeReminder(type)}
    <div class="actions">${existing ? `<button type="button" class="danger" data-delete-type="${type.id}">Tipi sil</button>` : ""}
    <button type="submit" class="primary">Kaydet</button></div></form>`,
    "entry",
  );
}

function importantDateFields(date, record) {
  const rule = record.dateRule;
  const months = Array.from({ length: 12 }, (_, index) => [index + 1, monthFormat.format(civilDate(2026, index, 1))]);
  const ordinals = [[1, "İlk"], [2, "İkinci"], [3, "Üçüncü"], [4, "Dördüncü"], [-1, "Son"]];
  const weekdays = [["", "Günü"], [1, "Pazartesisi"], [2, "Salısı"], [3, "Çarşambası"], [4, "Perşembesi"],
    [5, "Cuması"], [6, "Cumartesisi"], [0, "Pazarı"]];
  const options = (choices, selectedValue) =>
    choices.map(([value, label]) => `<option value="${value}" ${value === selectedValue ? "selected" : ""}>${label}</option>`).join("");
  return `<div class="date-choice">
    <label>Tarih<input name="date" type="date" value="${date}" ${rule ? "readonly" : "required"}></label>
    <button type="button" class="control" data-action="date-rule" aria-controls="date-rule-fields" aria-expanded="${Boolean(rule)}">${rule ? "Sabit tarih" : "Detaylı Ekle"}</button>
  </div>
  <fieldset id="date-rule-fields" class="fields" ${rule ? "" : "hidden disabled"}>
    <legend>Detaylı Ekle</legend>
    <label>Ay<select name="ruleMonth">${options(months, rule?.month ?? Number(date.slice(5, 7)))}</select></label>
    <div class="field-pair">
      <label>Sıra<select name="ruleOrdinal">${options(ordinals, rule?.ordinal ?? 1)}</select></label>
      <label>Gün<select name="ruleWeekday">${options(weekdays, rule?.weekday ?? "")}</select></label>
    </div>
    <p class="note">Seçtiğin gün her yıl takvime eklenir.</p>
  </fieldset>`;
}

function importantReminder(record, date) {
  const reminders = record.importantReminders ??
    (record.remindTime ? [{ date: record.remindDate ?? date, time: record.remindTime }] : []);
  return reminderFields("Hatırlatma ekle", "Hatırlatmalar · " + gmtLabel(record.remindGmtOffset ?? displayGmt), reminders);
}

function readDateRule(fields) {
  return {
    month: Number(fields.ruleMonth.value),
    ordinal: Number(fields.ruleOrdinal.value),
    weekday: fields.ruleWeekday.value === "" ? null : Number(fields.ruleWeekday.value),
  };
}

function updateDateRule(form) {
  const fields = form.elements;
  const previous = fields.date.value;
  const year = parseDate(fields.date.value || formatDate(selected)).getUTCFullYear();
  fields.date.value = formatDate(Data.annualDate(year, readDateRule(fields)));
  for (const field of form.querySelectorAll('[name="reminderDate"]')) {
    if (previous && field.value === previous) field.value = fields.date.value;
  }
  for (const field of form.querySelectorAll('[name="reminderTime"]')) field.setCustomValidity("");
}

function saveImportantReminders(form, record, existing) {
  const reminders = new Map();
  for (const row of form.querySelectorAll(".reminder-row")) {
    const date = row.querySelector('[name="reminderDate"]').value;
    const field = row.querySelector('[name="reminderTime"]');
    if (date > record.date) {
      field.setCustomValidity("Hatırlatma tarihi önemli günden sonra olamaz.");
      field.reportValidity();
      return false;
    }
    reminders.set(date + "T" + field.value, { date, time: field.value });
  }
  const sorted = [...reminders.keys()].sort().map((key) => reminders.get(key));
  const offset = existing?.remindGmtOffset ?? displayGmt;
  if (sorted.length > 1) {
    record.importantReminders = sorted;
    record.remindGmtOffset = offset;
  } else {
    const [reminder] = sorted;
    record.remindTime = reminder.time;
    if (existing?.remindDate || existing?.importantReminders || existing?.date !== reminder.date ||
        existing?.remindTime !== reminder.time || record.dateRule) {
      record.remindDate = reminder.date;
      record.remindGmtOffset = offset;
    }
  }
  return true;
}

function openRecordEdit(kind, existing, slotTime, slotDate = selected, draft) {
  const eventGmt = existing?.gmtOffset ?? draft?.gmtOffset ?? defaultGmt;
  const eventStart = existing?.start ?? (slotTime ? at(slotDate, slotTime, displayGmt) : null);
  const eventWall = eventStart ? wallTime(eventStart, eventGmt) : null;
  const record = existing ?? {
    title: "",
    kind,
    tone: "red",
    time: eventWall ? timeFormat.format(eventWall) : "09:00",
    start: eventStart,
    minutes: 60,
    reminder: "",
    atEnd: false,
    ...draft,
  };
  const date = draft?.date ?? (eventWall ? formatDate(eventWall) : (existing?.date ?? formatDate(slotDate)));
  const info = existing?.start
    ? { ...existing, time: timeFormat.format(eventWall), minutes: (existing.end - existing.start) / minuteMs }
    : record;
  showDialog(
    existing ? record.title : labels[kind] + " ekle",
    draft?.subtitle ?? (existing?.start ? timeRange(timedInDisplay(existing)) : dayFormat.format(slotDate)),
    `<form class="fields" data-form="record" data-kind="${kind}" data-id="${existing?.id ?? ""}">
    <label>Ad<input name="title" maxlength="80" value="${escapeText(record.title)}" required></label>
    ${draft?.transcript ? `<p class="note">Duyulan komut: ${escapeText(draft.transcript)}</p><output class="note" data-voice-save></output>` : ""}
    ${kind === "important" ? importantDateFields(date, record) : `<label>Tarih<input name="date" type="date" value="${date}" required></label>`}
    ${
      kind === "event"
        ? locationField(record.location) + clockFields(info, eventGmt) + eventReminder(info)
        : `<label class="check" ${record.dateRule ? "hidden" : ""}><input name="repeat" type="checkbox" ${record.repeat ? "checked" : ""}> Her yıl tekrarla</label>
${kind === "important" ? importantReminder(record, date) : ""}`
    }
    <label>Not<textarea name="note" rows="2" maxlength="500">${escapeText(record.note)}</textarea></label>
    ${kind === "event" && existing ? '<button type="button" class="text-button" data-action="day-records">Bu tarihe ayrı gün kaydı ekle</button>' : ""}
    <div class="actions">${existing ? `<button type="button" class="danger" data-delete-record="${existing.id}">Sil</button>` : ""}
    <button type="submit" class="primary">Kaydet</button></div></form>`,
    "entry",
  );
  const form = dialogBody.querySelector("form");
  if (draft?.notificationStatus) showEventNotificationStatus(form, draft.notificationStatus);
  else refreshEventNotificationStatus(form);
}

async function readVoiceDraft() {
  const transcript = await Platform.call("takeVoiceTranscript");
  if (!transcript) return;
  const today = midnight(wallTime(Date.now()));
  const spoken = window.TakvimVoice.parse(transcript, formatDate(today));
  const type = types.find((item) => item.title.toLocaleLowerCase("tr-TR") === spoken.title.toLocaleLowerCase("tr-TR"));
  const time = spoken.invalidTime ? "" : spoken.time || type?.time || "09:00";
  const date = spoken.date ? parseDate(spoken.date) : today;
  const start = spoken.date && time ? at(date, time, displayGmt) : null;
  const hasSpokenNotifications = spoken.notificationsDisabled || spoken.reminders.length > 0 ||
    spoken.atEnd !== null || spoken.reminderUnclear;
  const reminderTimes = new Set();
  let reminderUnclear = spoken.reminderUnclear;
  if (!spoken.notificationsDisabled) {
    for (const reminder of spoken.reminders) {
      if (!start) {
        reminderUnclear = true;
        continue;
      }
      const when = "minutes" in reminder ? new Date(start.getTime() - reminder.minutes * minuteMs) :
        at(parseDate(reminder.date || spoken.date), reminder.time, displayGmt);
      if (!Number.isFinite(when.getTime())) {
        reminderUnclear = true;
        continue;
      }
      if (when > start) reminderUnclear = true;
      reminderTimes.add(when.toISOString());
    }
  }
  const reminder = start && !hasSpokenNotifications ? type?.reminder ?? "" : "";
  const atEnd = spoken.notificationsDisabled ? false : spoken.atEnd ?? (hasSpokenNotifications ? false : type?.atEnd);
  const notificationStatus = reminderTimes.size || reminder || atEnd
    ? await Platform.call("eventNotificationStatus").catch(() => null) : null;
  const notificationBlocked = notificationStatus === "app-disabled" || notificationStatus === "channel-disabled";
  const cutoff = Date.now() + 6000;
  const expiredReminder = [...reminderTimes].some((when) => Date.parse(when) <= cutoff) ||
    (start && reminder && start.getTime() - Number(reminder) * minuteMs <= cutoff) ||
    (start && atEnd && start.getTime() + (type?.minutes ?? 60) * minuteMs <= cutoff);
  const subtitle = expiredReminder ? "Bildirim zamanı geçti veya kayıt tamamlanmadan geçecek. Bildirim saatini kontrol et." :
    reminderUnclear ? "Bildirim zamanını anlayamadım. Kaydetmeden önce bildirimleri kontrol et." :
    spoken.unclear ? "Komutu kontrol edip kaydet." :
    !spoken.date || !time || !spoken.title ? "Eksik alanları doldurup kaydet." : "Sesli komutu kontrol et.";
  rememberDialog();
  openRecordEdit("event", undefined, undefined, date, {
    ...type,
    title: type?.title ?? spoken.title,
    date: spoken.date,
    time,
    start,
    gmtOffset: displayGmt,
    reminder,
    remindersAt: reminderTimes.size ? [...reminderTimes].sort() : undefined,
    needsReminderTime: reminderUnclear && !spoken.notificationsDisabled && reminderTimes.size === 0,
    atEnd,
    notificationStatus,
    subtitle,
    transcript,
  });
  if (start && spoken.title && !spoken.unclear && !reminderUnclear && !expiredReminder && !notificationBlocked) {
    scheduleVoiceSave(dialogBody.querySelector("form"));
  }
}

function cancelVoiceSave(message) {
  if (!voiceAutoSave) return;
  clearTimeout(voiceAutoSave.timer);
  if (message) voiceAutoSave.status.textContent = message;
  voiceAutoSave = undefined;
}

function scheduleVoiceSave(form) {
  if (document.hidden || !form.checkValidity()) return;
  const status = form.querySelector("[data-voice-save]");
  const deadline = performance.now() + 6000;
  const job = { form, status, timer: undefined };
  voiceAutoSave = job;
  function tick() {
    if (voiceAutoSave !== job) return;
    if (document.hidden || !dialog.open || closingDialog || !form.isConnected) {
      cancelVoiceSave();
      return;
    }
    const remaining = deadline - performance.now();
    if (remaining > 0) {
      status.textContent = Math.ceil(remaining / 1000) + " saniye sonra otomatik kaydedilecek. Düzenlemek için bir alana dokun.";
      job.timer = setTimeout(tick, Math.min(remaining, 1000));
      return;
    }
    cancelVoiceSave("Otomatik kayıt yapılıyor…");
    form.requestSubmit();
  }
  tick();
}

function pauseEditedVoiceDraft(event) {
  if (voiceAutoSave?.form.contains(event.target) &&
      (event.type === "input" || event.type === "change" ||
      event.target.closest('input, select, textarea, [data-action="add-reminder"], [data-action="remove-reminder"]'))) {
    cancelVoiceSave("Otomatik kayıt durduruldu. Düzenlemeyi bitirince Kaydet’e dokun.");
  }
}

for (const event of ["input", "change", "pointerdown", "keydown"]) {
  dialog.addEventListener(event, pauseEditedVoiceDraft);
}
let importedBackup;
let lastSync = "";

function syncTime() {
  const now = wallTime(Date.now());
  return "Son eşitleme · " + dayFormat.format(now) + " " + timeFormat.format(now);
}

function notifyFailure(error) {
  showDialog(
    "İşlem tamamlanamadı",
    error.message,
    '<button type="button" class="control" data-action="close">Kapat</button>',
  );
}

async function showSync() {
  if (isPreview) {
    showDialog(
      "Cihaz eşitleme",
      "Android ↔ Windows",
      '<p class="note">Aynı yerel ağdaki cihazlar kurulu uygulamada eşleştirilebilir.</p>',
    );
    return;
  }
  if (Platform.kind === "windows") {
    const { active, codes } = await Platform.call("lanInfo");
    showDialog(
      "Cihaz eşitleme",
      lastSync,
      `<div class="sheet-list">
      ${
        active
          ? `<p>Android’de <strong>Cihaz eşitleme</strong> bölümüne bu bilgisayarın kodunu yapıştır.</p>
        ${
          codes
            .map(({ address, code }) =>
              sheetRow("Kodu kopyala", address, `data-copy-code="${escapeText(code)}"`, "mint", "↔"),
            )
            .join("") || '<p class="note">Yerel ağ adresi bulunamadı. Wi-Fi veya Ethernet bağlantısını kontrol et.</p>'
        }
        <button type="button" class="control" data-action="lan-stop">Eşitlemeyi durdur</button>`
          : `<p>İki cihazı aynı ağa bağla. Eşitlemeyi başlattıktan sonra Windows uygulamasını açık bırak.</p>
          <button type="button" class="primary" data-action="lan-start">Windows eşitlemesini başlat</button>`
      }</div>`,
    );
    return;
  }
  const linked = await Platform.call("pairInfo");
  showDialog(
    "Cihaz eşitleme",
    lastSync,
    linked
      ? `<div class="sheet-list">
    <p>Eşleşen Windows bilgisayarı · ${escapeText(linked.address)}</p>
    <button type="button" class="primary" data-action="sync-now">Şimdi eşitle</button>
    <button type="button" class="control" data-action="pair-forget">Eşleşmeyi kaldır</button></div>`
      : `<form class="fields" data-form="pair">
      <p>Windows uygulamasında eşitlemeyi başlat ve eşleştirme kodunu kopyala.</p>
      <label>Eşleştirme kodu<textarea name="code" rows="3" required maxlength="2048"></textarea></label>
      <div class="actions"><button type="submit" class="primary">Eşleştir</button></div></form>`,
  );
}

async function syncNow() {
  showDialog("Takvim eşitleniyor", "Windows uygulamasını açık tut.", "");
  await pending;
  const remote = await Platform.call("lanSnapshot");
  const calendar = await mergeWithChoice(working, Data.validate(remote.calendar));
  await Platform.call("lanApply", { revision: remote.revision, calendar });
  await commitNative(calendar);
  working = stored.calendar;
  putLists(working);
  storageStatus.textContent = "Eşitlendi";
  lastSync = syncTime();
  announce("Windows ile eşitlendi.");
  await showSync();
}

async function changePairing(data) {
  if (data) await Platform.call("pairSet", data.trim());
  else await Platform.call("pairForget");
  await showSync();
}

function showBackup() {
  showDialog(
    "JSON yedeği",
    "",
    `<div class="sheet-list">
    ${sheetRow(
      isPreview ? "Örnek yedeği indir" : "JSON yedeği al",
      "Etkinlikler, tipler ve rutinler",
      'data-action="export"',
      "mint",
      "⇩",
    )}
    ${isPreview ? "" : sheetRow("JSON yedeğini geri yükle", "Birleştir veya takvimi değiştir", 'data-action="import"', "blue", "⇧")}</div>`,
  );
}

async function exportCalendar() {
  if (!isPreview) {
    await pending;
    if (await Platform.call("export", working)) announce("Yedek kaydedildi.");
    return;
  }
  const snapshot = Data.applyChanges(Data.empty(), { types, records, routines }, "preview");
  const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot, null, 2)], { type: "application/json" }));
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = "takvimim-tasarim-ornegi.json";
  anchor.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function importSummary() {
  const count = (collection) => Data.values(importedBackup, collection).length;
  showDialog(
    "Yedeği geri yükle",
    "",
    `<div class="sheet-list">
    <p>${count("records")} takvim kaydı · ${count("types")} etkinlik tipi · ${count("routines")} rutin</p>
    <button type="button" class="primary" data-action="import-merge">Birleştir</button>
    <button type="button" class="control" data-action="import-replace-confirm">Mevcut takvimi değiştir</button></div>`,
  );
}

async function readBackup() {
  const origin = dialogBody.firstElementChild;
  const text = await Platform.call("import");
  if (text === null || !dialog.open || closingDialog || dialogBody.firstElementChild !== origin) return;
  importedBackup = Data.parse(text);
  rememberDialog();
  importSummary();
}

async function applyBackup(replace) {
  await pending;
  const calendar = replace
    ? Data.merge(working, importedBackup, stored.replica, new Map(), true).calendar
    : await mergeWithChoice(working, importedBackup);
  await commitNative(calendar);
  working = stored.calendar;
  putLists(working);
  storageStatus.textContent = "Cihaza kaydedildi";
  importedBackup = undefined;
  dismissDialog();
  announce("Yedek geri yüklendi.");
}

function clockValues(data) {
  return {
    time: data.get("time"),
    minutes: Number(data.get("minutes")),
    tone: data.get("tone"),
    location: String(data.get("location") ?? "").trim(),
    reminder: data.get("reminder"),
    atEnd: data.has("atEnd"),
  };
}
function saveForm(event) {
  const form = event.target;
  if (!form.matches("[data-form]")) return;
  event.preventDefault();
  if (closingDialog) return;
  cancelVoiceSave();
  const data = new FormData(form);
  if (form.dataset.form === "pair") {
    changePairing(data.get("code")).catch(notifyFailure);
    return;
  }
  if (form.dataset.form === "display-gmt") {
    const offset = Number(data.get("displayGmt"));
    if (!gmtOffsets.includes(offset)) return;
    const wasToday = sameDay(selected, wallTime(Date.now()));
    displayGmt = offset;
    try {
      localStorage.setItem(gmtPreference, String(offset));
    } catch {
      // Display time still changes for this session.
    }
    if (wasToday) selected = midnight(wallTime(Date.now()));
    schedule.querySelector(".week-scroll")?.removeAttribute("data-week");
    render();
    dialog.addEventListener("close", () => {
      schedule.querySelector('[data-action="display-gmt"]')?.focus({ preventScroll: true });
    }, { once: true });
    dismissDialog();
    return;
  }
  const title = data.get("title").trim();
  if (!title) {
    form.elements.title.setCustomValidity("Bir ad gir.");
    form.elements.title.reportValidity();
    return;
  }
  const existingId = form.dataset.id;
  if (form.dataset.form === "type") {
    const type = { id: existingId || id(), title, ...clockValues(data) };
    if (type.reminder !== "") type.reminder = String(Number(type.reminder));
    const index = types.findIndex((item) => item.id === type.id);
    if (index < 0) types.push(type);
    else types[index] = type;
    persist();
    dismissDialog(() => {
      restoreDialog();
      openTypes();
    });
    announce("Etkinlik tipi kaydedildi.");
    return;
  }
  const date = parseDate(data.get("date"));
  if (form.dataset.form === "routine") {
    const days = Number(data.get("days"));
    if (!Number.isSafeInteger(days) || !Number.isFinite(addDays(date, days - 1).getTime())) {
      form.elements.days.setCustomValidity("Geçerli bir gün sayısı gir.");
      form.elements.days.reportValidity();
      return;
    }
    const { time, minutes, tone, location } = clockValues(data);
    const routine = {
      id: existingId || id(),
      title,
      date: formatDate(date),
      days,
      time,
      minutes,
      tone,
      location,
      routineReminder: data.get("routineReminder"),
      note: data.get("note"),
    };
    const index = routines.findIndex((item) => item.id === routine.id);
    if (index < 0) routines.push(routine);
    else routines[index] = routine;
    persist();
    dismissDialog();
    selectDay(date);
    announce("Rutin kaydedildi.");
    return;
  }
  const kind = form.dataset.kind;
  const dateRule = data.has("ruleMonth") ? readDateRule(form.elements) : null;
  const gmtOffset = Number(data.get("eventGmt"));
  const record =
    kind === "event" ? timed(date, { title, ...clockValues(data), gmtOffset }) :
      allDay(date, title, kind, dateRule !== null || data.has("repeat"));
  if (dateRule) record.dateRule = dateRule;
  if (kind === "important" && data.has("reminderEnabled") &&
      !saveImportantReminders(form, record, records.find((item) => item.id === existingId))) return;
  if (kind === "event" && data.has("reminderEnabled")) {
    const reminders = new Set();
    for (const row of form.querySelectorAll(".reminder-row")) {
      const day = row.querySelector('[name="reminderDate"]').value;
      const field = row.querySelector('[name="reminderTime"]');
      const time = field.value;
      const when = at(parseDate(day), time, displayGmt);
      const wall = wallTime(when);
      if (!Number.isFinite(when.getTime()) || formatDate(wall) !== day || timeFormat.format(wall) !== time) {
        field.setCustomValidity("Geçerli bir bildirim tarihi ve saati seç.");
      } else if (when > record.start) {
        field.setCustomValidity("Bildirim, etkinliğin başlangıcında veya öncesinde olmalı.");
      }
      if (!field.reportValidity()) return;
      reminders.add(when.toISOString());
    }
    const times = [...reminders].sort();
    if (times.length === 1) record.reminderAt = times[0];
    else if (times.length > 1) record.remindersAt = times;
  }
  record.note = data.get("note");
  if (existingId) record.id = existingId;
  const index = records.findIndex((item) => item.id === record.id);
  if (index < 0) records.push(record);
  else {
    if (records[index].completed) record.completed = true;
    records[index] = record;
  }
  persist();
  dismissDialog();
  selectDay(kind === "event" ? midnight(wallTime(record.start)) : date);
  announce("Kayıt kaydedildi.");
}
document.addEventListener("submit", saveForm);
document.addEventListener("input", (event) => {
  if (event.target.matches('input[name="title"], input[name="days"]')) event.target.setCustomValidity("");
  if (event.target.matches('[data-form="record"] input')) {
    for (const field of event.target.form.querySelectorAll('[name="reminderTime"]')) field.setCustomValidity("");
  }
});
document.addEventListener("change", (event) => {
  if (event.target.matches('[name="atEnd"], [name="reminderEnabled"]')) refreshEventNotificationStatus(event.target.form);
  if (event.target.matches("#date-rule-fields select")) {
    updateDateRule(event.target.form);
    return;
  }
  if (!event.target.matches('[name="reminderEnabled"]')) return;
  const form = event.target.form;
  const fields = form.querySelector("[data-reminder-fields]");
  fields.hidden = fields.disabled = !event.target.checked;
  if (event.target.checked && form.dataset.kind === "important") {
    const firstDate = fields.querySelector('[name="reminderDate"]');
    if (!firstDate.value) firstDate.value = form.elements.date.value;
  }
});
schedule.addEventListener("keydown", (event) => {
  const track = event.target.closest(".week-track");
  if (!track || !event.target.matches(".timeline-slot")) return;
  const move = {
    ArrowUp: [0, -30], ArrowDown: [0, 30], ArrowLeft: [-1, 0], ArrowRight: [1, 0],
  }[event.key];
  if (!move) return;
  event.preventDefault();
  const [days, minutes] = move;
  const date = formatDate(addDays(parseDate(event.target.dataset.slotDate), days));
  const minute = Number(event.target.dataset.slotMinute) + minutes;
  track.querySelector(`[data-slot-date="${date}"][data-slot-minute="${minute}"]`)?.focus();
});
document.addEventListener("click", (event) => {
  const button = event.target.closest("button") ?? event.target.closest(".cell")?.querySelector(".day-select");
  if (!button || (closingDialog && dialog.contains(button))) return;
  if (button.dataset.slotTime) {
    openRecordEdit("event", undefined, button.dataset.slotTime, parseDate(button.dataset.slotDate));
    return;
  }
  if (button.dataset.batchType) {
    const type = types.find((item) => item.id === button.dataset.batchType);
    if (!type) return;
    rememberDialog(button);
    const month = civilDate(selected.getUTCFullYear(), selected.getUTCMonth(), 1);
    batchPreset = { type, month, days: new Set([formatDate(selected)]) };
    renderBatchDates('[data-batch-date][aria-pressed="true"]');
    return;
  }
  if (button.dataset.batchDate) {
    const key = button.dataset.batchDate;
    if (!batchPreset.days.delete(key)) batchPreset.days.add(key);
    button.setAttribute("aria-pressed", String(batchPreset.days.has(key)));
    dialogBody.querySelector("output").textContent = `${batchPreset.days.size} tarih seçildi`;
    dialogBody.querySelector('[data-action="batch-save"]').disabled = !batchPreset.days.size;
    return;
  }
  const {
    action,
    date,
    context,
    viewMode,
    record,
    routine,
    filter,
    preset,
    type,
    deleteType,
    deleteRecord,
    confirmRoutine,
    deleteRoutine,
    copyCode,
  } = button.dataset;
  if (copyCode)
    Platform.call("copy", copyCode)
      .then(() => announce("Eşleştirme kodu kopyalandı."))
      .catch(notifyFailure);
  if (viewMode) chooseView(viewMode);
  if (date) {
    chooseView("day", true, undefined, parseDate(date));
  }
  if (record) {
    const item = records.find((current) => current.id === record);
    if (item) {
      selectDay(parseDate(context));
      openRecordEdit(item.kind, item);
    }
  }
  if (routine) {
    const item = routines.find((current) => current.id === routine);
    if (item) {
      rememberDialog(button);
      openRoutineEdit(item);
    }
  }
  if (filter) {
    if (hiddenKinds.has(filter)) hiddenKinds.delete(filter);
    else hiddenKinds.add(filter);
    button.setAttribute("aria-pressed", String(!hiddenKinds.has(filter)));
    render();
  }
  if (preset) {
    const item = types.find((current) => current.id === preset);
    if (item) addPresetDates(item, [selected]);
  }
  if (type) {
    rememberDialog(button);
    openTypeEdit(types.find((item) => item.id === type));
  }
  if (deleteType) {
    const index = types.findIndex((item) => item.id === deleteType);
    if (index >= 0) types.splice(index, 1);
    persist();
    dismissDialog(() => {
      restoreDialog();
      openTypes();
    });
    announce("Etkinlik tipi silindi.");
  }
  if (deleteRecord) {
    const index = records.findIndex((item) => item.id === deleteRecord);
    if (index >= 0) records.splice(index, 1);
    persist();
    dismissDialog();
    render();
    announce("Kayıt silindi.");
  }
  if (confirmRoutine) {
    const item = routines.find((current) => current.id === confirmRoutine);
    if (item) {
      rememberDialog(button);
      showDialog(
        "Rutini sil",
        item.title,
        `<p>Bu rutinin takvimdeki tüm tekrarları silinecek.</p>
      <div class="actions"><button type="button" class="control" data-action="dialog-back">Vazgeç</button>
        <button type="button" class="danger" data-delete-routine="${item.id}">Tüm tekrarları sil</button></div>`,
      );
    }
  }
  if (deleteRoutine) {
    const index = routines.findIndex((item) => item.id === deleteRoutine);
    if (index >= 0) routines.splice(index, 1);
    persist();
    render();
    dismissDialog(() => {
      dialogHistory.length = 0;
      openRoutines();
    });
    announce("Rutin silindi.");
  }
  switch (action) {
    case "event-notification-settings":
    case "exact-alarm-settings":
      Platform.call(action === "event-notification-settings" ? "openEventNotificationSettings" : "openExactAlarmSettings")
        .catch((error) => announce(error.message));
      break;
    case "date-rule": {
      const form = button.form;
      const fields = form.querySelector("#date-rule-fields");
      const open = fields.hidden;
      fields.hidden = fields.disabled = !open;
      form.elements.date.readOnly = open;
      form.elements.repeat.closest("label").hidden = open;
      button.setAttribute("aria-expanded", String(open));
      button.textContent = open ? "Sabit tarih" : "Detaylı Ekle";
      if (open) {
        updateDateRule(form);
        form.elements.ruleMonth.focus();
      } else {
        form.elements.date.focus();
      }
      break;
    }
    case "today":
      showNow();
      break;
    case "add":
      openAddMenu();
      break;
    case "events":
      rememberDialog(button);
      openEventMenu();
      break;
    case "display-gmt":
      showDialog("Takvim saat dilimi", "Ay, hafta ve gün görünümlerinde kullanılır.",
        `<form class="fields" data-form="display-gmt">
          ${gmtField("displayGmt", displayGmt, "Görüntüleme saati")}
          <div class="actions"><button type="submit" class="primary">Uygula</button></div></form>`, "entry");
      break;
    case "batch-presets":
      rememberDialog(button);
      openBatchPresets();
      break;
    case "batch-prev":
    case "batch-next": {
      const month = batchPreset.month;
      batchPreset.month = civilDate(month.getUTCFullYear(), month.getUTCMonth() + (action === "batch-prev" ? -1 : 1), 1);
      renderBatchDates(`[data-action="${action}"]`);
      break;
    }
    case "batch-save":
      if (batchPreset.days.size) addPresetDates(batchPreset.type, [...batchPreset.days].sort().map(parseDate));
      break;
    case "add-reminder": {
      const form = button.form;
      const rows = form.querySelector(".reminder-rows");
      rows.insertAdjacentHTML("beforeend", reminderRow({ date: form.dataset.kind === "important" ? form.elements.date.value : "" }));
      rows.lastElementChild.querySelector("input").focus();
      break;
    }
    case "remove-reminder": {
      const row = button.closest(".reminder-row");
      if (row.parentElement.childElementCount > 1) {
        const focusRow = row.nextElementSibling ?? row.previousElementSibling;
        row.remove();
        focusRow.querySelector("input").focus();
      } else {
        for (const input of row.querySelectorAll("input")) {
          input.value = "";
          input.setCustomValidity("");
        }
        const checkbox = button.form.elements.reminderEnabled;
        checkbox.checked = false;
        checkbox.dispatchEvent(new Event("change", { bubbles: true }));
        checkbox.focus();
      }
      break;
    }
    case "types":
      rememberDialog(button);
      openTypes();
      break;
    case "routines":
      openRoutines();
      break;
    case "new-routine":
      rememberDialog(button);
      openRoutineEdit();
      break;
    case "new-type":
      rememberDialog(button);
      openTypeEdit();
      break;
    case "event":
    case "important":
      rememberDialog(button);
      openRecordEdit(action);
      break;
    case "holiday-details":
      showDialog("Resmî tatiller", dayFormat.format(parseDate(context)),
        (window.TurkiyeTatilleri[context] ?? []).map((title) => `<p>${escapeText(title)}</p>`).join(""));
      break;
    case "day-records":
      rememberDialog(button);
      showDialog(
        "Gün kaydı ekle",
        dayFormat.format(selected),
        `<div class="sheet-list">
  ${sheetRow("Önemli Gün", "", 'data-action="important"', "sun", "★")}</div>`,
        "entry",
      );
      break;
    case "sync":
      showSync().catch(notifyFailure);
      break;
    case "backup":
      showBackup();
      break;
    case "export":
      exportCalendar().catch(notifyFailure);
      break;
    case "lan-start":
      Platform.call("lanStart").then(showSync).catch(notifyFailure);
      break;
    case "lan-stop":
      Platform.call("lanStop").then(showSync).catch(notifyFailure);
      break;
    case "pair-forget":
      changePairing().catch(notifyFailure);
      break;
    case "sync-now":
      syncNow().catch(notifyFailure);
      break;
    case "import":
      readBackup().catch(notifyFailure);
      break;
    case "import-merge":
      applyBackup(false).catch(notifyFailure);
      break;
    case "import-replace-confirm":
      rememberDialog(button);
      showDialog(
        "Mevcut takvimi değiştir",
        "",
        `<p>Bu cihazda yedekte olmayan kayıtlar silinir. Bu silmeler diğer cihazla eşitlenir.</p>
        <div class="actions"><button type="button" class="control" data-action="dialog-back">Vazgeç</button>
        <button type="button" class="danger" data-action="import-replace">Değiştir</button></div>`,
      );
      break;
    case "dialog-back":
      backInDialog();
      break;
    case "import-replace":
      applyBackup(true).catch(notifyFailure);
      break;
    case "reload":
      location.reload();
      break;
    case "close":
      dismissDialog();
      break;
  }
});
dialog.addEventListener("click", (event) => {
  if (event.target === dialog) dismissDialog();
});
dialog.addEventListener("cancel", (event) => {
  event.preventDefault();
  dismissDialog();
});
dialog.addEventListener("close", () => {
  if (dialog.open) return;
  dialogHistory.length = 0;
  dialogMotion?.cancel();
  dialogMotion = undefined;
  closingDialog = false;
});
start().catch((error) => {
  document.querySelector(".shell").inert = true;
  showDialog(
    "Takvim açılamadı",
    error.message,
    '<button type="button" class="primary" data-action="reload">Tekrar dene</button>',
  );
});
function refreshCalendarTime() {
  if (!dialog.open && !calendar.contains(document.activeElement) && !schedule.contains(document.activeElement)) {
    render();
  } else if (view !== "month") {
    const now = Date.now();
    for (const event of schedule.querySelectorAll("[data-end-at]")) {
      event.classList.toggle("done", Number(event.dataset.endAt) <= now);
    }
  }
}
setInterval(refreshCalendarTime, minuteMs);
document.addEventListener("visibilitychange", () => {
  if (document.hidden) cancelVoiceSave("Otomatik kayıt durduruldu. Kaydet’e dokun.");
  else refreshCalendarTime();
});

window.takvimBack = () => {
  if (dialog.open) {
    backInDialog();
    return true;
  }
  if (view !== "month") {
    const previous = calendarHistory.pop();
    if (!previous) {
      chooseView("month", true);
      return true;
    }
    displayView(previous.view, true, undefined, previous.date);
    if (previous.view !== "month" && previous.scrollTop !== undefined) {
      const scroller = schedule.querySelector(".timeline-scroll");
      scroller.style.cssText = previous.scrollStyle;
      scroller.scrollTop = previous.scrollTop;
    }
    return true;
  }
  return false;
};

window.takvimResume = () => {
  refreshCalendarTime();
  window.takvimCalendarChanged();
  window.takvimVoiceDraft();
  if (dialog.open) refreshEventNotificationStatus(dialogBody.querySelector("form"));
};
window.takvimPause = () => {
  cancelVoiceSave("Otomatik kayıt durduruldu. Kaydet’e dokun.");
};
window.takvimVoiceDraft = () => {
  if (Platform.kind === "android" && stored) readVoiceDraft().catch(notifyFailure);
};
window.takvimCalendarChanged = () => {
  if (Platform.kind === "android") refreshStoredCalendar().catch(notifyFailure);
};
