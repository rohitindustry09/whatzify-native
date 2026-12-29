/** The menu bar. A Mac needs it for copy, paste and quit to work at all; Windows keeps it hidden until Alt is pressed. */
const menuBar = (mac) => [
  ...(mac ? [{ role: "appMenu" }] : [{ label: "File", submenu: [{ role: "close" }, { role: "quit", label: "Quit Whatzify" }] }]),
  { role: "editMenu" },
  { label: "View", submenu: [{ role: "reload" }, { type: "separator" }, { role: "resetZoom" }, { role: "zoomIn" }, { role: "zoomOut" }, { type: "separator" }, { role: "togglefullscreen" }] },
  { role: "windowMenu" },
];

/** The right-click menu: only what makes sense where you clicked. Empty means: show none. */
const rightClickMenu = ({ isEditable, selectionText, editFlags }) => {
  const picked = Boolean(selectionText && selectionText.trim());
  if (isEditable) return [{ role: "cut", enabled: editFlags.canCut }, { role: "copy", enabled: editFlags.canCopy }, { role: "paste", enabled: editFlags.canPaste }, { type: "separator" }, { role: "selectAll" }];
  return picked ? [{ role: "copy" }] : [];
};

/** The small icon beside the clock (Windows), where the app lives while its window is closed. */
const trayMenu = ({ startsWithComputer, onOpen, onStartWithComputer, onQuit }) => [
  { label: "Open Whatzify", click: onOpen },
  { label: "Start when the computer starts", type: "checkbox", checked: startsWithComputer, click: (item) => onStartWithComputer(item.checked) },
  { type: "separator" },
  { label: "Quit Whatzify", click: onQuit },
];

module.exports = { menuBar, rightClickMenu, trayMenu };
