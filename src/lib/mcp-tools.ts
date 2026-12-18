import type { McpToolDef } from '@mf/core/mcp';
import { SITE } from '../config/site';
import {
  computeSteamWaterfall,
  STEAM_SCENARIOS,
  getScenarioBySlug,
  buildCalcQuery,
  type ValveTierMode,
} from '../data/steam';

export const SITE_MCP_QUERIES: string[] = [
  'Calculate Steam developer net revenue from review count or unit sales after VAT, refunds, regional discounts, and Valve 30/25/20% tiers',
  'Estimate Steam unit sales from paid review count using genre-calibrated Boxleiter multipliers (20x–55x)',
  'Look up Steam revenue benchmark scenarios (100, 500, 1,000, 5,000, 10,000 reviews, roguelike, cozy sim, horror, strategy, publisher deals)',
];

export const SITE_MCP_TOOLS: McpToolDef[] = [
  {
    name: 'calculate_steam_net_revenue',
    title: 'Calculate Steam Net Revenue Waterfall',
    description:
      'Compute full gross-to-net Steam developer take-home after regional/sale discounts, refunds, VAT/GST, Valve tiered cut (30% / 25% >$10M / 20% >$50M), US tax treaty withholding, and publisher split. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        mode: {
          type: 'string',
          enum: ['reviews', 'units'],
          description: 'Use "reviews" for Boxleiter estimation or "units" for direct unit sales (default "reviews").',
        },
        reviews: {
          type: 'number',
          description: 'Paid Steam review count (10–250000). Used when mode is "reviews".',
        },
        units: {
          type: 'number',
          description: 'Direct unit sales count (100–10000000). Used when mode is "units".',
        },
        priceUsd: {
          type: 'number',
          description: 'US MSRP list price in USD (1.99–69.99, default 19.99).',
        },
        boxleiterMultiplier: {
          type: 'number',
          description: 'Boxleiter sales-per-review multiplier (20–55, default 35).',
        },
        refundRatePct: {
          type: 'number',
          description: 'Steam refund rate percentage (5–15, default 8).',
        },
        regionalDiscountPct: {
          type: 'number',
          description: 'Combined regional pricing & seasonal sale discount % off US MSRP (15–55, default 28).',
        },
        vatPct: {
          type: 'number',
          description: 'Blended global VAT/GST percentage deducted before Valve share (8–15, default 10).',
        },
        valveTierMode: {
          type: 'string',
          enum: ['auto', '30', '25', '20'],
          description: 'Valve tier calculation mode ("auto" applies marginal 30%/25%/20% at $10M/$50M).',
        },
        withholdingPct: {
          type: 'number',
          enum: [0, 10, 30],
          description: 'US tax treaty withholding % applied to 34% US-sourced share (0, 10, or 30; default 0).',
        },
        publisherSplitPct: {
          type: 'number',
          description: 'Publisher revenue share % on post-Valve net (0–50, default 0).',
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    handler: (args) => {
      const result = computeSteamWaterfall({
        mode: args.mode === 'units' ? 'units' : 'reviews',
        reviews: args.reviews !== undefined ? Number(args.reviews) : undefined,
        units: args.units !== undefined ? Number(args.units) : undefined,
        priceUsd: args.priceUsd !== undefined ? Number(args.priceUsd) : undefined,
        boxleiterMultiplier: args.boxleiterMultiplier !== undefined ? Number(args.boxleiterMultiplier) : undefined,
        refundRatePct: args.refundRatePct !== undefined ? Number(args.refundRatePct) : undefined,
        regionalDiscountPct: args.regionalDiscountPct !== undefined ? Number(args.regionalDiscountPct) : undefined,
        vatPct: args.vatPct !== undefined ? Number(args.vatPct) : undefined,
        valveTierMode: (args.valveTierMode as ValveTierMode) || 'auto',
        withholdingPct: (Number(args.withholdingPct) === 30 ? 30 : Number(args.withholdingPct) === 10 ? 10 : 0) as 0 | 10 | 30,
        publisherSplitPct: args.publisherSplitPct !== undefined ? Number(args.publisherSplitPct) : undefined,
      });
      return {
        ...result,
        calculatorUrl: `${SITE.url}${buildCalcQuery({
          mode: result.mode,
          reviews: result.reviews,
          units: result.estimatedUnits,
          priceUsd: result.priceUsd,
          boxleiterMultiplier: result.boxleiterMultiplier,
        })}`,
      };
    },
  },
  {
    name: 'estimate_sales_from_reviews',
    title: 'Estimate Steam Unit Sales From Reviews (Boxleiter)',
    description:
      'Estimate low, median, and high Steam unit sales and net developer payout from a paid Steam review count and genre profile. Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        reviews: {
          type: 'number',
          description: 'Paid Steam store review count (10–250000).',
        },
        priceUsd: {
          type: 'number',
          description: 'US MSRP list price in USD (1.99–69.99, default 19.99).',
        },
        genre: {
          type: 'string',
          enum: ['classic-indie', 'roguelike', 'cozy-sim', 'strategy', 'horror', 'mainstream-aa'],
          description: 'Genre preset controlling Boxleiter multiplier and refund baseline.',
        },
      },
      required: ['reviews'],
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    handler: (args) => {
      const genreMap: Record<string, { mult: number; refund: number; regional: number }> = {
        'classic-indie': { mult: 35, refund: 8, regional: 28 },
        roguelike: { mult: 30, refund: 7, regional: 26 },
        'cozy-sim': { mult: 42, refund: 6, regional: 25 },
        strategy: { mult: 28, refund: 6.5, regional: 24 },
        horror: { mult: 35, refund: 13, regional: 30 },
        'mainstream-aa': { mult: 48, refund: 8.5, regional: 30 },
      };
      const gKey = String(args.genre || 'classic-indie');
      const preset = genreMap[gKey] || genreMap['classic-indie'];
      const wf = computeSteamWaterfall({
        mode: 'reviews',
        reviews: Number(args.reviews),
        priceUsd: args.priceUsd !== undefined ? Number(args.priceUsd) : 19.99,
        boxleiterMultiplier: preset.mult,
        refundRatePct: preset.refund,
        regionalDiscountPct: preset.regional,
      });
      return {
        genre: gKey,
        reviews: wf.reviews,
        boxleiterMultiplier: wf.boxleiterMultiplier,
        estimatedUnits: wf.estimatedUnits,
        unitRange: {
          low: Math.round(wf.estimatedUnits * 0.78),
          high: Math.round(wf.estimatedUnits * 1.22),
        },
        effectiveGrossUsd: Math.round(wf.effectiveGrossUsd),
        developerNetUsd: Math.round(wf.developerNetUsd),
        netRangeUsd: {
          low: Math.round(wf.lowBandNetUsd),
          high: Math.round(wf.highBandNetUsd),
        },
        keptPctOfEffectiveGross: Number(wf.keptPctOfEffectiveGross.toFixed(1)),
      };
    },
  },
  {
    name: 'lookup_steam_scenario',
    title: 'Look Up Steam Revenue Benchmark Scenario',
    description:
      'Retrieve a pre-modeled Steam revenue benchmark scenario by slug (or list all 10 scenarios when slug is omitted). Read-only.',
    inputSchema: {
      type: 'object',
      properties: {
        slug: {
          type: 'string',
          description: 'Scenario slug such as "1000-steam-reviews-revenue" or "indie-roguelike-revenue". Leave empty to list all.',
        },
      },
    },
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: false,
    },
    handler: (args) => {
      const slug = String(args.slug || '').trim();
      if (!slug) {
        return {
          count: STEAM_SCENARIOS.length,
          scenarios: STEAM_SCENARIOS.map((s) => {
            const wf = computeSteamWaterfall(s.input);
            return {
              slug: s.slug,
              title: s.title,
              category: s.category,
              url: `${SITE.url}/scenarios/${s.slug}/`,
              reviews: s.input.reviews,
              priceUsd: s.input.priceUsd,
              estimatedUnits: wf.estimatedUnits,
              developerNetUsd: Math.round(wf.developerNetUsd),
            };
          }),
        };
      }
      const found = getScenarioBySlug(slug);
      if (!found) {
        return {
          error: 'Scenario not found',
          availableSlugs: STEAM_SCENARIOS.map((s) => s.slug),
        };
      }
      const wf = computeSteamWaterfall(found.input);
      return {
        slug: found.slug,
        title: found.title,
        category: found.category,
        url: `${SITE.url}/scenarios/${found.slug}/`,
        summary: found.uniqueIntro,
        inputs: found.input,
        waterfall: wf,
      };
    },
  },
];
