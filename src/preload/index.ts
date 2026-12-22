import { contextBridge, ipcRenderer } from "electron";

// The only bridge between the manager UI and the main process.
contextBridge.exposeInMainWorld("wa", {
  list: () => ipcRenderer.invoke("apps:list"),
  save: (input: unknown) => ipcRenderer.invoke("apps:save", input),
  remove: (id: string) => ipcRenderer.invoke("apps:remove", id),
  launch: (id: string) => ipcRenderer.invoke("apps:launch", id),
  detectIcon: (url: string) => ipcRenderer.invoke("icon:detect", url),
  pickIcon: () => ipcRenderer.invoke("icon:pick"),
  iconOf: (id: string) => ipcRenderer.invoke("icon:of", id),
  certList: () => ipcRenderer.invoke("certs:list"),
  certPick: () => ipcRenderer.invoke("certs:pick"),
  certImport: (password: string) => ipcRenderer.invoke("certs:import", password),
  certRemove: (nickname: string) => ipcRenderer.invoke("certs:remove", nickname),
  permDefaults: () => ipcRenderer.invoke("perm:defaults"),
  listsGet: () => ipcRenderer.invoke("lists:get"),
  listsToggle: (id: string, on: boolean) => ipcRenderer.invoke("lists:toggle", id, on),
  listsAdd: (name: string, url: string) => ipcRenderer.invoke("lists:add", name, url),
  listsRemove: (id: string) => ipcRenderer.invoke("lists:remove", id),
  listsUpdate: (id: string) => ipcRenderer.invoke("lists:update", id),
  aboutGet: () => ipcRenderer.invoke("about:get"),
  aboutOpen: (key: string) => ipcRenderer.invoke("about:open", key),
  backupExport: (prefs: Record<string, string>) => ipcRenderer.invoke("backup:export", prefs),
  backupPick: () => ipcRenderer.invoke("backup:pick"),
  backupRestore: (mode: string) => ipcRenderer.invoke("backup:restore", mode),
  settingsGet: () => ipcRenderer.invoke("settings:get"),
  settingsSet: (s: unknown) => ipcRenderer.invoke("settings:set", s),
  pickFolder: () => ipcRenderer.invoke("settings:pickFolder"),
  spellLanguages: () => ipcRenderer.invoke("spell:languages"),
  strings: (lang: string) => ipcRenderer.invoke("i18n:get", lang),
  languages: () => ipcRenderer.invoke("i18n:languages"),
  systemLang: () => ipcRenderer.invoke("i18n:system")
});
