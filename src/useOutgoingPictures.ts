import { useCallback, useRef, useState } from "react";
import { choosePhotos } from "./photoIo";
import { sendInOrder } from "./pickedPhotos";

/** The pictures being looked at before they go out. `total` is how many there were at the start, so the heading can say "2 of 3". */
export type Outgoing = { photos: string[]; total: number; caption: string; from: "copied" | "gallery" };

type Deps = {
  /** Sends one picture. True when the server took it; otherwise the reason is already on the screen. */
  sendOne: (photo: string, caption: string) => Promise<boolean>;
  /** The caption went out with a picture, so the text typed in the chat box is used up. */
  onCaptionSent: () => void;
  /** The preview closed, sent or not. `first` is the picture it opened with. */
  onClosed: (first: string, from: Outgoing["from"]) => void;
  onAllSent: () => void;
  notice: (text: string | null) => void;
};

export const GALLERY_PROBLEM = "Your photos could not be opened. Please try again.";

/** Everything between choosing pictures and their being sent: the preview's contents, taking one out, and sending them in order. Nothing goes out until you press Send. */
export function useOutgoingPictures({ sendOne, onCaptionSent, onClosed, onAllSent, notice }: Deps) {
  const [outgoing, setOutgoing] = useState<Outgoing | null>(null);
  const [choosing, setChoosing] = useState(false);
  const [sending, setSending] = useState(false);
  const busy = useRef({ choosing: false, sending: false }); // read at once, so a quick second tap starts nothing
  const set = useRef({ id: 0, first: "" }); // which set of pictures is open: a new number each time one opens or closes, so sending an old set stops there

  const open = useCallback((photos: string[], from: Outgoing["from"], caption: string) => {
    set.current = { id: set.current.id + 1, first: photos[0] ?? "" };
    setOutgoing({ photos, total: photos.length, caption, from });
  }, []);

  /** `caption` is asked for when the photos are ready, because you may have typed in the meantime. */
  const choose = useCallback(async (caption: () => string) => {
    if (busy.current.choosing) return;
    busy.current.choosing = true; setChoosing(true); notice(null);
    try {
      const got = await choosePhotos();
      if (!got) return;
      notice(got.problem);
      if (got.photos.length > 0) open(got.photos, "gallery", caption());
    } catch {
      notice(GALLERY_PROBLEM);
    } finally {
      busy.current.choosing = false; setChoosing(false);
    }
  }, [notice, open]);

  const setCaption = useCallback((caption: string) => setOutgoing((now) => (now ? { ...now, caption } : now)), []);
  const remove = useCallback((index: number) => setOutgoing((now) => (now && now.photos.length > 1 ? { ...now, photos: now.photos.filter((_, i) => i !== index), total: now.total - 1 } : now)), []);

  /** Also while sending: the ones that have not gone out yet are then not sent. */
  const close = () => {
    if (!outgoing) return;
    const { id, first } = set.current;
    set.current = { id: id + 1, first: "" };
    setOutgoing(null); notice(null);
    onClosed(first, outgoing.from);
  };

  const send = async () => {
    if (!outgoing || busy.current.sending) return;
    busy.current.sending = true; setSending(true);
    const caption = outgoing.caption.trim();
    const mine = set.current.id;
    const stillOpen = () => set.current.id === mine;
    try {
      const all = await sendInOrder(outgoing.photos, caption, sendOne, (left) => {
        if (caption && left.length === outgoing.photos.length - 1) onCaptionSent(); // once, with the first picture
        if (left.length > 0 && stillOpen()) setOutgoing((now) => (now ? { ...now, photos: left, caption: "" } : now)); // the caption went with the first one
      }, () => !stillOpen());
      if (!all) return; // the preview stays open with the ones left, and says why
      if (stillOpen()) close();
      onAllSent();
    } finally {
      busy.current.sending = false; setSending(false);
    }
  };

  return { outgoing, choosing, sending, open, choose, setCaption, remove, close, send };
}
