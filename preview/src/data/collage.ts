// The collage's small pieces: the bows, gems and pearls down every page's margins (Scatter.astro), and on the corners of
// her pictures on the everything board (EverythingBody.astro), at the same sizes, so the board's jewels match the rest of
// the site ("why are the Tchotchkis so much bigger on this page than any other pages?", Joe, 2026-12-15).
const bows = ['bow-velvet-red', 'bow-velvet-wine', 'bow-orange'];
const gems = ['gem-ruby', 'gem-pink-oval', 'heart-gem-yellow', 'flower-crystal', 'flower-crystal-pink', 'sequin', 'star-gold-big', 'star-chrome-small'];
const pearls = ['pearl-blob', 'pearl-heart', 'star-pearl', 'star-pearl-small', 'stars-pearl-pair'];
// kind: [names, share, smallest px, largest px]. Mostly gems: "We're also very bow heavy. I want more gems" (Joe, 2026-12-11)
export const kinds = [[bows, 0.15, 110, 170], [gems, 0.55, 50, 90], [pearls, 0.3, 40, 80]] as const;

// Her bigger things, which get a spot of their own on the everything board, as the typewriter, scissors and camera do on
// her vision board. Paths under public/kit. The rose, black satin bow and red tape are cut from her board (licensed, Joe, 2026-12-15).
export const boardThings = ['ref/typewriter', 'ref/camera-super8', 'ref/scissors', 'ref/rose', 'ref/shell', 'oyster', 'ref/bow-satin-black',
  'ref/lips', 'ref/notepad', 'ref/postcard-back-1', 'ref/postcard-back-2', 'collage-flower-bw', 'garden-flower', 'envelope', 'ref/bow-velvet-red',
  'ref/notebook-spread', 'ref/tape-red-square', 'star-chrome-black', 'ref/stars-pearl-pair', 'ref/bow-velvet-wine',
  'ref/blob-05', 'ref/blob-14', 'ref/blob-25', 'ref/blob-36', 'ref/blob-44'];
