// A notebook page Pearl writes in one box (tina/schema.ts `richPage`). Tina keeps it in the JSON file as Markdown
// and hands the editor a tree of nodes; the built site parses the Markdown with Tina's own parser, so both read it
// the same way. components/RichText.astro renders the tree.
import { pageField } from '../../tina/schema';

export type RichNode = {
  type: string;
  text?: string;
  url?: string;
  name?: string;
  props?: Record<string, unknown>;
  children?: RichNode[];
  bold?: boolean;
  italic?: boolean;
  message?: string;
};
export type RichContent = string | { type: string; children: RichNode[] };

export const toTree = async (content: RichContent): Promise<RichNode[]> => {
  if (typeof content !== 'string') return content.children;
  // loaded only here: in the editor's Cloudflare route the content already arrives as a tree
  const { parseMDX } = await import('@tinacms/mdx');
  return (parseMDX(content, pageField as never, (url) => url) as { children: RichNode[] }).children;
};

// A link she types goes to a web address, an email or a page on this site; anything else (a `javascript:` URL,
// a bare `instagram.com/...`) stops the build instead of going live as a broken or unsafe link.
export const safeHref = (url = '') => {
  if (/^(https?:\/\/|mailto:|#)/.test(url) || /^\/(?!\/)/.test(url)) return url;
  throw new Error(`A link in the editor's text goes to "${url}": start it with https://, mailto: or / for a page on this site`);
};

const textOf = (node: RichNode): string => node.text ?? (node.children ?? []).map(textOf).join('');

// The page's first paragraph as plain text, for its description in search results and link previews.
export const firstParagraph = async (content: RichContent) => {
  const paragraph = (await toTree(content)).find((n) => n.type === 'p');
  if (!paragraph) throw new Error('This page has no paragraph to describe it in search results');
  return textOf(paragraph);
};
