# SteamNetCalc

Calculate Steam developer net revenue after regional pricing, refunds, VAT, Valve 30/25/20% tiers, US tax treaty withholding, and publisher splits.

**Live Web App:** [https://steamnetcalc.com/](https://steamnetcalc.com/)

## Key Highlights
- **Free & Browser-First**: Runs directly in the browser with zero signup required.
- **Fast Edge Delivery**: Built with Astro static generation and Cloudflare Workers.
- **Read-Only MCP Server**: Exposes a public Streamable HTTP Model Context Protocol endpoint at `https://steamnetcalc.com/mcp` (server card: `https://steamnetcalc.com/mcp/server-card`).

## Local Development
```bash
npm install
npm run dev
npm run build
```

## Configuration
Copy `wrangler.toml` / `wrangler.jsonc` placeholders (`YOUR_CLOUDFLARE_ACCOUNT_ID`, `YOUR_D1_DATABASE_ID`) to your own Cloudflare account before deploying.

---
Website: https://steamnetcalc.com/
