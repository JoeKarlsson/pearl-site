// A piece's width on the home desk from its share of the window (N), so it stops growing past a 2000px window and
// shrinks with a short one (Desk.astro's jewels, DeskPiecesBody's links).
export const deskWidth = (w: number) => `min(${w}cqi, ${w * 20}px, ${w * 1.3}svh)`;
