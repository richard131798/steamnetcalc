export type CalcMode = 'reviews' | 'units';
export type ValveTierMode = 'auto' | '30' | '25' | '20';

export interface SteamCalcInput {
  mode: CalcMode;
  reviews: number;
  units: number;
  priceUsd: number;
  boxleiterMultiplier: number;
  refundRatePct: number;
  regionalDiscountPct: number;
  vatPct: number;
  valveTierMode: ValveTierMode;
  withholdingPct: 0 | 10 | 30;
  publisherSplitPct: number;
}

export interface SteamWaterfallResult {
  mode: CalcMode;
  reviews: number;
  estimatedUnits: number;
  priceUsd: number;
  boxleiterMultiplier: number;
  msrpGrossUsd: number;
  regionalDiscountUsd: number;
  effectiveGrossUsd: number;
  refundsUsd: number;
  grossAfterRefundsUsd: number;
  vatUsd: number;
  adjustedGrossUsd: number;
  valveCutUsd: number;
  effectiveValvePct: number;
  valveTierLabel: string;
  postValveNetUsd: number;
  usSharePct: number;
  withholdingUsd: number;
  publisherCutUsd: number;
  developerNetUsd: number;
  keptPctOfEffectiveGross: number;
  keptPctOfMsrp: number;
  netPerUnitUsd: number;
  netPerReviewUsd: number;
  lowBandNetUsd: number;
  highBandNetUsd: number;
}

export const SLIDER_BOUNDS = {
  reviews: { min: 10, max: 250000, step: 10 },
  units: { min: 100, max: 10000000, step: 100 },
  priceUsd: { min: 1.99, max: 69.99, step: 0.5 },
  boxleiterMultiplier: { min: 20, max: 55, step: 1 },
  refundRatePct: { min: 5, max: 15, step: 0.5 },
  regionalDiscountPct: { min: 15, max: 55, step: 1 },
  vatPct: { min: 8, max: 15, step: 0.5 },
  publisherSplitPct: { min: 0, max: 50, step: 5 },
} as const;

export const US_REVENUE_SHARE = 0.34;
export const VALVE_TIER_2_THRESHOLD = 10_000_000;
export const VALVE_TIER_3_THRESHOLD = 50_000_000;

export const DEFAULT_INPUT: SteamCalcInput = {
  mode: 'reviews',
  reviews: 500,
  units: 17500,
  priceUsd: 19.99,
  boxleiterMultiplier: 35,
  refundRatePct: 8,
  regionalDiscountPct: 28,
  vatPct: 10,
  valveTierMode: 'auto',
  withholdingPct: 0,
  publisherSplitPct: 0,
};

export interface GenrePreset {
  id: string;
  label: string;
  mult: number;
  refund: number;
  regional: number;
  price: number;
  note: string;
}

export const GENRE_PRESETS: GenrePreset[] = [
  {
    id: 'classic-indie',
    label: 'Classic Indie (35x)',
    mult: 35,
    refund: 8,
    regional: 28,
    price: 19.99,
    note: 'Baseline post-2021 Boxleiter median for mid-priced PC indies.',
  },
  {
    id: 'roguelike',
    label: 'Roguelike / Deckbuilder (30x)',
    mult: 30,
    refund: 7,
    regional: 26,
    price: 14.99,
    note: 'Vocal PC audience leaves more reviews per copy sold.',
  },
  {
    id: 'cozy-sim',
    label: 'Cozy / Farming Sim (42x)',
    mult: 42,
    refund: 6,
    regional: 25,
    price: 19.99,
    note: 'Broader casual buyer base reviews less frequently per unit.',
  },
  {
    id: 'hardcore-strategy',
    label: 'Strategy / Colony (25x)',
    mult: 25,
    refund: 6.5,
    regional: 24,
    price: 29.99,
    note: 'High-hour players write detailed reviews at higher rates.',
  },
  {
    id: 'mainstream-aa',
    label: 'AA / Mainstream (48x)',
    mult: 48,
    refund: 8.5,
    regional: 30,
    price: 39.99,
    note: 'High external marketing reach drives quieter buyers.',
  },
];

export const OFFICIAL_SOURCES = [
  {
    title: 'Steamworks Documentation — Payments & Sales Reporting',
    url: 'https://partner.steamgames.com/doc/finance/payments_salesreporting',
    detail: 'Defines Gross Revenue, Chargebacks/Returns, VAT/Tax deductions, and Net Revenue payout timing.',
  },
  {
    title: 'Steamworks Announcement — Tiered Revenue Share Update (2018)',
    url: 'https://steamcommunity.com/groups/steamworks/announcements/detail/1697191267930157838',
    detail: 'Official Valve schedule: 30% up to $10M, 25% between $10M and $50M, and 20% above $50M adjusted gross.',
  },
  {
    title: 'Steamworks Documentation — Tax FAQ & W-8BEN Withholding',
    url: 'https://partner.steamgames.com/doc/finance/taxfaq',
    detail: 'Explains US tax treaty rates (0% to 30% withholding on US-sourced royalty payments) and VAT collection.',
  },
  {
    title: 'Steamworks Documentation — Pricing & Regional Recommendations',
    url: 'https://partner.steamgames.com/doc/store/pricing',
    detail: 'Valve regional pricing guidelines, launch discount limits, and Steam seasonal sale cooldown rules.',
  },
] as const;

function clamp(val: number, min: number, max: number): number {
  if (!Number.isFinite(val)) return min;
  return Math.min(max, Math.max(min, val));
}

export function calculateValveTieredCut(
  adjustedGrossUsd: number,
  tierMode: ValveTierMode = 'auto'
): { cutUsd: number; effectivePct: number; label: string } {
  if (adjustedGrossUsd <= 0) {
    return { cutUsd: 0, effectivePct: 30, label: '30% Standard Tier' };
  }
  if (tierMode === '30') {
    return { cutUsd: adjustedGrossUsd * 0.3, effectivePct: 30, label: '30% Fixed Override' };
  }
  if (tierMode === '25') {
    return { cutUsd: adjustedGrossUsd * 0.25, effectivePct: 25, label: '25% Fixed Override' };
  }
  if (tierMode === '20') {
    return { cutUsd: adjustedGrossUsd * 0.2, effectivePct: 20, label: '20% Fixed Override' };
  }

  let cutUsd = 0;
  if (adjustedGrossUsd <= VALVE_TIER_2_THRESHOLD) {
    cutUsd = adjustedGrossUsd * 0.3;
    return { cutUsd, effectivePct: 30, label: '30% Tier (<$10M)' };
  }
  if (adjustedGrossUsd <= VALVE_TIER_3_THRESHOLD) {
    cutUsd = VALVE_TIER_2_THRESHOLD * 0.3 + (adjustedGrossUsd - VALVE_TIER_2_THRESHOLD) * 0.25;
    return {
      cutUsd,
      effectivePct: (cutUsd / adjustedGrossUsd) * 100,
      label: '30% → 25% Tier ($10M–$50M)',
    };
  }
  cutUsd =
    VALVE_TIER_2_THRESHOLD * 0.3 +
    (VALVE_TIER_3_THRESHOLD - VALVE_TIER_2_THRESHOLD) * 0.25 +
    (adjustedGrossUsd - VALVE_TIER_3_THRESHOLD) * 0.2;
  return {
    cutUsd,
    effectivePct: (cutUsd / adjustedGrossUsd) * 100,
    label: '30% → 25% → 20% Tier (>$50M)',
  };
}

export function computeSteamWaterfall(partial: Partial<SteamCalcInput> = {}): SteamWaterfallResult {
  const mode: CalcMode = partial.mode === 'units' ? 'units' : 'reviews';
  const boxleiterMultiplier = clamp(
    Number(partial.boxleiterMultiplier ?? DEFAULT_INPUT.boxleiterMultiplier),
    SLIDER_BOUNDS.boxleiterMultiplier.min,
    SLIDER_BOUNDS.boxleiterMultiplier.max
  );
  const reviews = Math.round(
    clamp(Number(partial.reviews ?? DEFAULT_INPUT.reviews), SLIDER_BOUNDS.reviews.min, SLIDER_BOUNDS.reviews.max)
  );
  const directUnits = Math.round(
    clamp(Number(partial.units ?? DEFAULT_INPUT.units), SLIDER_BOUNDS.units.min, SLIDER_BOUNDS.units.max)
  );
  const estimatedUnits = mode === 'reviews' ? Math.round(reviews * boxleiterMultiplier) : directUnits;
  const impliedReviews = mode === 'units' ? Math.max(1, Math.round(directUnits / boxleiterMultiplier)) : reviews;

  const priceUsd = clamp(
    Number(partial.priceUsd ?? DEFAULT_INPUT.priceUsd),
    SLIDER_BOUNDS.priceUsd.min,
    SLIDER_BOUNDS.priceUsd.max
  );
  const refundRatePct = clamp(
    Number(partial.refundRatePct ?? DEFAULT_INPUT.refundRatePct),
    SLIDER_BOUNDS.refundRatePct.min,
    SLIDER_BOUNDS.refundRatePct.max
  );
  const regionalDiscountPct = clamp(
    Number(partial.regionalDiscountPct ?? DEFAULT_INPUT.regionalDiscountPct),
    SLIDER_BOUNDS.regionalDiscountPct.min,
    SLIDER_BOUNDS.regionalDiscountPct.max
  );
  const vatPct = clamp(
    Number(partial.vatPct ?? DEFAULT_INPUT.vatPct),
    SLIDER_BOUNDS.vatPct.min,
    SLIDER_BOUNDS.vatPct.max
  );
  const valveTierMode: ValveTierMode =
    partial.valveTierMode === '30' || partial.valveTierMode === '25' || partial.valveTierMode === '20'
      ? partial.valveTierMode
      : 'auto';
  const rawWithholding = Number(partial.withholdingPct ?? DEFAULT_INPUT.withholdingPct);
  const withholdingPct: 0 | 10 | 30 = rawWithholding === 30 ? 30 : rawWithholding === 10 ? 10 : 0;
  const publisherSplitPct = clamp(
    Number(partial.publisherSplitPct ?? DEFAULT_INPUT.publisherSplitPct),
    SLIDER_BOUNDS.publisherSplitPct.min,
    SLIDER_BOUNDS.publisherSplitPct.max
  );

  const msrpGrossUsd = estimatedUnits * priceUsd;
  const regionalDiscountUsd = msrpGrossUsd * (regionalDiscountPct / 100);
  const effectiveGrossUsd = msrpGrossUsd - regionalDiscountUsd;
  const refundsUsd = effectiveGrossUsd * (refundRatePct / 100);
  const grossAfterRefundsUsd = effectiveGrossUsd - refundsUsd;
  const vatUsd = grossAfterRefundsUsd * (vatPct / 100);
  const adjustedGrossUsd = grossAfterRefundsUsd - vatUsd;

  const valve = calculateValveTieredCut(adjustedGrossUsd, valveTierMode);
  const valveCutUsd = valve.cutUsd;
  const postValveNetUsd = adjustedGrossUsd - valveCutUsd;

  const withholdingUsd = postValveNetUsd * US_REVENUE_SHARE * (withholdingPct / 100);
  const afterWithholdingUsd = postValveNetUsd - withholdingUsd;
  const publisherCutUsd = afterWithholdingUsd * (publisherSplitPct / 100);
  const developerNetUsd = afterWithholdingUsd - publisherCutUsd;

  const keptPctOfEffectiveGross = effectiveGrossUsd > 0 ? (developerNetUsd / effectiveGrossUsd) * 100 : 0;
  const keptPctOfMsrp = msrpGrossUsd > 0 ? (developerNetUsd / msrpGrossUsd) * 100 : 0;
  const netPerUnitUsd = estimatedUnits > 0 ? developerNetUsd / estimatedUnits : 0;
  const netPerReviewUsd = impliedReviews > 0 ? developerNetUsd / impliedReviews : 0;

  // Boxleiter uncertainty band (+/- 22% on multiplier when in review mode, +/- 10% in direct units mode)
  const bandSpread = mode === 'reviews' ? 0.22 : 0.1;
  const lowBandNetUsd = developerNetUsd * (1 - bandSpread);
  const highBandNetUsd = developerNetUsd * (1 + bandSpread);

  return {
    mode,
    reviews: impliedReviews,
    estimatedUnits,
    priceUsd,
    boxleiterMultiplier,
    msrpGrossUsd,
    regionalDiscountUsd,
    effectiveGrossUsd,
    refundsUsd,
    grossAfterRefundsUsd,
    vatUsd,
    adjustedGrossUsd,
    valveCutUsd,
    effectiveValvePct: valve.effectivePct,
    valveTierLabel: valve.label,
    postValveNetUsd,
    usSharePct: US_REVENUE_SHARE * 100,
    withholdingUsd,
    publisherCutUsd,
    developerNetUsd,
    keptPctOfEffectiveGross,
    keptPctOfMsrp,
    netPerUnitUsd,
    netPerReviewUsd,
    lowBandNetUsd,
    highBandNetUsd,
  };
}

export function formatUsd(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  if (Math.abs(n) >= 1_000_000) {
    return `$${(n / 1_000_000).toFixed(2)}M`;
  }
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: Math.abs(n) < 100 ? 2 : 0,
  }).format(n);
}

export function formatUsdExact(n: number): string {
  if (!Number.isFinite(n)) return '$0';
  return new Intl.NumberFormat('en-US', {
    style: 'currency',
    currency: 'USD',
    maximumFractionDigits: 0,
  }).format(Math.round(n));
}

export function formatInt(n: number): string {
  return new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 }).format(Math.round(n));
}

export function buildCalcQuery(input: Partial<SteamCalcInput>): string {
  const p = new URLSearchParams();
  if (input.mode) p.set('mode', input.mode);
  if (input.reviews !== undefined) p.set('reviews', String(input.reviews));
  if (input.units !== undefined) p.set('units', String(input.units));
  if (input.priceUsd !== undefined) p.set('price', String(input.priceUsd));
  if (input.boxleiterMultiplier !== undefined) p.set('mult', String(input.boxleiterMultiplier));
  if (input.refundRatePct !== undefined) p.set('refund', String(input.refundRatePct));
  if (input.regionalDiscountPct !== undefined) p.set('regional', String(input.regionalDiscountPct));
  if (input.vatPct !== undefined) p.set('vat', String(input.vatPct));
  if (input.valveTierMode) p.set('tier', input.valveTierMode);
  if (input.withholdingPct !== undefined) p.set('withholding', String(input.withholdingPct));
  if (input.publisherSplitPct !== undefined) p.set('pub', String(input.publisherSplitPct));
  return `/?${p.toString()}#calculator`;
}

export interface SteamScenario {
  slug: string;
  title: string;
  shortTitle: string;
  metaTitle: string;
  metaDesc: string;
  category: 'Milestone' | 'Genre' | 'Deal Structure';
  badge: string;
  input: SteamCalcInput;
  uniqueIntro: string;
  marketContext: string[];
  whoShouldSkip: string;
  keyTakeaways: string[];
  faq: { q: string; a: string }[];
  relatedSlugs: string[];
}

export const STEAM_SCENARIOS: SteamScenario[] = [
  {
    slug: '100-steam-reviews-revenue',
    title: '100 Steam Reviews Revenue Breakdown',
    shortTitle: '100 Steam Reviews',
    metaTitle: '100 Steam Reviews Revenue Calculator & Net Payout',
    metaDesc: 'Estimate gross and net developer payout for a 100-review Steam game at $14.99 after regional pricing, refunds, VAT, and Valve 30% cut.',
    category: 'Milestone',
    badge: '100 Reviews',
    input: {
      mode: 'reviews',
      reviews: 100,
      units: 3500,
      priceUsd: 14.99,
      boxleiterMultiplier: 35,
      refundRatePct: 9,
      regionalDiscountPct: 26,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Crossing 100 Steam reviews is the first real commercial proof point for a solo developer. At a $14.99 US list price and a 35x Boxleiter multiplier, 100 reviews implies roughly 3,500 copies sold—but regional pricing, an 9% refund rate, 10% blended VAT, and Valve’s 30% share trim the headline list gross down to a much smaller bank wire.',
    marketContext: [
      'Most games that finish their first year around 100 reviews launched with 3,000 to 6,000 wishlists and ran one 10–20% launch discount plus two seasonal Steam sales.',
      'At this volume, fixed studio overhead matters more than Valve’s fee tier: you are nowhere near the $10M threshold, so the full 30% platform cut applies to every adjusted dollar.',
      'If your game ships from a non-treaty country without a US entity, the 30% withholding on US buyers cuts another ~10% off your net wire—often the difference between breaking even and losing money on contractors.',
    ],
    whoShouldSkip:
      'Skip this 35x baseline if your game launched in Early Access with heavy Steam key giveaways or bundle sales. Steam keys redeemed outside the Steam store do not count toward your Steamworks net payout, even when players leave reviews.',
    keyTakeaways: [
      'List-price gross ($52,465) overstates real developer take-home by more than 55% once regional discounts, VAT, refunds, and Valve’s 30% cut settle.',
      'Net payout lands near $22,000–$23,000 for a W-9 / 0%-treaty solo developer—enough to fund a 6-month micro-project, not a two-year multi-person studio.',
      'Raising the US launch price from $14.99 to $19.99 with the same 3,500 unit count adds roughly $7,400 in direct net cash with zero extra support cost.',
    ],
    faq: [
      {
        q: 'How much money does a game with 100 Steam reviews make?',
        a: 'Using a 35x Boxleiter multiplier at $14.99 MSRP, 100 reviews implies ~3,500 units and ~$38,800 effective gross after regional/sale discounts, leaving ~$22,200 net to a self-published studio after refunds, VAT, and Valve’s 30% cut.',
      },
      {
        q: 'Do Steam reviews from free keys count in Boxleiter estimates?',
        a: 'Steam filters external-key reviews out of the default review score, and Boxleiter multipliers are calibrated against paid Steam store reviews only. Always read the "Steam Purchasers" review count on the store page.',
      },
      {
        q: 'Why is my actual payout lower than 70% of gross?',
        a: 'Valve deducts refunds, chargebacks, and VAT/GST before applying its 30% cut, and buyers in Tier-2/Tier-3 currencies pay less than the US MSRP. Combined, developers typically keep 42%–54% of MSRP gross.',
      },
    ],
    relatedSlugs: ['500-steam-reviews-revenue', 'horror-game-steam-revenue', '1000-steam-reviews-revenue'],
  },
  {
    slug: '500-steam-reviews-revenue',
    title: '500 Steam Reviews Revenue Breakdown',
    shortTitle: '500 Steam Reviews',
    metaTitle: '500 Steam Reviews Revenue & Indie Net Payout Math',
    metaDesc: 'See exact gross-to-net Steam revenue for 500 reviews at $19.99: Boxleiter units, regional discounts, refunds, VAT, and Valve 30% cut.',
    category: 'Milestone',
    badge: '500 Reviews',
    input: {
      mode: 'reviews',
      reviews: 500,
      units: 17500,
      priceUsd: 19.99,
      boxleiterMultiplier: 35,
      refundRatePct: 8,
      regionalDiscountPct: 28,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Five hundred paid Steam reviews is the dividing line between a side project and a commercially viable indie release. At $19.99 MSRP and a 35x review-to-sales ratio, 500 reviews maps to roughly 17,500 units sold and a six-figure net payout for a self-published team.',
    marketContext: [
      'Games crossing 500 reviews with "Very Positive" sentiment (80%+ positive) unlock sustained Steam Discovery Queue impressions and recurring seasonal sale tails over 24 to 36 months.',
      'Because a larger share of units sells during 20%–35% seasonal discounts in months 3 through 18, the blended regional-and-discount haircut rises from ~22% at launch to ~28% over lifetime.',
      'At this revenue band, hiring a localization partner for Simplified Chinese, Japanese, German, and Brazilian Portuguese typically pays back within a single Steam seasonal sale.',
    ],
    whoShouldSkip:
      'Do not apply a 35x multiplier to 500-review multiplayer co-op games priced under $10—viral streamer co-op titles frequently exhibit 45x–55x multipliers because friend groups buy copies without writing reviews.',
    keyTakeaways: [
      '500 reviews at $19.99 translates to ~$251,874 effective gross and roughly $145,986 in developer net cash (0% withholding, self-published).',
      'Each paid Steam review represents approximately $292 in net studio revenue under this baseline.',
      'Signing a 30% publisher deal at this tier costs ~$43,800 in post-Valve net revenue—only worthwhile if the publisher doubles your unit volume.',
    ],
    faq: [
      {
        q: 'Is 500 Steam reviews enough to sustain a two-person indie studio?',
        a: 'At $19.99 and self-published, ~$146,000 net before local corporate/income tax covers roughly 18 months of lean two-person runway in mid-cost regions, or 12 months in high-cost metros.',
      },
      {
        q: 'How much does a 28% regional and discount reduction affect revenue?',
        a: 'On 17,500 units at $19.99 ($349,825 MSRP gross), a 28% regional/sale reduction removes $97,951 before refunds, VAT, or Valve’s cut are even calculated.',
      },
      {
        q: 'When does Valve pay out Steam revenue?',
        a: 'Valve pays monthly net balances by the 30th of the following month once your accrued net revenue exceeds the $100 minimum payout threshold.',
      },
    ],
    relatedSlugs: ['100-steam-reviews-revenue', '1000-steam-reviews-revenue', 'indie-roguelike-revenue'],
  },
  {
    slug: '1000-steam-reviews-revenue',
    title: '1,000 Steam Reviews Revenue Breakdown',
    shortTitle: '1,000 Steam Reviews',
    metaTitle: '1,000 Steam Reviews Revenue & Developer Take-Home',
    metaDesc: 'Full Steam waterfall for 1,000 reviews at $19.99: estimated 35,000 sales, regional pricing, refunds, VAT, Valve 30% cut, and net payout.',
    category: 'Milestone',
    badge: '1,000 Reviews',
    input: {
      mode: 'reviews',
      reviews: 1000,
      units: 35000,
      priceUsd: 19.99,
      boxleiterMultiplier: 35,
      refundRatePct: 8,
      regionalDiscountPct: 30,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Hitting 1,000 paid Steam reviews puts an indie release in the top ~6% of annual Steam launches. At $19.99 list price and 35x Boxleiter, 1,000 reviews models 35,000 units sold, $489,755 in effective gross sales, and ~$283,862 in developer net take-home.',
    marketContext: [
      'A 1,000-review title usually accumulates 30%+ of its lifetime volume outside the US and EU, pushing the blended regional and discount haircut toward 30%.',
      'Valve still takes the full 30% tier here—you need $10,000,000 in adjusted gross (roughly 20x this scale) before the 25% tier activates.',
      'At ~$284K net, studio entity structure and tax treaty compliance save five figures immediately: a 30% non-treaty US withholding rate would erase nearly $29,000 in cash.',
    ],
    whoShouldSkip:
      'Skip this model if your game is a free-to-play title with DLC or microtransactions; review-to-revenue multipliers break completely when base downloads are $0.',
    keyTakeaways: [
      'Effective gross ($489,755) drops to $405,517 adjusted gross after 8% refunds and 10% VAT, leaving $283,862 after Valve’s 30% cut.',
      'Developer net per copy sold averages $8.11 on a $19.99 US sticker price—a 40.6% yield on MSRP.',
      'Uncertainty range on the Boxleiter multiplier (±22%) places true net take-home between $221K and $346K.',
    ],
    faq: [
      {
        q: 'How many copies sold is 1,000 Steam reviews?',
        a: 'For modern mid-priced PC indies, 1,000 paid reviews typically corresponds to 28,000–42,000 copies sold, with 35,000 units (35x) as the working median.',
      },
      {
        q: 'Does a 1,000-review game qualify for Valve’s 25% cut?',
        a: 'No. Valve’s 25% tier starts only after a single app crosses $10,000,000 in lifetime adjusted gross revenue on Steam.',
      },
      {
        q: 'How much does VAT reduce a 1,000-review game payout?',
        a: 'At a 10% blended global VAT/GST rate on $450,575 post-refund gross, Valve remits roughly $45,058 directly to tax authorities before splitting the remainder 70/30.',
      },
    ],
    relatedSlugs: ['500-steam-reviews-revenue', '5000-steam-reviews-revenue', 'cozy-sim-steam-revenue'],
  },
  {
    slug: '5000-steam-reviews-revenue',
    title: '5,000 Steam Reviews Revenue Breakdown',
    shortTitle: '5,000 Steam Reviews',
    metaTitle: '5,000 Steam Reviews Revenue & Studio Net Profit',
    metaDesc: 'Calculate net Steam payout for a 5,000-review hit indie at $24.99 after regional pricing, refunds, VAT, and Valve platform share.',
    category: 'Milestone',
    badge: '5,000 Reviews',
    input: {
      mode: 'reviews',
      reviews: 5000,
      units: 190000,
      priceUsd: 24.99,
      boxleiterMultiplier: 38,
      refundRatePct: 7.5,
      regionalDiscountPct: 32,
      vatPct: 10.5,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Five thousand Steam reviews marks a breakout indie hit capable of funding a studio for years. At $24.99 MSRP and a 38x multiplier (reflecting wider mainstream discovery), 5,000 reviews models 190,000 copies sold and over $1.87M in developer net revenue.',
    marketContext: [
      'Breakout hits above 5,000 reviews attract mainstream buyers outside core Steam forums, nudging the review multiplier up from 35x toward 38x–42x.',
      'Deep seasonal discounts (30%–50% off in years 2–3) plus strong APAC/LATAM regional volume push the lifetime discount/regional reduction to ~32%.',
      'At $2.67M adjusted gross, you remain in Valve’s 30% tier, paying ~$802K in platform fees—still $7.3M short of the $10M 25% threshold.',
    ],
    whoShouldSkip:
      'Skip the self-published 0% split if you financed production via an indie publisher or equity fund; toggle the Publisher Split slider to 30%–40% to see post-recoup studio cash.',
    keyTakeaways: [
      '190,000 units at $24.99 yields $3.23M effective gross and ~$1.87M net to a self-published studio.',
      'Net take-home per unit sold is $9.85 on a $24.99 list price (39.4% of MSRP, 58.0% of effective gross).',
      'Porting to Nintendo Switch, PlayStation, and Xbox at this review tier routinely adds another 35%–70% on top of Steam net revenue.',
    ],
    faq: [
      {
        q: 'How much does a 5,000-review Steam game earn net?',
        a: 'At $24.99 list price, 38x multiplier, 32% regional/sale discount, 7.5% refunds, and 10.5% VAT, developer net take-home is roughly $1.87M (range $1.46M–$2.28M).',
      },
      {
        q: 'Why does the Boxleiter multiplier rise for bigger hits?',
        a: 'Once a game breaks out via YouTube, Twitch, or Steam front-page featuring, casual buyers make up a larger fraction of purchasers and leave fewer reviews per copy.',
      },
      {
        q: 'How much does Valve collect on a 5,000-review hit?',
        a: 'On ~$2.67M adjusted gross, Valve’s 30% revenue share equals approximately $802,000.',
      },
    ],
    relatedSlugs: ['1000-steam-reviews-revenue', '10000-steam-reviews-revenue', 'publisher-deal-steam-revenue'],
  },
  {
    slug: '10000-steam-reviews-revenue',
    title: '10,000 Steam Reviews Revenue Breakdown',
    shortTitle: '10,000 Steam Reviews',
    metaTitle: '10,000 Steam Reviews Revenue & Valve 25% Tier Math',
    metaDesc: 'Model 10,000 Steam reviews at $24.99: see how close you get to Valve 25% tier, net developer wire, and regional discount impact.',
    category: 'Milestone',
    badge: '10,000 Reviews',
    input: {
      mode: 'reviews',
      reviews: 10000,
      units: 420000,
      priceUsd: 24.99,
      boxleiterMultiplier: 42,
      refundRatePct: 7.5,
      regionalDiscountPct: 34,
      vatPct: 10.5,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Ten thousand paid Steam reviews represents a top-1% commercial hit. At $24.99 MSRP and a 42x mainstream-adjusted multiplier, 10,000 reviews projects 420,000 units sold, $6.93M in effective gross revenue, and over $4.01M in developer net revenue.',
    marketContext: [
      'Even at 10,000 reviews and $24.99, adjusted gross (~$5.73M) still sits below Valve’s $10,000,000 tier-two threshold. You typically need 16,000–20,000 reviews at $24.99 (or 10,000 reviews at $44.99+) to trigger the 25% cut.',
      'Once a title reaches 10,000 reviews, Steam franchise bundles, soundtrack DLC, and major content expansions often add another 15%–25% in incremental net revenue.',
      'Refund rates tend to stabilize around 7%–8% as store-page trailers, reviews, and community wikis eliminate buyer expectation mismatch.',
    ],
    whoShouldSkip:
      'Do not use a single flat $24.99 price if your game spent two years in Early Access at $14.99 before raising to $29.99 at 1.0—use the weighted average MSRP across both periods.',
    keyTakeaways: [
      '420,000 units at $24.99 generates $6.93M effective gross and ~$4.01M net after refunds, VAT, and Valve’s 30% cut.',
      'Valve’s 25% tier applies only to dollars earned ABOVE $10M adjusted gross—it is marginal, not retroactive to the first $10M.',
      'A 2% reduction in refund rate at this scale saves nearly $100,000 in pure developer profit.',
    ],
    faq: [
      {
        q: 'Does 10,000 Steam reviews trigger Valve’s 25% revenue share?',
        a: 'Not at $24.99. At 420,000 units and 34% regional/sale discounts, adjusted gross is ~$5.73M. You cross $10M adjusted gross around 17,500 reviews at $24.99, or ~10,000 reviews at $44.99.',
      },
      {
        q: 'Is Valve’s 25% tier retroactive to the first $10M?',
        a: 'No. Valve takes 30% on the first $10,000,000 in adjusted gross, 25% on dollars between $10M and $50M, and 20% only on adjusted gross above $50M.',
      },
      {
        q: 'How much does a 10,000-review game make per review?',
        a: 'Under this $24.99 / 42x model, each paid Steam review corresponds to roughly $401 in developer net take-home.',
      },
    ],
    relatedSlugs: ['5000-steam-reviews-revenue', 'strategy-4x-steam-revenue', 'publisher-deal-steam-revenue'],
  },
  {
    slug: 'indie-roguelike-revenue',
    title: 'Indie Roguelike Steam Revenue Model',
    shortTitle: 'Indie Roguelike',
    metaTitle: 'Indie Roguelike Steam Revenue & Boxleiter Model',
    metaDesc: 'Model Steam revenue for indie roguelikes and deckbuilders: 30x vocal-audience multiplier, 7% refunds, and $14.99–$19.99 net math.',
    category: 'Genre',
    badge: 'Roguelike · 30x',
    input: {
      mode: 'reviews',
      reviews: 800,
      units: 24000,
      priceUsd: 14.99,
      boxleiterMultiplier: 30,
      refundRatePct: 7,
      regionalDiscountPct: 26,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Roguelikes and deckbuilders sit at the heart of Steam’s core PC audience. Because players sink 20 to 100+ hours into builds and meta-progression, they leave reviews at a higher rate than casual genres—pulling the true Boxleiter multiplier down toward 28x–32x while keeping refund rates low (~7%).',
    marketContext: [
      'Using a generic 40x or 50x multiplier on a roguelike routinely overestimates actual unit sales by 30%–60%.',
      'High replayability pushes median playtime well past Steam’s 2-hour refund window on day one, keeping refunds 2–4 percentage points lower than narrative or horror games.',
      'Steam Next Fest demos convert unusually well in this genre because players immediately experience the core loop before launch.',
    ],
    whoShouldSkip:
      'Skip the 30x multiplier for $4.99 bullet-heaven / Vampire-Survivors-style micro-roguelikes; sub-$5 impulse games often see 40x–50x multipliers because low prices trigger casual purchases.',
    keyTakeaways: [
      '800 reviews at 30x models 24,000 copies sold at $14.99 MSRP, producing $266,222 effective gross and ~$156,006 net.',
      'Low 7% refund rates preserve ~$10,000+ compared to short-session genres at identical unit counts.',
      'Bundle collaborations with established roguelikes (Complete-the-Set bundles) add high-margin tail units without cannibalizing launch price.',
    ],
    faq: [
      {
        q: 'Why is the Boxleiter multiplier lower for roguelikes?',
        a: 'Core Steam roguelike players are active community reviewers. More buyers leave a review, so each review represents fewer total copies sold (typically 25x–32x rather than 40x+).',
      },
      {
        q: 'What is the sweet-spot Steam price for an indie roguelike?',
        a: 'Most successful 2024–2026 indie roguelikes launch between $14.99 and $19.99 with a 10% launch discount, leaving room for 25%–35% seasonal sales in year one.',
      },
      {
        q: 'How low are roguelike refund rates on Steam?',
        a: 'Well-optimized roguelikes with a playable demo typically see 5.5%–8% refund rates because players quickly cross the 2-hour playtime mark.',
      },
    ],
    relatedSlugs: ['strategy-4x-steam-revenue', '500-steam-reviews-revenue', '1000-steam-reviews-revenue'],
  },
  {
    slug: 'cozy-sim-steam-revenue',
    title: 'Cozy & Farming Sim Steam Revenue Model',
    shortTitle: 'Cozy & Farming Sim',
    metaTitle: 'Cozy & Farming Sim Steam Revenue Calculator Model',
    metaDesc: 'Estimate Steam net payout for cozy games and life sims: 42x casual-buyer Boxleiter ratio, low 6% refunds, and $19.99 waterfall.',
    category: 'Genre',
    badge: 'Cozy Sim · 42x',
    input: {
      mode: 'reviews',
      reviews: 600,
      units: 25200,
      priceUsd: 19.99,
      boxleiterMultiplier: 42,
      refundRatePct: 6,
      regionalDiscountPct: 25,
      vatPct: 10.5,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Cozy games, shopkeepers, and farming sims attract a broad audience via TikTok, Pinterest, and Wholesome Direct showcases. Many of these buyers purchase on Steam Deck or PC without ever posting a Steam review—lifting the real-world Boxleiter multiplier to 40x–45x while holding refunds near 6%.',
    marketContext: [
      'A cozy sim with 600 reviews often outsells a hardcore roguelike with 800 reviews because its non-reviewing casual buyer share is significantly higher.',
      'Cozy buyers concentrate heavily in North America, Western Europe, Australia, and Japan, which keeps the blended regional discount haircut tighter (~25%) than global action titles.',
      'Long, relaxed opening tutorials naturally carry players past the 2-hour refund threshold, keeping refund rates among the lowest on Steam.',
    ],
    whoShouldSkip:
      'Skip the 6% refund assumption if your cozy game ships with broken Steam Deck controller support or save-file bugs; cozy communities refund aggressively when performance stutters on handhelds.',
    keyTakeaways: [
      '600 reviews at 42x and $19.99 projects 25,200 units, $377,811 effective gross, and ~$222,520 developer net.',
      'Higher Tier-1 geographic mix (US/UK/EU/JP) yields ~$8.83 net per unit—stronger than average $19.99 releases.',
      'Steam Deck Verified status directly protects both conversion rate and low refund rates in this category.',
    ],
    faq: [
      {
        q: 'Why do cozy games have a higher Boxleiter multiplier?',
        a: 'Buyers arriving from TikTok, YouTube cozy channels, and Wholesome Games showcases leave Steam reviews less often than core PC forum users, pushing the ratio to 40x–48x.',
      },
      {
        q: 'What price works best for an indie cozy sim?',
        a: 'Full-featured cozy sims anchor cleanly at $19.99–$24.99; short diorama or decorating toys perform better at $9.99–$14.99.',
      },
      {
        q: 'How much does regional pricing cut into cozy game revenue?',
        a: 'Because a larger percentage of cozy buyers live in full-price USD, EUR, GBP, and JPY markets, blended regional and discount reductions typically land around 22%–26%.',
      },
    ],
    relatedSlugs: ['1000-steam-reviews-revenue', '500-steam-reviews-revenue', 'indie-roguelike-revenue'],
  },
  {
    slug: 'horror-game-steam-revenue',
    title: 'Short Indie Horror Steam Revenue Model',
    shortTitle: 'Indie Horror',
    metaTitle: 'Indie Horror Steam Revenue & Refund Risk Model',
    metaDesc: 'Model short indie horror Steam payouts at $7.99: see how 13% refund rates on sub-2-hour games and regional discounts impact net cash.',
    category: 'Genre',
    badge: 'Horror · High Refund',
    input: {
      mode: 'reviews',
      reviews: 400,
      units: 14000,
      priceUsd: 7.99,
      boxleiterMultiplier: 35,
      refundRatePct: 13,
      regionalDiscountPct: 30,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Short-form indie horror games ($4.99–$9.99) earn fast streamer exposure and strong review velocity, but they face Steam’s steepest refund headwind. When a complete playthrough takes 90 minutes, Steam’s automatic under-2-hour refund policy routinely pushes refund rates to 12%–15%.',
    marketContext: [
      'A 400-review horror title at $7.99 looks busy on Steam charts, yet nets roughly $42,900 after a 30% regional/discount cut, 13% refunds, 10% VAT, and Valve’s 30% share.',
      'Adding multiple endings, replayable challenge modes, or a 2.5-hour main arc cuts refund rates from ~13% down to ~8%, recovering thousands in net revenue.',
      'Co-op horror titles avoid the 2-hour refund cliff because friend groups replay maps across multiple sessions.',
    ],
    whoShouldSkip:
      'Skip this $7.99 single-player model for co-op viral horror (Lethal Company / Content Warning style)—multiplayer horror games sustain much lower 6%–8% refund rates and 45x+ multipliers.',
    keyTakeaways: [
      '14,000 units at $7.99 MSRP produces $78,302 effective gross and ~$42,917 in net developer take-home ($3.07 net per copy).',
      'Every 1 percentage point of refund reduction at this scale adds ~$493 directly to studio profit.',
      'Fast 4–6 month production cycles make $40K–$60K net viable for solo horror devs, but unsustainable for multi-year teams.',
    ],
    faq: [
      {
        q: 'Why do short horror games have 12%–15% Steam refund rates?',
        a: 'Valve automatically approves refunds requested within 14 days and under 2 hours of playtime. Single-sitting 60–90 minute horror games can be finished inside that window.',
      },
      {
        q: 'How much does a $7.99 Steam game keep per copy sold?',
        a: 'After 30% regional/sale discounts, 13% refunds, 10% VAT, and Valve’s 30% cut, a $7.99 game keeps about $3.07 per copy (~38.4% of US list price).',
      },
      {
        q: 'Should indie horror developers price at $4.99 or $9.99?',
        a: 'Pricing at $7.99–$9.99 with at least 2.5 hours of replayable content almost always outperforms $4.99 in total net cash unless you rely on massive streamer impulse volume.',
      },
    ],
    relatedSlugs: ['100-steam-reviews-revenue', '500-steam-reviews-revenue', 'indie-roguelike-revenue'],
  },
  {
    slug: 'strategy-4x-steam-revenue',
    title: 'Strategy & Colony Sim Steam Revenue Model',
    shortTitle: 'Strategy & Colony Sim',
    metaTitle: 'Strategy & Colony Sim Steam Revenue Model ($29.99)',
    metaDesc: 'Calculate Steam net revenue for $29.99 strategy, city builder, and colony sims with 28x Boxleiter ratio and 6.5% refund benchmark.',
    category: 'Genre',
    badge: 'Strategy · $29.99',
    input: {
      mode: 'reviews',
      reviews: 1200,
      units: 33600,
      priceUsd: 29.99,
      boxleiterMultiplier: 28,
      refundRatePct: 6.5,
      regionalDiscountPct: 24,
      vatPct: 10.5,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 0,
    },
    uniqueIntro:
      'Strategy, 4X, city builders, and colony sims command the highest sustainable indie price points on Steam ($24.99–$39.99). Their players write long, analytical reviews at a high rate (25x–30x Boxleiter), rarely refund past the first tutorial, and tolerate smaller discounts.',
    marketContext: [
      'A 1,200-review strategy game at $29.99 generates more net cash (~$447K) than a 1,500-review $14.99 action platformer, even with fewer total copies sold.',
      'Deep systems genres retain full-price demand far longer; disciplined studios hold discounts to 15%–20% during year one, keeping blended regional/sale reductions near 24%.',
      'Post-launch DLC expansions in strategy and city builders routinely convert 25%–40% of base-game owners at $9.99–$14.99 with minimal new marketing spend.',
    ],
    whoShouldSkip:
      'Skip this $29.99 model if your strategy game lacks mod support, skirmish replayability, or 25+ hours of depth—PC strategy buyers penalize thin content with Mixed reviews that kill long-tail sales.',
    keyTakeaways: [
      '1,200 reviews at 28x models 33,600 units, $765,825 effective gross, and ~$448,376 net developer payout.',
      'Net take-home per unit sold reaches $13.34—more than 4x the per-unit net of a $7.99 horror title.',
      'Each paid review in this tier represents roughly $374 in net studio revenue.',
    ],
    faq: [
      {
        q: 'Why is the Boxleiter multiplier 25x–30x for strategy games?',
        a: 'Strategy and colony sim players spend dozens of hours analyzing mechanics and actively post detailed Steam reviews, so fewer copies are needed to generate each review.',
      },
      {
        q: 'Can an indie studio charge $29.99 on Steam?',
        a: 'Yes—if the game delivers deep systemic replayability (city builders, automation, 4X, colony sims). Steam’s core strategy audience prioritizes depth per dollar over low upfront price.',
      },
      {
        q: 'What refund rate should strategy developers budget for?',
        a: 'Budget 6%–8% for well-tutorialized strategy games; complex UIs without a clear onboarding scenario can spike refunds above 11%.',
      },
    ],
    relatedSlugs: ['indie-roguelike-revenue', '5000-steam-reviews-revenue', '10000-steam-reviews-revenue'],
  },
  {
    slug: 'publisher-deal-steam-revenue',
    title: 'Publisher-Funded Indie Steam Revenue Split',
    shortTitle: 'Publisher Deal (35% Split)',
    metaTitle: 'Indie Game Publisher Split & Steam Net Calculator',
    metaDesc: 'See how a 35% publisher revenue share cuts into post-Valve Steam net revenue on a 1,500-review $19.99 game before and after recoup.',
    category: 'Deal Structure',
    badge: '35% Pub Split',
    input: {
      mode: 'reviews',
      reviews: 1500,
      units: 52500,
      priceUsd: 19.99,
      boxleiterMultiplier: 35,
      refundRatePct: 8,
      regionalDiscountPct: 29,
      vatPct: 10,
      valveTierMode: 'auto',
      withholdingPct: 0,
      publisherSplitPct: 35,
    },
    uniqueIntro:
      'Indie publishing deals are calculated on Net Revenue—meaning Valve’s 30% cut, VAT, refunds, and regional discounts come off the top first, and the publisher’s 30%–50% split comes out of what remains. On a 1,500-review $19.99 game, a 35% publisher split reduces studio take-home from ~$432K to ~$281K.',
    marketContext: [
      'Most modern indie publishing contracts include a 100% recoupment clause: the publisher keeps 70%–100% of post-Valve net until their advance and QA/marketing budget are repaid, and only then shifts to the ongoing 65/35 or 70/30 split.',
      'To break even on a 35% ongoing publisher cut, the publisher must increase your unit sales by at least 54% (1 / 0.65 = 1.538x) compared to self-publishing.',
      'Always verify whether "Net Receipts" in your contract deducts publisher internal overhead or only third-party storefront fees and taxes.',
    ],
    whoShouldSkip:
      'Skip this steady-state 35% split if you still owe an unrecouped development advance—subtract your remaining recoupment balance directly from the Post-Valve Net before applying the ongoing split.',
    keyTakeaways: [
      '52,500 units at $19.99 yields $745,127 effective gross, $431,875 post-Valve net, and $280,719 to the developer after a 35% publisher share ($151,156 to publisher).',
      'Developer retains just 37.7% of effective gross (26.7% of MSRP gross) under a 35% publisher split.',
      'Publisher deals make mathematical sense when funding avoids studio shutdown or when publisher PR/console porting lifts total sales by 2x+.',
    ],
    faq: [
      {
        q: 'Does a publisher take their cut before or after Valve’s 30%?',
        a: 'After. Valve deducts refunds, VAT, and its 30% platform share first, then wires Net Revenue to the publisher (or studio), where the publisher split is applied.',
      },
      {
        q: 'How much extra sales must a publisher generate to justify a 35% split?',
        a: 'Mathematically, keeping 65% instead of 100% requires 1 / 0.65 = 1.54x (54% more) net sales just to leave the developer with the exact same cash—before counting recoupment.',
      },
      {
        q: 'What is a typical indie publisher revenue split in 2026?',
        a: 'Marketing-only deals typically run 20%–30% to the publisher; full production funding + QA + porting deals typically run 30%–50% post-recoup.',
      },
    ],
    relatedSlugs: ['1000-steam-reviews-revenue', '5000-steam-reviews-revenue', 'strategy-4x-steam-revenue'],
  },
];

export interface SteamGuideSection {
  heading: string;
  paragraphs: string[];
  bullets?: string[];
  table?: {
    headers: string[];
    rows: string[][];
  };
}

export interface SteamGuide {
  slug: string;
  title: string;
  shortTitle: string;
  metaTitle: string;
  metaDesc: string;
  category: string;
  readTime: string;
  updatedAt: string;
  summary: string;
  whoShouldSkip: string;
  ctaPreset: Partial<SteamCalcInput>;
  ctaLabel: string;
  sections: SteamGuideSection[];
  relatedSlugs: string[];
}

export const STEAM_GUIDES: SteamGuide[] = [
  {
    slug: 'boxleiter-method-accuracy',
    title: 'Boxleiter Method Accuracy: Why Multipliers Shift From 20x to 55x',
    shortTitle: 'Boxleiter Method Accuracy',
    metaTitle: 'Boxleiter Method Accuracy: 20x to 55x Steam Multipliers',
    metaDesc: 'Learn how the Boxleiter review-to-sales multiplier works on Steam, why 2024–2026 indie averages sit near 30x–40x, and when it breaks.',
    category: 'Estimation Math',
    readTime: '6 min read',
    updatedAt: '2026-03-15',
    summary:
      'The Boxleiter method estimates a Steam game’s unit sales by multiplying its paid Steam review count by an empirical ratio. In 2026, a single flat 50x multiplier is outdated: genre, price point, and launch year shift real ratios anywhere from 20x to 55x.',
    whoShouldSkip:
      'Skip Boxleiter estimation entirely for free-to-play titles, games with heavy Humble Bundle / Fanatical key distribution, or games with fewer than 30 paid reviews—small sample noise and external keys make the estimate unreliable.',
    ctaPreset: { mode: 'reviews', reviews: 500, priceUsd: 19.99, boxleiterMultiplier: 35 },
    ctaLabel: 'Test 35x Boxleiter in Calculator →',
    sections: [
      {
        heading: 'How the Boxleiter Formula Works on Steam',
        paragraphs: [
          'Named after indie developer Jake Birkett’s early analysis and Mike Boxleiter’s public dataset, the Boxleiter method exploits a simple regularity: a fairly predictable percentage of paid Steam buyers leave a review. If 2.85% of buyers post a review, then 1 review corresponds to 1 / 0.0285 = 35 copies sold.',
          'Between 2014 and 2018, the median ratio sat near 50x–60x because Steam rarely prompted players to review games. After Valve added library review prompts in late 2019, more buyers began leaving reviews, compressing the median multiplier down to 30x–40x for modern releases.',
        ],
        table: {
          headers: ['Game Segment', 'Typical Multiplier', 'Review Rate', 'Primary Driver'],
          rows: [
            ['Hardcore Strategy / Colony Sim', '22x – 30x', '3.3% – 4.5%', 'Vocal high-hour PC audience'],
            ['Indie Roguelike / Deckbuilder', '28x – 35x', '2.9% – 3.6%', 'Active Steam community engagement'],
            ['Classic Mid-Price Indie ($15–$25)', '32x – 40x', '2.5% – 3.1%', 'Balanced organic + wishlist mix'],
            ['Cozy / Casual / Farming Sim', '38x – 46x', '2.2% – 2.6%', 'Broader TikTok/Deck casual buyers'],
            ['AA / Mainstream / Viral Co-op', '45x – 55x', '1.8% – 2.2%', 'External PR and friend-group gifting'],
          ],
        },
      },
      {
        heading: 'Why Paid Reviews Only Matter',
        paragraphs: [
          'Steam displays two review counts on store pages: All Reviews and Steam Purchasers. External Steam keys sold through Humble Bundle, Fanatical, Kickstarter backer tiers, or press giveaways can leave reviews, but Valve excludes them from the headline score and never pays you through Steamworks for those copies.',
          'When auditing a competitor, always filter to Steam Purchasers only before multiplying. Including 400 bundle-key reviews in a 1,000-review total will inflate your revenue estimate by 40% overnight.',
        ],
      },
      {
        heading: 'Price Point and Discount Bias',
        paragraphs: [
          'Cheap impulse games ($2.99–$5.99) and deeply discounted catalog titles (75%+ off) tend to drift toward higher multipliers (40x–50x) because buyers feel less invested in writing a critique. Conversely, $29.99–$49.99 Early Access titles draw vocal early adopters who review at 22x–30x.',
          'A disciplined market sizing model never relies on a single point estimate. Run the calculator at your genre median (e.g., 35x), then check ±22% bounds (27x low / 43x high) to verify your studio budget survives the downside case.',
        ],
        bullets: [
          'Always read the Steam Purchasers review count, not the total including key redemptions.',
          'Lower your multiplier by 5x–8x for strategy, simulation, and controversial Early Access launches.',
          'Raise your multiplier by 5x–10x for cozy sims, mainstream AA launches, and viral co-op titles.',
        ],
      },
    ],
    relatedSlugs: ['steam-regional-pricing-discounts', 'valve-revenue-share-tiers', 'steam-refund-rate-benchmarks'],
  },
  {
    slug: 'valve-revenue-share-tiers',
    title: 'Valve 30%, 25%, and 20% Revenue Share Tiers Explained',
    shortTitle: 'Valve 30/25/20% Tiers',
    metaTitle: 'Valve Steam Revenue Share Tiers: 30%, 25%, 20% Math',
    metaDesc: 'How Valve calculates its 30%, 25% ($10M), and 20% ($50M) Steam revenue share tiers on adjusted gross revenue, with exact marginal math.',
    category: 'Platform Fees',
    readTime: '5 min read',
    updatedAt: '2026-03-15',
    summary:
      'Valve takes 30% on a game’s first $10 million in Steam adjusted gross revenue, 25% on revenue between $10 million and $50 million, and 20% on revenue above $50 million. The tiers are marginal—just like income tax brackets—and never apply retroactively.',
    whoShouldSkip:
      'If your project’s realistic lifetime Steam gross is under $10 million (which covers 99%+ of indie releases), lock the Valve fee at 30% and focus your modeling effort on regional pricing, refunds, and tax treaty withholding instead.',
    ctaPreset: { mode: 'units', units: 600000, priceUsd: 29.99, valveTierMode: 'auto' },
    ctaLabel: 'Model $10M+ Tier Crossover →',
    sections: [
      {
        heading: 'The Official 2018 Steamworks Tiered Schedule',
        paragraphs: [
          'In November 2018, Valve updated the Steam Distribution Agreement to introduce volume-based revenue share tiers per individual app (including base game sales, DLC, and in-game microtransactions tied to that AppID).',
          'Crucially, the $10M and $50M thresholds are measured on Adjusted Gross Revenue—defined as customer spend minus refunds, chargebacks, and VAT/sales tax—not on list-price MSRP and not across multiple separate games in your studio catalog.',
        ],
        table: {
          headers: ['Adjusted Gross Band', 'Valve Share', 'Developer Share', 'Max Valve Fee in Band'],
          rows: [
            ['$0 to $10,000,000', '30%', '70%', '$3,000,000'],
            ['$10,000,001 to $50,000,000', '25%', '75%', '$10,000,000'],
            ['Above $50,000,000', '20%', '80%', '20% marginal'],
          ],
        },
      },
      {
        heading: 'Worked Marginal Example at $15M and $60M',
        paragraphs: [
          'Suppose a breakout game reaches $15,000,000 in lifetime adjusted gross revenue. Valve takes 30% of the first $10M ($3,000,000) plus 25% of the remaining $5M ($1,250,000), for a total fee of $4,250,000—an effective blended platform cut of 28.33%, not 25%.',
          'At $60,000,000 adjusted gross, Valve collects $3M (first $10M) + $10M (next $40M) + $2M (final $10M) = $15,000,000, making the blended effective rate exactly 25.00%.',
        ],
      },
      {
        heading: 'Why Steam Direct Fee and Key Sales Sit Outside the Split',
        paragraphs: [
          'Every new Steam app requires a $100 Steam Direct fee, which Valve recoups back to you once the game crosses $1,000 in adjusted gross revenue. Steam keys generated for external stores (like Humble or your own website) carry a 0% Valve cut, though Valve requires price parity with the Steam store.',
        ],
        bullets: [
          'Thresholds are tracked per AppID, not combined across a studio’s entire back catalog.',
          'DLC and in-game purchases under the same AppID count toward the $10M and $50M thresholds.',
          'Refunds and VAT are subtracted before Valve calculates its 30%/25%/20% share.',
        ],
      },
    ],
    relatedSlugs: ['steam-vat-tax-withholding', 'indie-publisher-revenue-split', 'boxleiter-method-accuracy'],
  },
  {
    slug: 'steam-vat-tax-withholding',
    title: 'Steam VAT, Sales Tax, and W-8BEN US Tax Treaty Withholding',
    shortTitle: 'VAT & Tax Withholding',
    metaTitle: 'Steam VAT, Sales Tax & W-8BEN 30% Withholding Guide',
    metaDesc: 'Understand how Valve deducts global VAT/GST before revenue share and how US W-8BEN tax treaties reduce withholding from 30% to 0%.',
    category: 'Tax & Compliance',
    readTime: '6 min read',
    updatedAt: '2026-03-15',
    summary:
      'Two separate tax layers shrink Steam payouts: consumption taxes (VAT/GST/sales tax, ~8%–12% blended globally) deducted before Valve’s 30% cut, and US royalty withholding tax (0%, 10%, or 30%) deducted from the US-sourced share (~34% of sales) for non-US developers.',
    whoShouldSkip:
      'This guide is an educational financial model, not legal or CPA advice. Consult a qualified international tax accountant before incorporating a foreign LLC or filing IRS Form W-8BEN-E.',
    ctaPreset: { mode: 'reviews', reviews: 500, priceUsd: 19.99, vatPct: 10, withholdingPct: 30 },
    ctaLabel: 'Compare 0% vs 30% Withholding →',
    sections: [
      {
        heading: 'Layer 1: VAT, GST, and Sales Tax (Deducted Before Valve Cut)',
        paragraphs: [
          'In the European Union, UK, Australia, Japan, and dozens of other jurisdictions, Steam store prices are tax-inclusive. When a German player pays €19.99, 19% VAT (€3.19) is embedded inside that sticker price. Valve collects and remits that VAT directly to local tax authorities, then splits the remaining €16.80 with you 70/30.',
          'In the United States, state sales tax is added on top at checkout rather than deducted from list price. Blending US sales (~34%, 0% deducted from list) with EU/UK (~30%, 19–22% VAT) and APAC/ROW (~36%, 0–15% GST) yields a typical global VAT deduction of 9%–11% of post-refund gross.',
        ],
      },
      {
        heading: 'Layer 2: US Royalty Withholding (W-8BEN / W-8BEN-E)',
        paragraphs: [
          'Because Valve Corporation is a US entity, Steam payouts to non-US developers are legally classified as US-source copyright royalties on the portion of sales made to US customers (typically 30%–38% of global Steam revenue, modeled at 34% in SteamNetCalc).',
          'Without a tax treaty claim—or if you leave your TIN blank during Steamworks onboarding—Valve is legally required by the IRS to withhold 30% of your US-sourced net revenue. On a $200,000 post-Valve net payout, that single checkbox costs $20,400 in immediate cash.',
        ],
        table: {
          headers: ['Developer Tax Residency', 'IRS Form', 'US Royalty Rate', 'Effective Cut on Total Net (at 34% US share)'],
          rows: [
            ['United States (Individual / LLC / Corp)', 'W-9', '0%', '0.0%'],
            ['UK, Germany, Canada, Japan, Poland, France', 'W-8BEN / E (with TIN)', '0%', '0.0%'],
            ['China, India, South Korea, Mexico, Australia', 'W-8BEN / E (with TIN)', '5% – 15%', '1.7% – 5.1%'],
            ['Brazil, Argentina, Singapore, Hong Kong (No Treaty)', 'W-8BEN / E', '30%', '10.2%'],
          ],
        },
      },
      {
        heading: 'How Non-Treaty Studios Mitigate 30% Withholding',
        paragraphs: [
          'Developers in 0%-treaty countries simply enter their local Tax Identification Number (TIN) in Steamworks during tax interview setup to drop withholding from 30% to 0% immediately.',
          'Studios in countries with no US income tax treaty (such as Brazil, Argentina, or Singapore) often evaluate incorporating a US C-Corp or LLC—or signing with a treaty-country publisher—once projected net revenue exceeds $50,000, because the annual US accounting cost ($1,500–$3,000) is far smaller than losing 10.2% of global net revenue forever.',
        ],
      },
    ],
    relatedSlugs: ['valve-revenue-share-tiers', 'steam-regional-pricing-discounts', 'indie-publisher-revenue-split'],
  },
  {
    slug: 'steam-regional-pricing-discounts',
    title: 'Regional Pricing and Launch Discount Math on Steam',
    shortTitle: 'Regional Pricing & Discounts',
    metaTitle: 'Steam Regional Pricing & Discount Revenue Impact',
    metaDesc: 'Why a $19.99 US Steam game averages $13.50–$14.50 effective gross per copy once regional currencies and seasonal sales combine.',
    category: 'Pricing Strategy',
    readTime: '5 min read',
    updatedAt: '2026-03-15',
    summary:
      'Almost no Steam game sells 100% of its units at full US MSRP. Between Valve’s regional currency matrix (CNY, BRL, LATAM-USD, MENA-USD) and recurring 10%–40% seasonal sales, the average realized price per unit typically sits 24% to 35% below the US sticker price.',
    whoShouldSkip:
      'Skip a 30%+ discount haircut if you are modeling launch week only; during days 1 through 7, full-price Tier-1 wishlist conversions keep the effective reduction closer to 15%–22%.',
    ctaPreset: { mode: 'units', units: 20000, priceUsd: 19.99, regionalDiscountPct: 28 },
    ctaLabel: 'Test Regional Discount Slider →',
    sections: [
      {
        heading: 'Two Forces That Compress Average Selling Price (ASP)',
        paragraphs: [
          'First, regional pricing adjusts local prices to local purchasing power. Following Valve’s late-2022 currency recommendation overhaul, China (CNY), Brazil (BRL), and LATAM-USD/MENA-USD regions still sit roughly 35% to 55% below the US dollar sticker price.',
          'Second, Steam’s promotional calendar drives massive unit spikes during 20%–50% off seasonal sales (Spring, Summer, Autumn, Winter) and Daily Deals. Even if you only run a 10% launch discount in month one, by month 18 over half of your lifetime unit count will have been purchased on sale.',
        ],
        table: {
          headers: ['Lifecycle Phase', 'Typical Regional Mix Drag', 'Typical Promo Discount Drag', 'Combined Reduction vs US MSRP'],
          rows: [
            ['Launch Week (Days 1–7)', '10% – 14%', '10% Launch Promo', '18% – 22%'],
            ['Year 1 Blended', '12% – 16%', '14% – 18%', '25% – 30%'],
            ['Years 2–3 Long Tail', '14% – 18%', '25% – 38%', '35% – 48%'],
          ],
        },
      },
      {
        heading: 'Why Regional Pricing Still Increases Total Net Cash',
        paragraphs: [
          'A lower Average Selling Price does not mean regional pricing loses you money. In markets like China, Brazil, and Eastern Europe, charging raw US MSRP collapses conversion rates by 60%–80%. Selling 4,000 copies in China at $10.50 adds $42,000 in gross revenue that would otherwise be near zero.',
          'The mistake is not offering regional pricing—it is forgetting to model it in your studio spreadsheet and assuming 20,000 copies × $19.99 equals $399,800 in gross cash.',
        ],
      },
      {
        heading: 'Steamworks 30-Day Discount Cooldown Rules',
        paragraphs: [
          'Valve enforces a 30-day cooldown between standard custom discounts, though the four major seasonal Steam sales are exempt from cooldown restrictions. Plan your launch discount (7–14 days at 10%–15%) so it does not lock you out of an upcoming genre festival.',
        ],
      },
    ],
    relatedSlugs: ['boxleiter-method-accuracy', 'steam-refund-rate-benchmarks', 'steam-vat-tax-withholding'],
  },
  {
    slug: 'steam-refund-rate-benchmarks',
    title: 'Steam Refund Rate Benchmarks and the 2-Hour Playtime Cliff',
    shortTitle: 'Steam Refund Benchmarks',
    metaTitle: 'Steam Refund Rate Benchmarks: 5% to 15% By Genre',
    metaDesc: 'Real Steam refund rate benchmarks by genre, why sub-2-hour games lose 12%–15% to refunds, and how to lower refund churn.',
    category: 'Retention & Refunds',
    readTime: '5 min read',
    updatedAt: '2026-03-15',
    summary:
      'Valve grants no-questions-asked refunds on any Steam purchase played under 2 hours within 14 days. Across indie releases, healthy refund rates cluster between 6% and 9%, while short narrative/horror games or poorly optimized launches routinely cross 12%–15%.',
    whoShouldSkip:
      'If your refund rate is already below 6%, stop optimizing against refunds—you are likely leaving top-of-funnel volume on the table by being overly cautious in store positioning.',
    ctaPreset: { mode: 'reviews', reviews: 400, priceUsd: 14.99, refundRatePct: 12 },
    ctaLabel: 'Model Refund Impact on Net →',
    sections: [
      {
        heading: 'Refund Rate Benchmarks Across Indie Genres',
        paragraphs: [
          'Refunds hit your waterfall before VAT and before Valve’s 30% cut, meaning every refunded dollar wipes out 100% of the net profit that unit would have generated. On a $250,000 gross title, cutting refunds from 13% down to 7% recovers roughly $9,500 in pure net studio profit.',
        ],
        table: {
          headers: ['Genre / Situation', 'Typical Refund Rate', 'Primary Refund Trigger'],
          rows: [
            ['Cozy Sim / Strategy / Roguelike', '5.5% – 8.0%', 'Hardware stutter or missing controller support'],
            ['Mid-Length Action / Metroidvania', '7.5% – 10.0%', 'Early difficulty spikes or unclear controls'],
            ['Short Horror / Walking Sim (<2h)', '11.5% – 15.0%', 'Players finishing full game inside 2-hour window'],
            ['Unoptimized Day-1 Launch / Crashes', '14.0% – 25.0%+', 'Crash-on-launch, GPU incompatibility, server outages'],
          ],
        },
      },
      {
        heading: 'Three Practical Ways to Cut Steam Refund Rates',
        paragraphs: [
          'First, ship a free Steam Demo before launch and leave it up after launch. Players who dislike your art style, controls, or performance bounce on the free demo instead of buying and refunding—which also protects your Steam review score.',
          'Second, audit the first 15 minutes ruthlessly. Most non-malicious refunds happen within 20 minutes due to unskippable cutscenes, missing keybinding remaps, or blurry default resolution scaling.',
          'Third, show raw gameplay in the first 5 seconds of your store trailer. Cinematic-only trailers attract mismatched buyers who refund immediately once they see the real UI.',
        ],
      },
    ],
    relatedSlugs: ['steam-regional-pricing-discounts', 'boxleiter-method-accuracy', 'indie-publisher-revenue-split'],
  },
  {
    slug: 'indie-publisher-revenue-split',
    title: 'Indie Game Publisher Revenue Split and Recoupment Math',
    shortTitle: 'Publisher Split & Recoup',
    metaTitle: 'Indie Game Publisher Revenue Split & Recoupment Math',
    metaDesc: 'Calculate what an indie studio actually keeps after Valve 30% cut, publisher recoupment, and a 30%–50% ongoing revenue share.',
    category: 'Deal Structure',
    readTime: '6 min read',
    updatedAt: '2026-03-15',
    summary:
      'A 70/30 indie publisher split does not mean you keep 70% of gross sales. After regional pricing, refunds, VAT, and Valve’s 30% platform fee, a 30% publisher split leaves the developer with roughly 40% of effective gross—and only after the publisher recoups its advance.',
    whoShouldSkip:
      'If you already have 50,000+ organic wishlists and enough savings to finish development and QA, a traditional funding publisher will almost certainly cost more in lost net revenue than the incremental visibility they add.',
    ctaPreset: { mode: 'reviews', reviews: 1500, priceUsd: 19.99, publisherSplitPct: 35 },
    ctaLabel: 'Simulate 35% Publisher Split →',
    sections: [
      {
        heading: 'How the Post-Valve Split Stacks Against Studio Cash',
        paragraphs: [
          'Every dollar of customer spend passes through Steam’s waterfall first: regional/discount reduction, refunds, VAT, and Valve’s 30% cut. The publisher and developer split the remaining Post-Valve Net (typically ~58% of effective customer spend).',
          'If your contract gives the publisher 35% of Net Receipts, the studio keeps 65% of 58% = 37.7% of effective gross—and roughly 27% of US list-price gross.',
        ],
        table: {
          headers: ['Publisher Split (Post-Valve)', 'Developer Share of Effective Gross', 'Sales Lift Needed to Break Even vs Self-Pub'],
          rows: [
            ['0% (Self-Published)', '58.0%', '1.00x (Baseline)'],
            ['20% (Marketing-Only Deal)', '46.4%', '1.25x (+25% units)'],
            ['30% (Standard Indie Deal)', '40.6%', '1.43x (+43% units)'],
            ['35% (Funding + Porting)', '37.7%', '1.54x (+54% units)'],
            ['50% (Full Advance / Co-Dev)', '29.0%', '2.00x (+100% units)'],
          ],
        },
      },
      {
        heading: '100% Recoup vs. Soft Recoup Clauses',
        paragraphs: [
          'In a 100% recoupment deal, if a publisher advances $150,000 for development and spends $50,000 on marketing/QA, the publisher takes 100% (or 80%) of the first $200,000 in post-Valve net revenue before the studio sees a single royalty dollar.',
          'Always negotiate a clear cap on recoupable marketing expenses and push for a 70/30 or 80/20 recoup split so your studio still receives operating cashflow during launch quarter.',
        ],
        bullets: [
          'Verify whether the publisher’s advance is non-recourse (never owed back if the game flops).',
          'Cap recoupable marketing and localization costs in writing before signing.',
          'Ensure IP ownership stays 100% with the developer, including sequel rights.',
        ],
      },
    ],
    relatedSlugs: ['valve-revenue-share-tiers', 'steam-vat-tax-withholding', 'boxleiter-method-accuracy'],
  },
];

export function getScenarioBySlug(slug: string): SteamScenario | undefined {
  return STEAM_SCENARIOS.find((s) => s.slug === slug);
}

export function getGuideBySlug(slug: string): SteamGuide | undefined {
  return STEAM_GUIDES.find((g) => g.slug === slug);
}
