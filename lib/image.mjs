export function toBase64(bytes) {
  let s = "";
  for (let i = 0; i < bytes.length; i += 8192) s += String.fromCharCode(...bytes.subarray(i, i + 8192));
  return btoa(s);
}

/** Bytes of a base64 text, or null if the text is not valid base64. */
export function fromBase64(text) {
  try {
    return Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
  } catch {
    return null;
  }
}

async function draw(blob) {
  const bitmap = await createImageBitmap(blob);
  const canvas = Object.assign(document.createElement("canvas"), { width: bitmap.width, height: bitmap.height });
  const context = canvas.getContext("2d", { willReadFrequently: true });
  context.drawImage(bitmap, 0, 0);
  return [canvas, context.getImageData(0, 0, bitmap.width, bitmap.height).data];
}

/**
 * The image as WebP, or null if that would not make it smaller. With lossy = false, also null if any pixel
 * would change. `candidate` is a lossless version made in advance; its pixels are compared in the same way.
 */
export async function toWebp(blob, lossy, candidate = null) {
  const [canvas, before] = await draw(blob);
  const webp = (!lossy && candidate) || await new Promise((done) => canvas.toBlob(done, "image/webp", lossy ? 0.85 : 1));
  if (webp?.type !== "image/webp" || webp.size >= blob.size) return null;
  if (lossy) return webp;
  const [, after] = await draw(webp);
  return before.length === after.length && before.every((x, i) => x === after[i]) ? webp : null;
}
