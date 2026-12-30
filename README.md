# Queen L

Queen L storefront and admin dashboard, prepared for Cloudflare Workers with a dedicated D1 database.

## Local preview

```sh
npm install
npm run dev
```

## Cloudflare deployment

1. Sign in to the Cloudflare account with ID `27e29843ddf72cfb966f59edc8d1cb73` using Wrangler.
2. The dedicated `queen-l` D1 database is already created and configured in `wrangler.jsonc`.
3. Apply the schema with `npx wrangler d1 migrations apply queen-l --remote`.
4. Set the initial admin password with `npx wrangler secret put ADMIN_PASSWORD`.
5. Deploy with `npm run deploy`.

The Worker serves the storefront and admin dashboard and stores orders and settings in D1. Local order logs, local environment files, and the `private/` directory are excluded from Git.
