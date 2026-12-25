// the Worker's secrets (cf workers secrets update), read by server routes through cloudflare:workers
declare module 'cloudflare:workers' {
  export const env: { STRIPE_CHECKOUT_KEY?: string };
}
