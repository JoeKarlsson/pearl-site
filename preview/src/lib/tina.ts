// Click-to-edit in the editor. A page's editable region is a body component (components/bodies) wrapped in
// <TinaIsland>; the built page renders it from the JSON files, and inside the editor Tina re-renders it from
// /tina-island/[name] (lib/islands.ts) with its own copy of the data, which carries the field paths.
import { tinaField } from '@tinacms/astro/tina-field';

// data-tina-field for one field; undefined on the built site, so visitors' HTML gets no empty attributes
export const field = (object: object | null | undefined, property?: string, index?: number) =>
  (object && tinaField(object as Parameters<typeof tinaField>[0], property as Parameters<typeof tinaField>[1], index)) || undefined;

export const islandWrapper = { tag: 'div', className: 'island' };
