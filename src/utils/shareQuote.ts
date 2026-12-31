import { toPng } from 'html-to-image';

export interface ShareQuoteOptions {
  element: HTMLElement;
  orderTitle: string;
  businessName?: string;
  customerName?: string;
  formattedTotal?: string;
}

export type ShareResult =
  | { status: 'shared' }
  | { status: 'downloaded' }
  | { status: 'cancelled' };

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .trim()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 40) || 'order'
  );
}

function dataUrlToBlob(dataUrl: string): Blob {
  const [header, base64] = dataUrl.split(',');
  const mimeMatch = header.match(/:(.*?);/);
  const mime = mimeMatch ? mimeMatch[1] : 'image/png';
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return new Blob([bytes], { type: mime });
}

function triggerDownload(dataUrl: string, filename: string): void {
  const link = document.createElement('a');
  link.download = filename;
  link.href = dataUrl;
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
}

/**
 * Generates a crisp 3x PNG from the unscaled Quote Card node.
 */
export async function generateQuotePng(element: HTMLElement): Promise<string> {
  if (document.fonts && document.fonts.ready) {
    await document.fonts.ready;
  }
  return toPng(element, {
    pixelRatio: 3,
    cacheBust: true,
    skipAutoScale: true,
  });
}

/**
 * Shares the PNG directly via the native mobile share sheet (WhatsApp, IG, etc.)
 * and gracefully falls back to a standard file download on desktop browsers.
 */
export async function shareOrDownloadQuoteCard({
  element,
  orderTitle,
  businessName,
  customerName,
  formattedTotal,
}: ShareQuoteOptions): Promise<ShareResult> {
  const filename = `quoto-${slugify(orderTitle)}.png`;
  const dataUrl = await generateQuotePng(element);
  const blob = dataUrlToBlob(dataUrl);
  const file = new File([blob], filename, { type: 'image/png' });

  const canUseNativeFileShare =
    typeof navigator !== 'undefined' &&
    typeof navigator.share === 'function' &&
    typeof navigator.canShare === 'function' &&
    navigator.canShare({ files: [file] });

  if (canUseNativeFileShare) {
    const greeting = customerName ? `Hi ${customerName}, here` : 'Here';
    const sender = businessName ? ` from ${businessName}` : '';
    const priceNote = formattedTotal ? ` (${formattedTotal})` : '';

    try {
      await navigator.share({
        files: [file],
        title: `${orderTitle || 'Order Quote'}${sender}`,
        text: `${greeting} is your quote for ${orderTitle || 'your order'}${priceNote}.`,
      });
      return { status: 'shared' };
    } catch (error) {
      if ((error as DOMException)?.name === 'AbortError') {
        return { status: 'cancelled' };
      }
      // If native share fails for a technical reason, fall back to download
      triggerDownload(dataUrl, filename);
      return { status: 'downloaded' };
    }
  }

  triggerDownload(dataUrl, filename);
  return { status: 'downloaded' };
}
