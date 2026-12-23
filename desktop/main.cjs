"use strict";
const { app, BrowserWindow, dialog, ipcMain, clipboard, session } = require("electron");
const path = require("node:path");
const fs = require("node:fs/promises");
const Data = require("../tasarim/calendar-data.js");
const { openStore, atomicWrite } = require("./store.cjs");
const { startLan } = require("./lan.cjs");

if (!app.requestSingleInstanceLock()) app.quit();

let window;
let listener;
let lanStarting;
const html = path.resolve(__dirname, "../tasarim/index.html");

async function createWindow() {
  const userData = app.getPath("userData");
  await fs.mkdir(userData, { recursive: true });
  const lanFile = path.join(userData, "lan-identity.json");
  const store = openStore(path.join(userData, "takvimim.json"));

  window = new BrowserWindow({
    width: 1280,
    height: 850,
    minWidth: 760,
    minHeight: 540,
    backgroundColor: "#ffffff",
    autoHideMenuBar: true,
    icon: path.resolve(__dirname, "icon.png"),
    webPreferences: {
      preload: path.join(__dirname, "preload.cjs"),
      contextIsolation: true,
      sandbox: true,
      nodeIntegration: false,
    },
  });
  window.webContents.setWindowOpenHandler(() => ({ action: "deny" }));
  window.webContents.on("will-navigate", (event) => event.preventDefault());
  session.defaultSession.setPermissionRequestHandler((_contents, _permission, callback) => callback(false));

  async function enableLan() {
    if (listener) return listener.codes();
    lanStarting ??= startLan({
      store,
      file: lanFile,
      onChange: (data) => {
        if (!window.isDestroyed()) window.webContents.send("takvim:updated", data);
      },
    })
      .then((opened) => {
        listener = opened;
      })
      .finally(() => {
        lanStarting = undefined;
      });
    await lanStarting;
    return listener.codes();
  }

  const actions = {
    load: () => store.load(),
    save: ({ revision, calendar }) => store.save(revision, calendar),
    lanInfo: () => ({ active: Boolean(listener), codes: listener?.codes() ?? [] }),
    lanStart: async () => ({ active: true, codes: await enableLan() }),
    lanStop: async () => {
      if (lanStarting) await lanStarting;
      if (listener) await listener.close();
      listener = undefined;
      return { active: false, codes: [] };
    },
    copy: (text) => {
      if (typeof text !== "string" || text.length > 4096) throw new Error("Panoya kopyalanacak veri geçersiz.");
      clipboard.writeText(text);
    },
    export: async (calendar) => {
      const value = JSON.stringify(Data.validate(calendar));
      const picked = await dialog.showSaveDialog(window, {
        title: "Takvimim yedeğini kaydet",
        defaultPath: "Takvimim-yedek.json",
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (picked.canceled) return false;
      await atomicWrite(picked.filePath, value);
      return true;
    },
    import: async () => {
      const picked = await dialog.showOpenDialog(window, {
        title: "Takvimim yedeği seç",
        properties: ["openFile"],
        filters: [{ name: "JSON", extensions: ["json"] }],
      });
      if (picked.canceled) return null;
      const file = picked.filePaths[0];
      if ((await fs.stat(file)).size > Data.MAX_BYTES) throw new Error("Takvim dosyası çok büyük.");
      return fs.readFile(file, "utf8");
    },
  };
  for (const [name, execute] of Object.entries(actions)) {
    ipcMain.handle("takvim:" + name, async (event, argument) => {
      if (event.sender !== window.webContents || event.senderFrame !== window.webContents.mainFrame) {
        throw new Error("Bu işlem uygulama içinden başlatılmalı.");
      }
      try {
        return { value: await execute(argument) };
      } catch (error) {
        return { error: error.message };
      }
    });
  }
  await window.loadFile(html);
}

app
  .whenReady()
  .then(createWindow)
  .catch((error) => {
    dialog.showErrorBox("Takvimim açılamadı", error.message);
    app.quit();
  });
app.on("second-instance", () => {
  if (!window) return;
  if (window.isMinimized()) window.restore();
  window.focus();
});
app.on("window-all-closed", () => app.quit());
