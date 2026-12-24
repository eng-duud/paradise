import { getEnv } from '../config/env.ts';
import type { DetectedImageFormat } from './file-validation.ts';

export interface UploadedPublicAsset {
  url: string;
  publicId: string;
  provider: 'cloudinary';
  format: string;
}

export interface UploadedPrivateAsset {
  publicId: string;
  provider: 'cloudinary';
  format: string;
}

function bytesToHex(bytes: ArrayBuffer): string {
  return Array.from(new Uint8Array(bytes))
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function bytesToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

async function sha1Bytes(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-1', data);
  return new Uint8Array(digest);
}

/**
 * Generates Cloudinary API request signature (SHA-1 hex of sorted k=v pairs + apiSecret).
 */
export async function signCloudinaryParams(
  params: Record<string, string>,
  apiSecret: string
): Promise<string> {
  const serialized = Object.keys(params)
    .filter((k) => params[k] !== '')
    .sort()
    .map((k) => `${k}=${params[k]}`)
    .join('&');
  const digest = await crypto.subtle.digest(
    'SHA-1',
    new TextEncoder().encode(`${serialized}${apiSecret}`)
  );
  return bytesToHex(digest);
}

/**
 * Generates Cloudinary delivery URL signature for authenticated images (`s--XXXXXXXX--`).
 */
export async function signCloudinaryDeliveryPath(
  pathToSign: string,
  apiSecret: string
): Promise<string> {
  const digest = await sha1Bytes(`${pathToSign}${apiSecret}`);
  return bytesToBase64Url(digest).slice(0, 8);
}

async function uploadToCloudinary(
  bytes: Uint8Array,
  format: DetectedImageFormat,
  options: {
    folder: string;
    type: 'upload' | 'authenticated';
    accessMode?: 'authenticated';
    transformation?: string;
  }
): Promise<{ secure_url: string; public_id: string; format?: string }> {
  const env = getEnv();
  if (!env.isCloudinaryConfigured) {
    throw new Error('Cloudinary credentials are not configured.');
  }

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signedParams: Record<string, string> = {
    folder: options.folder,
    timestamp,
    type: options.type,
  };
  if (options.accessMode) signedParams.access_mode = options.accessMode;
  if (options.transformation) signedParams.transformation = options.transformation;

  const signature = await signCloudinaryParams(signedParams, env.CLOUDINARY_API_SECRET);
  const mimeType = format === 'jpg' ? 'image/jpeg' : `image/${format}`;

  const form = new FormData();
  form.append('file', new Blob([bytes as BlobPart], { type: mimeType }), `upload.${format}`);
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('signature', signature);
  for (const [key, value] of Object.entries(signedParams)) {
    form.append(key, value);
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/upload`;
  const res = await fetch(endpoint, { method: 'POST', body: form });
  if (!res.ok) {
    const body = await res.text().catch(() => '');
    throw new Error(`Cloudinary upload failed (${res.status}): ${body.slice(0, 240)}`);
  }

  const data = (await res.json()) as { secure_url?: string; public_id?: string; format?: string };
  if (!data.secure_url || !data.public_id) {
    throw new Error('Cloudinary response missing secure_url or public_id.');
  }
  return { secure_url: data.secure_url, public_id: data.public_id, format: data.format };
}

export async function uploadPublicImage(
  bytes: Uint8Array,
  format: DetectedImageFormat,
  subFolder: 'products' | 'categories' | 'banners' | 'branding' | 'payments'
): Promise<UploadedPublicAsset> {
  const env = getEnv();
  const res = await uploadToCloudinary(bytes, format, {
    folder: `${env.CLOUDINARY_FOLDER}/${subFolder}`,
    type: 'upload',
    transformation: 'q_auto,f_auto',
  });
  return {
    url: res.secure_url,
    publicId: res.public_id,
    provider: 'cloudinary',
    format: res.format || format,
  };
}

export async function uploadPrivateReceipt(
  bytes: Uint8Array,
  format: DetectedImageFormat
): Promise<UploadedPrivateAsset> {
  const env = getEnv();
  const res = await uploadToCloudinary(bytes, format, {
    folder: `${env.CLOUDINARY_FOLDER}/private-receipts`,
    type: 'authenticated',
    accessMode: 'authenticated',
  });
  return {
    publicId: res.public_id,
    provider: 'cloudinary',
    format: res.format || format,
  };
}

export async function getSignedReceiptUrl(
  publicId: string,
  format: string,
  provider: string
): Promise<string | null> {
  const env = getEnv();
  if (provider !== 'cloudinary' || !env.isCloudinaryConfigured || !publicId) {
    return null;
  }
  const cleanFormat = (format || 'jpg').replace(/^\./, '');
  const toSign = `${publicId}.${cleanFormat}`;
  const sig = await signCloudinaryDeliveryPath(toSign, env.CLOUDINARY_API_SECRET);
  return `https://res.cloudinary.com/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/authenticated/s--${sig}--/${toSign}`;
}

export async function deleteStoredAsset(
  publicId: string | null | undefined,
  deliveryType: 'upload' | 'authenticated' = 'upload'
): Promise<void> {
  if (!publicId || publicId.startsWith('local:')) return;
  const env = getEnv();
  if (!env.isCloudinaryConfigured) return;

  const timestamp = String(Math.floor(Date.now() / 1000));
  const signedParams: Record<string, string> = {
    invalidate: 'true',
    public_id: publicId,
    timestamp,
    type: deliveryType,
  };
  const signature = await signCloudinaryParams(signedParams, env.CLOUDINARY_API_SECRET);

  const form = new FormData();
  form.append('api_key', env.CLOUDINARY_API_KEY);
  form.append('signature', signature);
  for (const [key, value] of Object.entries(signedParams)) {
    form.append(key, value);
  }

  const endpoint = `https://api.cloudinary.com/v1_1/${encodeURIComponent(env.CLOUDINARY_CLOUD_NAME)}/image/destroy`;
  await fetch(endpoint, { method: 'POST', body: form }).catch(() => undefined);
}

export function getActiveStorageDriver(): 'cloudinary' | 'local' {
  return getEnv().isCloudinaryConfigured ? 'cloudinary' : 'local';
}
