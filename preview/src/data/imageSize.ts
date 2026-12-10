// The real width and height of an image in public/, so pages reserve its space before it loads
// (no layout shift). Paths are from the project root, where Astro runs.
import { readFileSync } from 'node:fs';
import { imageMetadata } from 'astro/assets/utils';

export async function sizeOf(publicPath: string) {
  const { width, height } = await imageMetadata(readFileSync(`public${publicPath}`));
  return { width, height };
}
