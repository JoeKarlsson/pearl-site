# Pearl, this is your website

This folder holds your new site: the scrapbook you picked, with the typewriter at the top, the spiral notebook, your work, your shop and your postcards. It runs under your own name and replaces the Squarespace and Canva sites.

**See it here: https://pearl-preview.joekarlsson1.workers.dev**

That's a private preview address. Search engines are told to skip it, so only people you send the link to will find it. It moves to your own domain once you buy one.

## The pages

| Page | What's on it |
|---|---|
| [Home](https://pearl-preview.joekarlsson1.workers.dev/) | The typewriter types your hello, the notebook turns its pages as you scroll, and the oracle draw pairs a quote with a piece of your art |
| [My work](https://pearl-preview.joekarlsson1.workers.dev/work) | Every series. Click one to see the pieces as clean tiles, uncropped, with nothing on top of them |
| [Shop](https://pearl-preview.joekarlsson1.workers.dev/shop) | Your products, each with its own "buy now" button |
| [Postcards](https://pearl-preview.joekarlsson1.workers.dev/postcards) | How to send you a postcard, with a front and back example |
| [Bibliography](https://pearl-preview.joekarlsson1.workers.dev/bibliography) | Your reading list. Every book links out |
| [About](https://pearl-preview.joekarlsson1.workers.dev/about) | Your story, with your digital garden as the last spread |
| [Contact](https://pearl-preview.joekarlsson1.workers.dev/contact) | How people reach you |

## Changing things yourself

You can change every word, photo, link, price and list on the site without touching code. You can also change the order of the menu, your series, your products and your books.

1. Go to **https://pearl-preview.joekarlsson1.workers.dev/admin/**.
2. Sign in with your TinaCMS account. You're already set up as an admin.
3. Pick a section on the left (Site details, About page, My work, Shop and so on) and make your change.
4. Press **Save**. The site updates on its own about five minutes later.

If something looks wrong after a save, tell Joe. Every save is kept, so any change can be undone.

## What's still needed from you

These are the last things the site is waiting on, and you can fill in all three in the editor:

- **A Stripe link for each product.** In Stripe, make a Payment Link for each thing you sell, then paste it into Shop → that product → "Stripe Payment Link". Until then the "buy now" buttons don't go anywhere. ([How to make a Payment Link](https://docs.stripe.com/payment-links/create))
- **Your PO box**, in Site details → "PO box". The postcards page says "PO BOX [needed]" until it's filled in.
- **Check the poem words.** The words in your poem pictures are typed out as text so screen readers can read them aloud. Look them over in My work → each poem series → "Words in the pictures". One word in "a spell for building your power" couldn't be read, so it's marked `[illegible]`.

After that, you buy your domain and Joe moves the site onto it.

## Resources

- **Your preview site:** https://pearl-preview.joekarlsson1.workers.dev
- **Your editor:** https://pearl-preview.joekarlsson1.workers.dev/admin/
- **Using the editor:** [TinaCMS editor guide](https://tina.io/docs/using-tina-editor)
- **Selling with Stripe:** [Stripe Payment Links](https://docs.stripe.com/payment-links) · [your Payment Links in Stripe](https://dashboard.stripe.com/payment-links)
- **Buying your domain:** [Cloudflare Registrar](https://www.cloudflare.com/products/registrar/) sells domains at cost, with no markup
- **Questions:** ask Joe

## For Joe

Building, deploying and testing the site: [docs/developing.md](docs/developing.md). Everything you and Joe have decided is in [DECISIONS.md](DECISIONS.md).
