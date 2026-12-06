import { toBlob, toPng } from 'html-to-image';

function ensurePngFilename(filename) {
  const clean = String(filename || 'JPS_Share_Card')
    .trim()
    .replace(/[^a-zA-Z0-9._-]+/g, '_');
  return clean.toLowerCase().endsWith('.png') ? clean : `${clean}.png`;
}

async function waitForImagesInElement(element) {
  if (!element || typeof element.querySelectorAll !== 'function') return;
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    try {
      await document.fonts.ready;
    } catch {
      // Ignore font readiness errors
    }
  }

  const imgs = Array.from(element.querySelectorAll('img'));
  await Promise.all(
    imgs.map(
      (img) =>
        new Promise((resolve) => {
          if (img.complete && img.naturalWidth >= 0) {
            resolve();
            return;
          }
          const done = () => {
            img.onload = null;
            img.onerror = null;
            resolve();
          };
          img.onload = done;
          img.onerror = done;
          setTimeout(done, 3000);
        })
    )
  );
}

function getCaptureConfig(element, { pixelRatio = 2.5, width, backgroundColor = '#ffffff' } = {}) {
  const resolvedWidth = width || element.offsetWidth || 800;
  const resolvedHeight = element.offsetHeight || undefined;

  return {
    pixelRatio,
    backgroundColor,
    width: resolvedWidth,
    height: resolvedHeight,
    cacheBust: true,
    style: {
      transform: 'none',
      transformOrigin: 'top left',
      margin: '0',
    },
  };
}

function canvasToBlob(canvas) {
  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Could not convert canvas to PNG blob.'));
    }, 'image/png');
  });
}

function triggerFileDownload(href, pngFilename) {
  const link = document.createElement('a');
  link.download = pngFilename;
  link.href = href;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates a high-resolution PNG Blob from a DOM element or HTMLCanvasElement.
 */
export async function renderElementToPngBlob(
  elementOrCanvas,
  options = {}
) {
  if (!elementOrCanvas) {
    throw new Error('Card preview element is not ready yet.');
  }

  if (
    typeof HTMLCanvasElement !== 'undefined' &&
    elementOrCanvas instanceof HTMLCanvasElement
  ) {
    return canvasToBlob(elementOrCanvas);
  }

  await waitForImagesInElement(elementOrCanvas);
  const blob = await toBlob(
    elementOrCanvas,
    getCaptureConfig(elementOrCanvas, options)
  );
  if (!blob) {
    throw new Error('Could not generate PNG image.');
  }
  return blob;
}

/**
 * Direct 1-click download of a DOM element (or canvas) as a high-res PNG file.
 */
export async function downloadBrandedPngCard({
  element,
  elementOrCanvas,
  filename = 'JPS_Report_Card',
  pixelRatio = 2.5,
  width,
}) {
  const target = elementOrCanvas || element;
  if (!target) {
    throw new Error('Card preview element is not ready yet.');
  }

  const pngFilename = ensurePngFilename(filename);

  if (
    typeof HTMLCanvasElement !== 'undefined' &&
    target instanceof HTMLCanvasElement
  ) {
    triggerFileDownload(target.toDataURL('image/png'), pngFilename);
    return { filename: pngFilename };
  }

  await waitForImagesInElement(target);
  const dataUrl = await toPng(
    target,
    getCaptureConfig(target, { pixelRatio, width })
  );
  triggerFileDownload(dataUrl, pngFilename);
  return { filename: pngFilename };
}

/**
 * Smart WhatsApp share helper:
 * - Mobile (navigator.canShare with files): shares PNG File directly in 1 tap.
 * - Desktop / unsupported browsers: downloads the crisp PNG file, fires toast callback,
 *   and opens WhatsApp Web / wa.me with optional prefilled caption.
 */
export async function shareBrandedPngCard({
  elementOrCanvas,
  element,
  filename = 'JPS_Report_Card',
  title = 'Jateswar Pragati Sangha',
  caption = '',
  phone = '',
  pixelRatio = 2.5,
  width,
  openWhatsAppOnFallback = true,
  onToast,
}) {
  const target = elementOrCanvas || element;
  const pngFilename = ensurePngFilename(filename);
  const blob = await renderElementToPngBlob(target, { pixelRatio, width });
  const file = new File([blob], pngFilename, { type: 'image/png' });

  const canNativeShareFiles =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  if (canNativeShareFiles) {
    try {
      await navigator.share({
        files: [file],
        title,
        text: caption,
      });
      return {
        shared: true,
        method: 'native',
        filename: pngFilename,
        message: 'Shared PNG card successfully.',
      };
    } catch (err) {
      if (err?.name === 'AbortError') {
        return {
          shared: false,
          aborted: true,
          method: 'native',
          filename: pngFilename,
          message: '',
        };
      }
      // Fall through to desktop/download fallback if native share fails unexpectedly
    }
  }

  const blobUrl = URL.createObjectURL(blob);
  triggerFileDownload(blobUrl, pngFilename);
  setTimeout(() => URL.revokeObjectURL(blobUrl), 5000);

  const fallbackToast = 'Branded PNG downloaded — attach it in WhatsApp';
  if (typeof onToast === 'function') {
    onToast(fallbackToast);
  }

  if (openWhatsAppOnFallback && typeof window !== 'undefined') {
    const digits = String(phone || '').replace(/\D/g, '');
    const waPhone =
      digits.length === 10
        ? `91${digits}`
        : digits.length > 10
        ? digits
        : '';
    const query = caption ? `?text=${encodeURIComponent(caption)}` : '';
    const waUrl = waPhone
      ? `https://wa.me/${waPhone}${query}`
      : `https://wa.me/${query}`;
    window.open(waUrl, '_blank', 'noopener,noreferrer');
  }

  return {
    shared: false,
    downloaded: true,
    method: 'fallback',
    filename: pngFilename,
    message: fallbackToast,
  };
}
