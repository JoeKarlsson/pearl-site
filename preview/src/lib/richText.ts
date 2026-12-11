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
  value?: string;
};
export type RichContent = string | { type: string; children: RichNode[] };

export const toTree = async (content: RichContent): Promise<RichNode[]> => {
  if (typeof content !== 'string') return content.children;
  // loaded only here: in the editor's Cloudflare route the content already arrives as a tree
  const { parseMDX } = await import('@tinacms/mdx');
  // MDX reads { as the start of code, and Tina saves a { she types as it is, so "hello {" can't be read back;
  // escaped, it's just a brace (her embeds use quotes, never braces)
  const escaped = content.replace(/(?<!\\)[{}]/g, '\\$&');
  return (parseMDX(escaped, pageField as never, (url) => url) as { children: RichNode[] }).children;
};

// A link she types goes to a web address, an email or a page on this site. A bare `instagram.com/...` gets its
// https:// as a browser would, a bare email address its mailto:; anything else (a `javascript:` URL) stops the build instead of going live.
export const safeHref = (url = '') => {
  if (/^(https?:\/\/|mailto:|#)/.test(url) || /^\/(?!\/)/.test(url)) return url;
  if (/^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(url)) return `https://${url}`;
  if (/^[^\s@:/]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/i.test(url)) return `mailto:${url}`;
  throw new Error(`A link in the editor's text goes to "${url}": start it with https://, mailto: or / for a page on this site`);
};

const textOf = (node: RichNode): string => node.text ?? (node.children ?? []).map(textOf).join('');

// The page's first paragraph as plain text, for its description in search results and link previews.
export const firstParagraph = async (content: RichContent) => {
  const paragraph = (await toTree(content)).find((n) => n.type === 'p');
  // none (a page that's only a list): the layout describes it with her tagline
  return paragraph && textOf(paragraph);
};
