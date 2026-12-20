"use strict";

window.TakvimPlatform = (() => {
  const desktop = window.TakvimDesktop;
  const android = window.TakvimAndroid;
  const pending = new Map();
  let requestId = 0;

  window.takvimAndroidResult = (id, result) => {
    const request = pending.get(id);
    if (!request) return;
    pending.delete(id);
    if (result.error) request.reject(new Error(result.error));
    else request.resolve(result.value);
  };

  return {
    kind: desktop ? "windows" : android ? "android" : "preview",
    async call(operation, argument = null) {
      if (desktop) {
        const result = await desktop.call(operation, argument);
        if (result.error) throw new Error(result.error);
        return result.value;
      }
      if (android) {
        return new Promise((resolve, reject) => {
          const id = String(++requestId);
          pending.set(id, { resolve, reject });
          try {
            android.call(id, operation, JSON.stringify(argument));
          } catch (error) {
            pending.delete(id);
            reject(error);
          }
        });
      }
      throw new Error("Bu işlem kurulu uygulamada kullanılabilir.");
    },
    onCalendar(listener) {
      desktop?.onCalendar(listener);
    },
  };
})();
