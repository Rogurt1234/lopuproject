/** A prepared image variant (contract v46): the backend's own copy of a publisher image at one size. */
export type ImageVariant = { url: string; width: number; height: number };

/** The variant for a story's image slot: a landscape one at least this wide (the wall's slot is about 640 px). */
const IMAGE_MIN_WIDTH = 960;

/**
 * The image a story shows: the smallest prepared landscape variant that is wide enough; a story whose variant list is
 * empty has no usable image and keeps the text layout. Items from before v46 carry only the publisher's `imageUrl`.
 */
export type ChosenImage = { url: string; width?: number; height?: number };

export function storyImage(images: ImageVariant[] | null | undefined, fallback: string | null): ChosenImage | null {
  if (!images) return fallback ? { url: fallback } : null;
  const landscape = images.filter((image) => image.width > image.height).sort((a, b) => a.width - b.width);
  const chosen = landscape.find((image) => image.width >= IMAGE_MIN_WIDTH) ?? landscape[landscape.length - 1];
  return chosen ? { url: chosen.url, width: chosen.width, height: chosen.height } : null;
}
