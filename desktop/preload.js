const { contextBridge, ipcRenderer } = require("electron");

// The only things the screens may ask of the computer. They get no files, no programs and no network of their own.
contextBridge.exposeInMainWorld("whatzifyDesktop", {
  platform: process.platform,
  storage: {
    getItemAsync: (name) => ipcRenderer.invoke("vault:get", name),
    setItemAsync: (name, value) => ipcRenderer.invoke("vault:set", name, value),
    deleteItemAsync: (name) => ipcRenderer.invoke("vault:remove", name),
  },
  /** Calls back when an alert was clicked: the chats should open. Returns how to stop listening. */
  onOpenChats: (open) => {
    const heard = () => open();
    ipcRenderer.on("open-chats", heard);
    return () => ipcRenderer.removeListener("open-chats", heard);
  },
});
