// Every bow, gem and pearl in her kit (public/kit/ref), by kind, with the name the editor shows for it. She ticks which
// ones the site uses under Site details (`tchotchkes` in src/content/settings/site.json); collage.ts and the sticker
// sheet take only the ticked ones.
export const tchotchkes = {
  bow: [['bow-velvet-red', 'red velvet bow'], ['bow-velvet-wine', 'wine velvet bow'], ['bow-orange', 'orange bow']],
  jewel: [
    ['gem-ruby', 'ruby'], ['gem-pink-oval', 'pink gem'], ['heart-gem-yellow', 'yellow heart gem'], ['flower-crystal', 'crystal flower'],
    ['flower-crystal-pink', 'pink crystal flower'], ['sequin', 'sequin'], ['star-gold-big', 'gold star'], ['star-chrome-small', 'chrome star'],
  ],
  pearl: [['pearl-blob', 'pearl'], ['pearl-heart', 'pearl heart'], ['star-pearl', 'pearl star'], ['star-pearl-small', 'little pearl star'], ['stars-pearl-pair', 'two pearl stars']],
} as const;
export const tchotchkeLabel = Object.fromEntries(Object.values(tchotchkes).flat()) as Record<string, string>;
