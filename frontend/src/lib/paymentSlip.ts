export function getPaymentSlipError(file: Pick<File, 'size' | 'type'>): string | null {
  if (file.size <= 0) {
    return 'Please select a non-empty image or PDF receipt.';
  }
  if (file.size > 3 * 1024 * 1024) {
    return 'Image size is large — max 3MB image for upload is allowed.';
  }
  const allowed = [
    'image/jpeg',
    'image/jpg',
    'image/png',
    'image/webp',
    'image/gif',
    'image/heic',
    'image/heif',
    'image/avif',
    'image/bmp',
    'image/tiff',
    'application/pdf',
    'application/octet-stream',
  ];
  if (!file.type || !allowed.includes(file.type.toLowerCase())) {
    return 'Only image formats (JPG, PNG, WebP, iPhone HEIC, AVIF, GIF, BMP, TIFF) or PDF are allowed.';
  }
  return null;
}
