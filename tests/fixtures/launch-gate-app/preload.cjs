const { contextBridge, ipcRenderer } = require("electron");

contextBridge.exposeInMainWorld("heygm", {
  app: { healthcheck: () => ipcRenderer.invoke("healthcheck") },
});
