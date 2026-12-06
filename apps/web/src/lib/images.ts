// Product images are stored as R2 keys ("products/<uuid>.png") and served by
// the API under /files. Older products may still hold a data: URL.
export const imageSrc = (imageUrl?: string | null): string | undefined => {
  if (!imageUrl) return undefined;
  if (/^(data:image\/|https?:\/\/)/.test(imageUrl)) return imageUrl;
  return `/api/files/${imageUrl}`;
};
