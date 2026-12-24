import { AppError } from './errors.ts';

export type DetectedImageFormat = 'jpg' | 'png' | 'webp';

// Safe ceiling under Vercel proxy / Edge Function 256MB memory constraints
export const MAX_IMAGE_BYTES = Math.floor(3.8 * 1024 * 1024);
export const MAX_RECEIPT_BYTES = Math.floor(3.8 * 1024 * 1024);

/**
 * Validates actual image magic bytes instead of trusting client MIME type or filename.
 */
export function detectImageFormat(bytes: Uint8Array): DetectedImageFormat | null {
  if (!bytes || bytes.length < 12) return null;

  // JPEG: FF D8 FF
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) {
    return 'jpg';
  }

  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return 'png';
  }

  // WebP: RIFF....WEBP
  const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
  const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
  if (riff === 'RIFF' && webp === 'WEBP') {
    return 'webp';
  }

  return null;
}

export async function assertValidImageFile(
  file: File | null | undefined,
  maxBytes: number,
  fieldLabelAr: string
): Promise<{ bytes: Uint8Array; format: DetectedImageFormat; mimeType: string }> {
  if (!file || !(file instanceof File) || file.size === 0) {
    throw new AppError(400, `يرجى إرفاق ${fieldLabelAr}`, 'FILE_REQUIRED');
  }
  if (file.size > maxBytes) {
    const maxMb = Math.round((maxBytes / (1024 * 1024)) * 10) / 10;
    throw new AppError(400, `حجم ${fieldLabelAr} يجب ألا يتجاوز ${maxMb} ميجابايت`, 'FILE_TOO_LARGE');
  }
  const bytes = new Uint8Array(await file.arrayBuffer());
  const format = detectImageFormat(bytes);
  if (!format) {
    throw new AppError(
      400,
      `صيغة ${fieldLabelAr} غير مدعومة. الصيغ المسموحة: JPG, PNG, WebP فقط.`,
      'INVALID_FILE_TYPE'
    );
  }
  const mimeType = format === 'jpg' ? 'image/jpeg' : `image/${format}`;
  return { bytes, format, mimeType };
}
