"use strict";
const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("TakvimDesktop", {
  call: (operation, argument) => ipcRenderer.invoke("takvim:" + operation, argument),
  onCalendar: (listener) => ipcRenderer.on("takvim:updated", (_event, state) => listener(state)),
});
