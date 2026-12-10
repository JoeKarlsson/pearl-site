// Catalog call numbers, set in Pearl Stamp Circle (it has letters only, no digits).
export const callNumber = (slug: string) =>
  slug.split('-').map((word) => word[0]).join('').padEnd(2, 'x').slice(0, 3);
