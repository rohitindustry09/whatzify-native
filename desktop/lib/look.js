/** Small things only a computer has: thin scroll bars, and a message box that grows with what you type. */
const LOOK = `
textarea { field-sizing: content; }
input, textarea { outline: none; }
::-webkit-scrollbar { width: 10px; height: 10px; }
::-webkit-scrollbar-track, ::-webkit-scrollbar-corner { background: transparent; }
::-webkit-scrollbar-thumb { background: #c9c9c9; background-clip: content-box; border: 2px solid transparent; border-radius: 8px; }
::-webkit-scrollbar-thumb:hover { background-color: #a3a3a3; }
`;

module.exports = { LOOK };
