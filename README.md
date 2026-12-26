This is a [Next.js](https://nextjs.org) project bootstrapped with [`create-next-app`](https://nextjs.org/docs/app/api-reference/cli/create-next-app).

## Getting Started

First, run the development server:

```bash
npm run dev
# or
yarn dev
# or
pnpm dev
# or
bun dev
```

Open [http://localhost:3000](http://localhost:3000) with your browser to see the result.

You can start editing the page by modifying `app/page.tsx`. The page auto-updates as you edit the file.

This project uses [`next/font`](https://nextjs.org/docs/app/building-your-application/optimizing/fonts) to automatically optimize and load [Geist](https://vercel.com/font), a new font family for Vercel.

## Learn More

To learn more about Next.js, take a look at the following resources:

- [Next.js Documentation](https://nextjs.org/docs) - learn about Next.js features and API.
- [Learn Next.js](https://nextjs.org/learn) - an interactive Next.js tutorial.

You can check out [the Next.js GitHub repository](https://github.com/vercel/next.js) - your feedback and contributions are welcome!

## Deploy on Vercel

The easiest way to deploy your Next.js app is to use the [Vercel Platform](https://vercel.com/new?utm_medium=default-template&filter=next.js&utm_source=create-next-app&utm_campaign=create-next-app-readme) from the creators of Next.js.

Check out our [Next.js deployment documentation](https://nextjs.org/docs/app/building-your-application/deploying) for more details.

## GLTchip Designer access notifications

The designer uses Upstash Redis for one-time codes and approved browser sessions. Configure
`UPSTASH_REDIS_REST_URL` and `UPSTASH_REDIS_REST_TOKEN` in the server environment.

For WhatsApp owner notifications, configure:

| Variable | Value |
| --- | --- |
| `GLTCHIP_WHATSAPP_TOKEN` | Meta access token with the `whatsapp_business_messaging` permission |
| `GLTCHIP_WHATSAPP_PHONE_NUMBER_ID` | Meta Phone Number ID of the WhatsApp Business sender |
| `GLTCHIP_WHATSAPP_TO` | Owner's WhatsApp number, including country code |
| `GLTCHIP_WHATSAPP_TEMPLATE` | Approved template name, defaults to `gltchip_access_request` |
| `GLTCHIP_WHATSAPP_TEMPLATE_LANGUAGE` | Exact approved locale, defaults to `en` |
| `GLTCHIP_WHATSAPP_GRAPH_VERSION` | Graph API version, defaults to `v25.0` |

Use an approved text template with three positional body variables in this order:
requester name, requester WhatsApp number, and approval code. Example body:

> New GLTchip Designer access request from {{1}}. Requester WhatsApp: {{2}}.
> Approval code: {{3}}. Forward the code to the requester if approved.

Email notifications use the website SMTP configuration and go to
`enquiries@goldlight.co.in` by default. Set `GLTCHIP_ACCESS_EMAIL` to override
that inbox. Replies go to the email address entered by the requester.
