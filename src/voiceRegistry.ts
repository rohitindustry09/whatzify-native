/** Only one voice note plays at a time: starting one stops the one that was playing. */
export function createVoiceRegistry() {
  let active: { id: string; stop: () => void } | null = null;
  return {
    claim(id: string, stop: () => void): void {
      if (active && active.id !== id) active.stop();
      active = { id, stop };
    },
    /** A voice note that finished, or was stopped, lets go. A different one that took over meanwhile is left alone. */
    release(id: string): void {
      if (active?.id === id) active = null;
    },
  };
}

export const voices = createVoiceRegistry();
