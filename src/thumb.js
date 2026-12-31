// Petite vignette ; null si le navigateur ne sait pas afficher ce format.
const W = 104, H = 80;
export async function thumbnail(file) {
  let image = null, url = null;
  try { image = await createImageBitmap(file, { resizeWidth: 240, resizeQuality: 'medium' }); }
  catch {
    try { url = URL.createObjectURL(file); image = new Image(); image.src = url; await image.decode(); } catch { image = null; }
  }
  try {
    if (!image) return null;
    const w = image.naturalWidth || image.width, h = image.naturalHeight || image.height, k = Math.max(W / w, H / h);
    const c = document.createElement('canvas'); c.width = W; c.height = H;
    c.getContext('2d').drawImage(image, (W - w * k) / 2, (H - h * k) / 2, w * k, h * k);
    return c.toDataURL('image/jpeg', .7);
  } catch { return null; }
  finally { image?.close?.(); if (url) URL.revokeObjectURL(url); }
}
