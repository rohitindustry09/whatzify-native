import * as FileSystem from "expo-file-system/legacy";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { MAX_PHOTOS, isAppCopy, preparePhotos, type EncodePhoto } from "./pickedPhotos";

/** The picker and the resizer leave copies in the app's temporary folder. They are removed at once; your gallery is never touched. */
const tidy = (uri: string): void => {
  if (isAppCopy(uri, FileSystem.cacheDirectory ?? "")) void FileSystem.deleteAsync(uri, { idempotent: true }).catch(() => undefined);
};

/**
 * The photo is scaled down while it is opened, so a 50 megapixel one is never in memory at full size. Saving it as a new JPG also drops
 * what a camera hides in a photo, such as the place it was taken.
 */
const encodePhoto: EncodePhoto = async (uri, { side, quality }) => {
  const context = ImageManipulator.manipulate(uri, { maxWidth: side, maxHeight: side });
  try {
    const image = await context.renderAsync();
    try {
      const saved = await image.saveAsync({ base64: true, compress: quality, format: SaveFormat.JPEG });
      tidy(saved.uri);
      return saved.base64 ?? "";
    } finally {
      image.release();
    }
  } finally {
    context.release();
  }
};

/**
 * Opens the phone's own photo picker and gets the chosen photos ready to send. The app only ever sees the photos you choose, so it needs
 * no permission to read your gallery. Null when you chose nothing.
 */
export async function choosePhotos(): Promise<{ photos: string[]; problem: string | null } | null> {
  const result = await ImagePicker.launchImageLibraryAsync({ mediaTypes: ["images"], allowsMultipleSelection: true, selectionLimit: MAX_PHOTOS, orderedSelection: true, quality: 1, exif: false });
  if (result.canceled || result.assets.length === 0) return null;
  const uris = result.assets.map((asset) => asset.uri);
  try {
    return await preparePhotos(uris, encodePhoto);
  } finally {
    uris.forEach(tidy);
  }
}
