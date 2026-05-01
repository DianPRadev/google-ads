import React, { useState, useMemo, useRef } from 'react';
import { TrendingUp, TrendingDown, AlertTriangle, CheckCircle2, XCircle, Upload, Plus, Trash2, Download, BarChart3, Target, DollarSign, Zap, Activity, Eye, MousePointerClick, FileText, Sparkles, ListChecks, Clock, Calendar, CalendarDays, ChevronDown, ChevronRight, Flame } from 'lucide-react';
import Papa from 'papaparse';

const SAMPLE_CAMPAIGNS = [
  { id: 1, name: 'Search - Brand', type: 'Search', impressions: 12400, clicks: 1240, cost: 1850, conversions: 62, conversionValue: 18600, avgCpc: 1.49, qualityScore: 9, searchImprShare: 85 },
  { id: 2, name: 'Search - Roofing Services', type: 'Search', impressions: 45200, clicks: 2260, cost: 11300, conversions: 38, conversionValue: 22800, avgCpc: 5.00, qualityScore: 6, searchImprShare: 42 },
  { id: 3, name: 'Display - Remarketing', type: 'Display', impressions: 180000, clicks: 720, cost: 540, conversions: 8, conversionValue: 2400, avgCpc: 0.75, qualityScore: 7, searchImprShare: 0 },
  { id: 4, name: 'Performance Max - General', type: 'PMax', impressions: 98400, clicks: 1968, cost: 8200, conversions: 24, conversionValue: 14400, avgCpc: 4.17, qualityScore: 0, searchImprShare: 0 },
  { id: 5, name: 'Search - Competitor', type: 'Search', impressions: 8900, clicks: 267, cost: 2400, conversions: 3, conversionValue: 1800, avgCpc: 8.99, qualityScore: 4, searchImprShare: 28 },
];

const EMPTY_CAMPAIGN = { name: '', type: 'Search', impressions: 0, clicks: 0, cost: 0, conversions: 0, conversionValue: 0, avgCpc: 0, qualityScore: 0, searchImprShare: 0 };

// ---------------- Analysis engine ----------------
function analyzeCampaigns(campaigns, goals) {
  const insights = [];
  const targetCpa = parseFloat(goals.targetCpa) || 0;
  const targetRoas = parseFloat(goals.targetRoas) || 0;

  campaigns.forEach(c => {
    const ctr = c.impressions > 0 ? (c.clicks / c.impressions) * 100 : 0;
    const convRate = c.clicks > 0 ? (c.conversions / c.clicks) * 100 : 0;
    const cpa = c.conversions > 0 ? c.cost / c.conversions : 0;
    const roas = c.cost > 0 ? c.conversionValue / c.cost : 0;

    // CTR diagnostics
    if (c.type === 'Search' && ctr < 3 && c.impressions > 1000) {
      insights.push({ campaign: c.name, severity: 'warning', category: 'Ad Copy', issue: `Low CTR (${ctr.toFixed(2)}%)`, recommendation: 'Rewrite headlines with more specific value props, add pricing/offers, test Dynamic Search Ads, and include strong CTAs. Aim for 5%+ CTR on search.' });
    }
    if (c.type === 'Display' && ctr < 0.3 && c.impressions > 5000) {
      insights.push({ campaign: c.name, severity: 'info', category: 'Creative', issue: `Low display CTR (${ctr.toFixed(2)}%)`, recommendation: 'Refresh creative assets — add motion/video, test 3-5 new image variants, refine audience targeting to in-market segments.' });
    }

    // Quality Score diagnostics
    if (c.type === 'Search' && c.qualityScore > 0 && c.qualityScore < 6) {
      insights.push({ campaign: c.name, severity: 'critical', category: 'Quality Score', issue: `QS of ${c.qualityScore}/10 inflating CPCs`, recommendation: 'Tighten ad groups to single-theme keywords (SKAGs), align ad copy with keyword intent, improve landing page speed (<3s) and relevance. Fixing QS from 5→8 typically cuts CPC by 30-40%.' });
    }

    // CPA diagnostics
    if (targetCpa > 0 && cpa > targetCpa * 1.3 && c.conversions > 0) {
      insights.push({ campaign: c.name, severity: 'critical', category: 'Cost Efficiency', issue: `CPA $${cpa.toFixed(2)} is ${((cpa/targetCpa - 1) * 100).toFixed(0)}% above target`, recommendation: `Lower bids 15-20%, pause bottom-quartile keywords, add negative keywords, shift budget to better-performing ad groups. Target CPA: $${targetCpa}.` });
    }
    if (targetCpa > 0 && cpa > 0 && cpa < targetCpa * 0.7 && c.conversions >= 5) {
      insights.push({ campaign: c.name, severity: 'success', category: 'Scale Opportunity', issue: `CPA $${cpa.toFixed(2)} is well under target`, recommendation: `Increase daily budget 25-50% and raise bids 10-15%. Room to scale while staying profitable.` });
    }

    // ROAS diagnostics
    if (targetRoas > 0 && roas < targetRoas * 0.7 && c.cost > 500) {
      insights.push({ campaign: c.name, severity: 'critical', category: 'ROAS', issue: `ROAS ${roas.toFixed(2)}x below ${targetRoas}x target`, recommendation: 'Switch to Target ROAS bidding, exclude low-value conversion actions, refine audience targeting. Consider pausing if below 1.5x after 30 days.' });
    }

    // Conversion rate
    if (convRate < 1 && c.clicks > 100) {
      insights.push({ campaign: c.name, severity: 'warning', category: 'Landing Page', issue: `Conv rate ${convRate.toFixed(2)}% is low`, recommendation: 'Audit landing page: match ad promise, reduce form fields, add trust signals (reviews, certifications), test click-to-call for mobile, improve page speed.' });
    }

    // Impression share
    if (c.type === 'Search' && c.searchImprShare > 0 && c.searchImprShare < 50) {
      insights.push({ campaign: c.name, severity: 'info', category: 'Reach', issue: `Only ${c.searchImprShare}% search impression share`, recommendation: `Losing ${100 - c.searchImprShare}% of eligible impressions. Increase budget if budget-limited, raise bids if rank-limited. Check Auction Insights report to identify competitors.` });
    }

    // PMax / no QS visibility
    if (c.type === 'PMax' && c.conversions > 0) {
      insights.push({ campaign: c.name, severity: 'info', category: 'PMax Optimization', issue: 'PMax campaigns have limited transparency', recommendation: 'Use asset group reporting, add brand exclusions, feed high-quality audience signals, monitor placement report. Separate branded traffic into a dedicated search campaign.' });
    }

    // Zero conversions w/ meaningful spend
    if (c.conversions === 0 && c.cost > 300) {
      insights.push({ campaign: c.name, severity: 'critical', category: 'Waste', issue: `$${c.cost.toFixed(0)} spent, 0 conversions`, recommendation: 'Pause immediately OR verify conversion tracking is firing. Check Google Tag Assistant, review search terms for irrelevance, add negatives, reduce match types to phrase/exact.' });
    }

    // Competitor campaigns w/ high CPC
    if (/competitor/i.test(c.name) && c.avgCpc > 5) {
      insights.push({ campaign: c.name, severity: 'warning', category: 'Strategy', issue: `Competitor bidding at $${c.avgCpc.toFixed(2)} CPC`, recommendation: 'Competitor campaigns rarely pay back unless you convert at 2x normal rate. Test tightly with small budget ($500/mo), measure assisted conversions, pause if ROAS < 2x.' });
    }
  });

  // Portfolio-level insights
  const totalCost = campaigns.reduce((s, c) => s + c.cost, 0);
  const totalConv = campaigns.reduce((s, c) => s + c.conversions, 0);
  const totalValue = campaigns.reduce((s, c) => s + c.conversionValue, 0);
  const searchCost = campaigns.filter(c => c.type === 'Search').reduce((s, c) => s + c.cost, 0);
  const displayCost = campaigns.filter(c => c.type === 'Display').reduce((s, c) => s + c.cost, 0);

  if (totalCost > 0 && displayCost / totalCost > 0.4) {
    insights.push({ campaign: 'Portfolio', severity: 'warning', category: 'Budget Mix', issue: `Display is ${((displayCost/totalCost)*100).toFixed(0)}% of spend`, recommendation: 'Display typically has 5-10x lower conversion rates than search. Shift budget toward high-intent search and remarketing-only display.' });
  }

  const noPmax = !campaigns.some(c => c.type === 'PMax');
  if (noPmax && totalConv > 30) {
    insights.push({ campaign: 'Portfolio', severity: 'info', category: 'Opportunity', issue: 'No Performance Max campaign running', recommendation: 'With 30+ monthly conversions, PMax can expand reach across YouTube, Display, Discover, Maps. Start with 20% of search budget, feed quality audience signals.' });
  }

  return { insights, totals: { totalCost, totalConv, totalValue, avgCpa: totalConv > 0 ? totalCost / totalConv : 0, avgRoas: totalCost > 0 ? totalValue / totalCost : 0 } };
}

// ---------------- Keyword & Ad Copy Recommendations ----------------
function generateKeywordRecs(business, offering) {
  if (!business || !offering) return null;
  const b = business.toLowerCase();
  const o = offering.toLowerCase();
  return {
    exactMatch: [`[${o} ${b}]`, `[${o} near me]`, `[best ${o}]`, `[${o} cost]`, `[${o} quotes]`],
    phraseMatch: [`"${o} services"`, `"local ${o}"`, `"affordable ${o}"`, `"${o} company"`, `"${o} contractor"`],
    negative: ['free', 'diy', 'how to', 'jobs', 'salary', 'cheap', 'wholesale', 'tutorial', 'youtube'],
    longTail: [`emergency ${o} service`, `licensed ${o} professional`, `same day ${o}`, `${o} consultation free`, `top rated ${o} company`],
    adHeadlines: [
      `${o.charAt(0).toUpperCase() + o.slice(1)} Experts — Free Quote`,
      `Licensed ${o.charAt(0).toUpperCase() + o.slice(1)} Pros Near You`,
      `Same-Day ${o.charAt(0).toUpperCase() + o.slice(1)} Service`,
      `Save 20% on ${o.charAt(0).toUpperCase() + o.slice(1)} — Limited`,
      `5-Star Rated — 500+ Reviews`,
      `BBB Accredited • Insured`,
      `Call Now: Fast Response`,
      `Financing Available • 0% APR`,
    ],
    descriptions: [
      `Get a free, no-obligation quote for ${o} in under 24 hours. Licensed, insured, and locally owned.`,
      `Trusted by 1,000+ customers. Transparent pricing, warranty on all work, financing options available.`,
      `Tap to call or fill out our 30-second form. Same-day estimates available in most areas.`,
    ],
  };
}

// ---------------- Budget Optimizer ----------------
function budgetOptimizer(campaigns, newBudget) {
  const budget = parseFloat(newBudget);
  if (!budget || budget <= 0 || campaigns.length === 0) return null;

  const scored = campaigns.map(c => {
    const cpa = c.conversions > 0 ? c.cost / c.conversions : Infinity;
    const roas = c.cost > 0 ? c.conversionValue / c.cost : 0;
    const score = (roas * 0.6) + (c.conversions / 10 * 0.2) + ((c.clicks / Math.max(c.impressions, 1)) * 100 * 0.2);
    return { ...c, cpa, roas, score };
  });

  const totalScore = scored.reduce((s, c) => s + Math.max(c.score, 0.1), 0);
  return scored.map(c => ({
    name: c.name,
    currentCost: c.cost,
    recommendedBudget: Math.round((Math.max(c.score, 0.1) / totalScore) * budget),
    change: Math.round((Math.max(c.score, 0.1) / totalScore) * budget) - c.cost,
    score: c.score.toFixed(2),
    reasoning: c.score > 2 ? 'Top performer — scale up' : c.score > 1 ? 'Solid — maintain' : c.score > 0.3 ? 'Underperforming — reduce' : 'Consider pausing',
  }));
}

// ---------------- Action Plan Generator ----------------
// Translates raw insights into a sequenced, time-boxed playbook with concrete steps.
function generateActionPlan(campaigns, insights, totals, goals) {
  const actions = [];
  const targetCpa = parseFloat(goals.targetCpa) || 0;
  const targetRoas = parseFloat(goals.targetRoas) || 0;

  // ----- THIS WEEK (stop-the-bleed actions) -----
  const wasted = campaigns.filter(c => c.conversions === 0 && c.cost > 300);
  if (wasted.length > 0) {
    actions.push({
      tier: 'this-week',
      priority: 1,
      title: 'Stop spend on zero-conversion campaigns',
      affected: wasted.map(c => c.name),
      effort: '15 min',
      impact: `Save $${wasted.reduce((s, c) => s + c.cost, 0).toFixed(0)}/period`,
      impactType: 'savings',
      steps: [
        'Open Google Ads → Campaigns view',
        `Pause: ${wasted.map(c => `"${c.name}"`).join(', ')}`,
        'Verify conversion tracking with Google Tag Assistant before re-enabling',
        'Pull Search Terms report for last 30 days — identify irrelevant queries',
        'Add at least 10 negative keywords from junk queries',
        'Switch match types from Broad → Phrase or Exact',
        'Only relaunch after fixing tracking + negatives',
      ],
    });
  }

  const lowQs = campaigns.filter(c => c.type === 'Search' && c.qualityScore > 0 && c.qualityScore < 6);
  if (lowQs.length > 0) {
    actions.push({
      tier: 'this-week',
      priority: 2,
      title: 'Fix Quality Score on bleeding campaigns',
      affected: lowQs.map(c => c.name),
      effort: '2-3 hours',
      impact: 'Reduce CPCs 30-40% within 2 weeks',
      impactType: 'cost-reduction',
      steps: [
        'For each low-QS campaign, identify keywords with QS < 7 (Columns → Quality Score)',
        'Group keywords into single-themed ad groups (15-20 keywords max per group)',
        'Write 3 new RSAs per ad group with the keyword in Headline 1',
        'Audit landing page: must mention exact keyword in H1, load < 3s on mobile',
        'Add expected CTR signals: prices, "free quote", urgency',
        'Wait 7-10 days for Google to recalculate QS',
      ],
    });
  }

  const overCpa = campaigns.filter(c => targetCpa > 0 && c.conversions > 0 && (c.cost / c.conversions) > targetCpa * 1.3);
  if (overCpa.length > 0) {
    actions.push({
      tier: 'this-week',
      priority: 3,
      title: 'Cut CPA on over-target campaigns',
      affected: overCpa.map(c => c.name),
      effort: '1 hour',
      impact: `Bring CPA toward $${targetCpa} target`,
      impactType: 'cost-reduction',
      steps: [
        'Lower Max CPC bids by 15-20% on each over-target campaign',
        'Identify bottom-quartile keywords by conversions and pause them',
        'Add geo-exclusions for low-performing regions (check Locations report)',
        'Add device bid adjustments: -20% on Tablet if conversions are weak there',
        'Add dayparting: pause hours with 0 conversions over last 30 days',
        'Switch bidding strategy to Target CPA at your goal value (only if 30+ conversions in last 30 days)',
      ],
    });
  }

  // ----- THIS MONTH (optimization & growth) -----
  const lowCtr = campaigns.filter(c => c.type === 'Search' && c.impressions > 1000 && (c.clicks / c.impressions * 100) < 3);
  if (lowCtr.length > 0) {
    actions.push({
      tier: 'this-month',
      priority: 4,
      title: 'Rewrite ad copy on low-CTR search campaigns',
      affected: lowCtr.map(c => c.name),
      effort: '3-4 hours',
      impact: 'Lift CTR to 5%+ → more clicks at same cost',
      impactType: 'performance',
      steps: [
        'Pull current ad performance — identify your single best-performing headline as control',
        'Write 12-15 new headlines per ad group covering: pain points, numbers/stats, urgency, social proof, offers, CTAs',
        'Write 4 new descriptions emphasizing differentiators + clear next step',
        'Pin top headline to position 1 only if it must always show; otherwise let Google rotate',
        'Add ALL extensions: sitelinks (4+), callouts (6+), structured snippets, call, location',
        'Wait 14 days, then pause headlines with < 3% CTR vs ad-group avg',
      ],
    });
  }

  const lowConvRate = campaigns.filter(c => c.clicks > 100 && (c.conversions / c.clicks * 100) < 1);
  if (lowConvRate.length > 0) {
    actions.push({
      tier: 'this-month',
      priority: 5,
      title: 'Fix landing page conversion rate',
      affected: lowConvRate.map(c => c.name),
      effort: '1-2 weeks',
      impact: 'Double conversion rate (1% → 2%+ typical)',
      impactType: 'performance',
      steps: [
        'Run PageSpeed Insights — fix anything below 80 on mobile (compress images, defer JS)',
        'Match landing page H1 word-for-word to your top ad headline',
        'Reduce form fields to 3 max (Name, Phone, Service Type)',
        'Add click-to-call button as primary mobile CTA, sticky on scroll',
        'Add 3 trust signals above the fold: BBB / license number / star rating with review count',
        'Add testimonial with photo + specific result (not "great service!")',
        'Set up Hotjar or Microsoft Clarity for 1 week — watch 20+ session recordings',
        'A/B test headline + CTA via VWO, Convert, or similar',
      ],
    });
  }

  const lowImprShare = campaigns.filter(c => c.type === 'Search' && c.searchImprShare > 0 && c.searchImprShare < 50);
  if (lowImprShare.length > 0) {
    const avgLost = Math.round(lowImprShare.reduce((s, c) => s + (100 - c.searchImprShare), 0) / lowImprShare.length);
    actions.push({
      tier: 'this-month',
      priority: 6,
      title: 'Capture lost impression share',
      affected: lowImprShare.map(c => c.name),
      effort: '1 hour + budget',
      impact: `Capture ${avgLost}% more eligible impressions on average`,
      impactType: 'growth',
      steps: [
        'Check "Search lost IS (budget)" vs "Search lost IS (rank)" columns',
        'If budget-limited: increase daily budget 20% on profitable campaigns only',
        'If rank-limited: improve Quality Score first, then raise bids 10-15%',
        'Run Auction Insights report — identify top 3 competitors',
        'Check competitor ads — are they offering something you\'re not? (financing, warranty, free X)',
        'Add competitor brand names as negatives if you\'re wasting on irrelevant matches',
      ],
    });
  }

  // Scale opportunity: under-target CPA with proven volume
  const scaleOps = campaigns.filter(c => targetCpa > 0 && c.conversions >= 5 && (c.cost / c.conversions) < targetCpa * 0.7);
  if (scaleOps.length > 0) {
    actions.push({
      tier: 'this-month',
      priority: 7,
      title: 'Scale up your winners',
      affected: scaleOps.map(c => c.name),
      effort: '30 min/week ongoing',
      impact: `Capture incremental conversions at profitable CPA`,
      impactType: 'growth',
      steps: [
        'Increase daily budget 25% on each winning campaign',
        'Raise Max CPC bids 10-15% to capture more auctions',
        'Wait 7 days, monitor CPA — if still under target, repeat',
        'Expand keyword themes: review Search Terms for high-converting variations, add as exact match',
        'Duplicate the campaign with new geo-targets (test adjacent cities/regions)',
        'Add similar audiences and customer match lists from converters',
        'Set automated rule: "Pause if 7-day CPA > $X" as safety net',
      ],
    });
  }

  // ----- NEXT QUARTER (strategic / structural) -----
  const totalCost = totals.totalCost;
  const displayCost = campaigns.filter(c => c.type === 'Display').reduce((s, c) => s + c.cost, 0);
  if (totalCost > 0 && displayCost / totalCost > 0.4) {
    actions.push({
      tier: 'next-quarter',
      priority: 8,
      title: 'Rebalance display-heavy budget toward search',
      affected: ['Portfolio'],
      effort: '1 week phased',
      impact: 'Higher conversion rate, lower CPA across portfolio',
      impactType: 'strategic',
      steps: [
        'Audit display campaigns: separate prospecting from remarketing',
        'Pause cold-prospecting display unless ROAS > 2x — it rarely converts',
        'Keep remarketing display only (audience: site visitors, last 30-90 days)',
        'Reallocate 60% of display budget to top-performing search campaigns',
        'Use remaining display budget for remarketing + YouTube (high-intent placements)',
        'Re-evaluate after 30 days based on portfolio CPA and ROAS',
      ],
    });
  }

  const noPmax = !campaigns.some(c => c.type === 'PMax');
  if (noPmax && totals.totalConv > 30) {
    actions.push({
      tier: 'next-quarter',
      priority: 9,
      title: 'Launch a Performance Max campaign',
      affected: ['Portfolio'],
      effort: '1 week setup',
      impact: 'Expand reach 20-40% across YouTube, Discover, Maps',
      impactType: 'growth',
      steps: [
        'Define conversion action with realistic Target CPA (start at 1.2x your search CPA)',
        'Build asset group: 5+ images (1200x1200, 1200x628, 960x1200), 5 videos (or let Google generate), 5 logos, 15 headlines, 5 descriptions',
        'Feed audience signals: customer match list, top converters, in-market segments',
        'Add brand exclusions to prevent cannibalizing branded search',
        'Start at 20% of search budget — never put PMax first',
        'Monitor Asset Group + Placement reports weekly',
        'Kill creative assets rated "Low" by Google after 14 days',
      ],
    });
  }

  // Conversion tracking foundation
  if (totals.totalConv > 0 && targetRoas === 0) {
    actions.push({
      tier: 'next-quarter',
      priority: 10,
      title: 'Build value-based conversion tracking',
      affected: ['Account-wide'],
      effort: '1-2 weeks',
      impact: 'Unlock Target ROAS bidding + better Smart Bidding signals',
      impactType: 'strategic',
      steps: [
        'Set up Enhanced Conversions (hashed email/phone passback) for accuracy',
        'Assign dollar values to each conversion type — even leads (lead × close rate × avg deal value)',
        'Pass dynamic conversion values via dataLayer for e-commerce',
        'Connect offline conversions if you sell via phone/in-person (CRM → Google Ads via API or upload)',
        'Configure GA4 → Google Ads import for cross-channel attribution',
        'Once 30+ value-based conversions/month: switch to Target ROAS bidding',
        'Set Target ROAS at 80% of current ROAS, then increase 10% monthly',
      ],
    });
  }

  // Negative keyword hygiene (always recommended)
  actions.push({
    tier: 'next-quarter',
    priority: 11,
    title: 'Build a master negative keyword strategy',
    affected: ['Account-wide'],
    effort: '4 hours setup + 30 min/week',
    impact: '10-25% reduction in wasted spend',
    impactType: 'cost-reduction',
    steps: [
      'Pull Search Terms report for last 90 days, sort by cost descending',
      'Tag every irrelevant query — these become negatives',
      'Build 3 negative keyword lists: "Brand Negatives", "Junk Queries", "Wrong Intent"',
      'Apply lists at account level via Shared Library',
      'Add common junk: "free", "DIY", "jobs", "salary", "wholesale", "youtube", "tutorial"',
      'Add competitor brand names if you don\'t want to bid on them',
      'Schedule recurring weekly task: review last 7 days search terms, add 5-10 negatives',
    ],
  });

  // Sort: tier order, then priority
  const tierOrder = { 'this-week': 0, 'this-month': 1, 'next-quarter': 2 };
  actions.sort((a, b) => tierOrder[a.tier] - tierOrder[b.tier] || a.priority - b.priority);

  return actions;
}

// ---------------- Component ----------------
export default function GoogleAdsAnalyzer() {
  const [campaigns, setCampaigns] = useState(SAMPLE_CAMPAIGNS);
  const [goals, setGoals] = useState({ targetCpa: 200, targetRoas: 3 });
  const [tab, setTab] = useState('dashboard');
  const [business, setBusiness] = useState('');
  const [offering, setOffering] = useState('');
  const [newBudget, setNewBudget] = useState('');
  const [completedActions, setCompletedActions] = useState({});
  const [expandedAction, setExpandedAction] = useState(null);
  const fileInputRef = useRef(null);

  const { insights, totals } = useMemo(() => analyzeCampaigns(campaigns, goals), [campaigns, goals]);
  const keywordRecs = useMemo(() => generateKeywordRecs(business, offering), [business, offering]);
  const budgetRecs = useMemo(() => budgetOptimizer(campaigns, newBudget), [campaigns, newBudget]);
  const actionPlan = useMemo(() => generateActionPlan(campaigns, insights, totals, goals), [campaigns, insights, totals, goals]);

  const addCampaign = () => setCampaigns([...campaigns, { ...EMPTY_CAMPAIGN, id: Date.now(), name: `Campaign ${campaigns.length + 1}` }]);
  const removeCampaign = (id) => setCampaigns(campaigns.filter(c => c.id !== id));
  const updateCampaign = (id, field, value) => {
    setCampaigns(campaigns.map(c => c.id === id ? { ...c, [field]: field === 'name' || field === 'type' ? value : parseFloat(value) || 0 } : c));
  };
  const loadSample = () => setCampaigns(SAMPLE_CAMPAIGNS);
  const clearAll = () => setCampaigns([]);

  const handleCsvUpload = (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    Papa.parse(file, {
      header: true,
      skipEmptyLines: true,
      complete: (results) => {
        const mapped = results.data.map((row, i) => {
          const keys = Object.keys(row).reduce((acc, k) => { acc[k.toLowerCase().replace(/[^a-z]/g, '')] = row[k]; return acc; }, {});
          return {
            id: Date.now() + i,
            name: keys.campaign || keys.campaignname || keys.name || `Campaign ${i + 1}`,
            type: keys.campaigntype || keys.type || 'Search',
            impressions: parseFloat((keys.impressions || '0').toString().replace(/,/g, '')) || 0,
            clicks: parseFloat((keys.clicks || '0').toString().replace(/,/g, '')) || 0,
            cost: parseFloat((keys.cost || keys.spend || '0').toString().replace(/[$,]/g, '')) || 0,
            conversions: parseFloat((keys.conversions || keys.conv || '0').toString().replace(/,/g, '')) || 0,
            conversionValue: parseFloat((keys.conversionvalue || keys.convvalue || keys.allconvvalue || '0').toString().replace(/[$,]/g, '')) || 0,
            avgCpc: parseFloat((keys.avgcpc || keys.cpc || '0').toString().replace(/[$,]/g, '')) || 0,
            qualityScore: parseFloat(keys.qualityscore || keys.qs || '0') || 0,
            searchImprShare: parseFloat((keys.searchimpressionshare || keys.searchimprshare || keys.imprshare || '0').toString().replace(/[%,]/g, '')) || 0,
          };
        }).filter(c => c.name && c.name !== 'Total');
        if (mapped.length > 0) setCampaigns(mapped);
      },
    });
  };

  const exportReport = () => {
    const report = {
      generatedAt: new Date().toISOString(),
      goals,
      portfolioTotals: totals,
      campaigns,
      insights,
      keywordRecommendations: keywordRecs,
      budgetRecommendations: budgetRecs,
    };
    const blob = new Blob([JSON.stringify(report, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `google-ads-report-${new Date().toISOString().split('T')[0]}.json`;
    a.click();
  };

  const severityStyles = {
    critical: 'border-l-4 border-red-500 bg-red-950/40',
    warning: 'border-l-4 border-amber-500 bg-amber-950/30',
    info: 'border-l-4 border-sky-500 bg-sky-950/30',
    success: 'border-l-4 border-emerald-500 bg-emerald-950/30',
  };
  const severityIcons = {
    critical: <XCircle className="w-4 h-4 text-red-400" />,
    warning: <AlertTriangle className="w-4 h-4 text-amber-400" />,
    info: <Eye className="w-4 h-4 text-sky-400" />,
    success: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
  };

  const Stat = ({ icon: Icon, label, value, sub, accent }) => (
    <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-4">
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs uppercase tracking-widest text-zinc-500 font-mono">{label}</span>
        <Icon className={`w-4 h-4 ${accent || 'text-zinc-600'}`} />
      </div>
      <div className="text-2xl font-bold text-zinc-100">{value}</div>
      {sub && <div className="text-xs text-zinc-500 mt-1">{sub}</div>}
    </div>
  );

  const critCount = insights.filter(i => i.severity === 'critical').length;
  const warnCount = insights.filter(i => i.severity === 'warning').length;
  const opCount = insights.filter(i => i.severity === 'success').length;

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100 font-sans">
      {/* Header */}
      <header className="border-b border-zinc-800 bg-zinc-950 sticky top-0 z-10 backdrop-blur">
        <div className="max-w-7xl mx-auto px-6 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-lg bg-gradient-to-br from-blue-500 to-emerald-500 flex items-center justify-center">
              <BarChart3 className="w-5 h-5 text-white" />
            </div>
            <div>
              <h1 className="text-lg font-bold tracking-tight">Google Ads Analyzer</h1>
              <p className="text-xs text-zinc-500 font-mono">Performance diagnostics &amp; AI recommendations</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={loadSample} className="text-xs px-3 py-2 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-300 transition">Load sample</button>
            <button onClick={exportReport} className="text-xs px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white font-medium flex items-center gap-1.5 transition">
              <Download className="w-3.5 h-3.5" /> Export
            </button>
          </div>
        </div>
        <div className="max-w-7xl mx-auto px-6 flex gap-1 border-t border-zinc-900">
          {[
            { id: 'dashboard', label: 'Dashboard', icon: Activity },
            { id: 'campaigns', label: 'Campaigns', icon: Target },
            { id: 'insights', label: 'Insights & Recommendations', icon: Sparkles, badge: insights.length },
            { id: 'actionplan', label: 'Action Plan', icon: ListChecks, badge: actionPlan.length },
            { id: 'keywords', label: 'Keywords & Ad Copy', icon: FileText },
            { id: 'budget', label: 'Budget Optimizer', icon: DollarSign },
          ].map(t => (
            <button
              key={t.id}
              onClick={() => setTab(t.id)}
              className={`flex items-center gap-2 px-4 py-3 text-sm border-b-2 transition ${tab === t.id ? 'border-emerald-500 text-white' : 'border-transparent text-zinc-500 hover:text-zinc-300'}`}
            >
              <t.icon className="w-4 h-4" />
              {t.label}
              {t.badge > 0 && <span className="text-xs bg-zinc-800 text-zinc-300 px-1.5 rounded-full">{t.badge}</span>}
            </button>
          ))}
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-6 py-8">
        {/* DASHBOARD */}
        {tab === 'dashboard' && (
          <div className="space-y-6">
            <div className="grid grid-cols-2 md:grid-cols-4 gap-3">
              <Stat icon={DollarSign} label="Total Spend" value={`$${totals.totalCost.toLocaleString(undefined, {maximumFractionDigits: 0})}`} sub={`Across ${campaigns.length} campaigns`} accent="text-emerald-400" />
              <Stat icon={Target} label="Conversions" value={totals.totalConv.toFixed(0)} sub={`$${totals.avgCpa.toFixed(2)} avg CPA`} accent="text-blue-400" />
              <Stat icon={TrendingUp} label="Conv. Value" value={`$${totals.totalValue.toLocaleString(undefined, {maximumFractionDigits: 0})}`} sub={`${totals.avgRoas.toFixed(2)}x ROAS`} accent="text-purple-400" />
              <Stat icon={Zap} label="Action Items" value={insights.length} sub={`${critCount} critical, ${opCount} scale ops`} accent="text-amber-400" />
            </div>

            <div className="grid md:grid-cols-2 gap-4">
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2"><Target className="w-4 h-4 text-emerald-400" /> Performance Goals</h3>
                <div className="space-y-3">
                  <div>
                    <label className="text-xs text-zinc-500 uppercase tracking-wider font-mono">Target CPA ($)</label>
                    <input
                      type="number"
                      value={goals.targetCpa}
                      onChange={(e) => setGoals({ ...goals, targetCpa: e.target.value })}
                      className="mt-1 w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="text-xs text-zinc-500 uppercase tracking-wider font-mono">Target ROAS (x)</label>
                    <input
                      type="number"
                      step="0.1"
                      value={goals.targetRoas}
                      onChange={(e) => setGoals({ ...goals, targetRoas: e.target.value })}
                      className="mt-1 w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>
                <p className="text-xs text-zinc-600 mt-4">Goals drive diagnostic thresholds. Adjust to match your unit economics.</p>
              </div>

              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2"><Activity className="w-4 h-4 text-blue-400" /> Campaign Performance</h3>
                <div className="space-y-2">
                  {campaigns.slice(0, 5).map(c => {
                    const roas = c.cost > 0 ? c.conversionValue / c.cost : 0;
                    const pct = Math.min(roas / (parseFloat(goals.targetRoas) || 3) * 100, 100);
                    return (
                      <div key={c.id}>
                        <div className="flex justify-between text-xs mb-1">
                          <span className="text-zinc-300 truncate max-w-[60%]">{c.name}</span>
                          <span className={`font-mono ${roas >= parseFloat(goals.targetRoas) ? 'text-emerald-400' : 'text-amber-400'}`}>{roas.toFixed(2)}x</span>
                        </div>
                        <div className="h-1.5 bg-zinc-800 rounded-full overflow-hidden">
                          <div className={`h-full ${roas >= parseFloat(goals.targetRoas) ? 'bg-emerald-500' : 'bg-amber-500'}`} style={{ width: `${pct}%` }} />
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {insights.length > 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                <h3 className="text-sm font-semibold mb-4 flex items-center gap-2"><AlertTriangle className="w-4 h-4 text-amber-400" /> Top Priorities</h3>
                <div className="space-y-2">
                  {insights.filter(i => i.severity === 'critical').slice(0, 3).map((i, idx) => (
                    <div key={idx} className={`p-3 rounded ${severityStyles[i.severity]}`}>
                      <div className="flex items-start gap-2">
                        {severityIcons[i.severity]}
                        <div className="flex-1">
                          <div className="flex justify-between items-center mb-1">
                            <span className="text-xs font-mono text-zinc-400">{i.campaign}</span>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-400">{i.category}</span>
                          </div>
                          <p className="text-sm font-medium text-zinc-200">{i.issue}</p>
                          <p className="text-xs text-zinc-400 mt-1">{i.recommendation}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
                {critCount > 3 && <button onClick={() => setTab('insights')} className="text-xs text-emerald-400 mt-3 hover:underline">View all {insights.length} insights →</button>}
              </div>
            )}
          </div>
        )}

        {/* CAMPAIGNS */}
        {tab === 'campaigns' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold">Campaign Data</h2>
                <p className="text-sm text-zinc-500 mt-1">Enter manually or upload a Google Ads CSV export.</p>
              </div>
              <div className="flex gap-2">
                <input ref={fileInputRef} type="file" accept=".csv" onChange={handleCsvUpload} className="hidden" />
                <button onClick={() => fileInputRef.current?.click()} className="text-xs px-3 py-2 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 flex items-center gap-1.5">
                  <Upload className="w-3.5 h-3.5" /> Upload CSV
                </button>
                <button onClick={addCampaign} className="text-xs px-3 py-2 rounded bg-emerald-600 hover:bg-emerald-500 text-white flex items-center gap-1.5">
                  <Plus className="w-3.5 h-3.5" /> Add campaign
                </button>
                <button onClick={clearAll} className="text-xs px-3 py-2 rounded bg-zinc-900 hover:bg-zinc-800 border border-zinc-800 text-zinc-500">Clear</button>
              </div>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
              <div className="overflow-x-auto">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-950 text-xs uppercase tracking-wider text-zinc-500 font-mono">
                    <tr>
                      <th className="text-left p-3">Campaign</th>
                      <th className="text-left p-3">Type</th>
                      <th className="text-right p-3">Impr.</th>
                      <th className="text-right p-3">Clicks</th>
                      <th className="text-right p-3">Cost</th>
                      <th className="text-right p-3">Conv.</th>
                      <th className="text-right p-3">Conv. Value</th>
                      <th className="text-right p-3">Avg CPC</th>
                      <th className="text-right p-3">QS</th>
                      <th className="text-right p-3">Impr. Share</th>
                      <th className="p-3"></th>
                    </tr>
                  </thead>
                  <tbody>
                    {campaigns.map(c => (
                      <tr key={c.id} className="border-t border-zinc-800 hover:bg-zinc-900/50">
                        <td className="p-2"><input className="bg-transparent w-full px-2 py-1 rounded focus:bg-zinc-950 focus:outline focus:outline-1 focus:outline-emerald-500" value={c.name} onChange={(e) => updateCampaign(c.id, 'name', e.target.value)} /></td>
                        <td className="p-2">
                          <select value={c.type} onChange={(e) => updateCampaign(c.id, 'type', e.target.value)} className="bg-zinc-950 border border-zinc-800 rounded px-2 py-1 text-xs">
                            <option>Search</option><option>Display</option><option>PMax</option><option>Shopping</option><option>Video</option><option>Discovery</option>
                          </select>
                        </td>
                        {['impressions','clicks','cost','conversions','conversionValue','avgCpc','qualityScore','searchImprShare'].map(f => (
                          <td key={f} className="p-2">
                            <input type="number" step="any" className="bg-transparent w-20 text-right px-2 py-1 rounded focus:bg-zinc-950 focus:outline focus:outline-1 focus:outline-emerald-500 font-mono text-xs" value={c[f]} onChange={(e) => updateCampaign(c.id, f, e.target.value)} />
                          </td>
                        ))}
                        <td className="p-2">
                          <button onClick={() => removeCampaign(c.id)} className="text-zinc-600 hover:text-red-400"><Trash2 className="w-4 h-4" /></button>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {campaigns.length === 0 && (
                <div className="p-10 text-center text-zinc-500 text-sm">
                  No campaigns yet. Click <span className="text-emerald-400">Add campaign</span> or <span className="text-emerald-400">Upload CSV</span> to begin.
                </div>
              )}
            </div>

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 text-xs text-zinc-400">
              <p className="mb-2 text-zinc-300 font-semibold">CSV format:</p>
              <p>Expected columns (flexible match): <code className="text-emerald-400">Campaign, Campaign type, Impressions, Clicks, Cost, Conversions, Conv. value, Avg. CPC, Quality Score, Search impression share</code>. Export from Google Ads → Campaigns → download CSV.</p>
            </div>
          </div>
        )}

        {/* INSIGHTS */}
        {tab === 'insights' && (
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><Sparkles className="w-5 h-5 text-amber-400" /> Insights &amp; Recommendations</h2>
                <p className="text-sm text-zinc-500 mt-1">Automated diagnostics based on your goals and industry benchmarks.</p>
              </div>
              <div className="flex gap-2 text-xs font-mono">
                <span className="px-2 py-1 rounded bg-red-950/50 text-red-400 border border-red-900">{critCount} critical</span>
                <span className="px-2 py-1 rounded bg-amber-950/50 text-amber-400 border border-amber-900">{warnCount} warnings</span>
                <span className="px-2 py-1 rounded bg-emerald-950/50 text-emerald-400 border border-emerald-900">{opCount} opportunities</span>
              </div>
            </div>

            {insights.length === 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-10 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                <p className="text-zinc-300 font-medium">No issues detected</p>
                <p className="text-xs text-zinc-500 mt-1">Add campaign data or adjust goals to generate insights.</p>
              </div>
            )}

            {['critical', 'warning', 'info', 'success'].map(sev => {
              const items = insights.filter(i => i.severity === sev);
              if (items.length === 0) return null;
              return (
                <div key={sev} className="space-y-2">
                  {items.map((i, idx) => (
                    <div key={idx} className={`p-4 rounded-lg ${severityStyles[sev]}`}>
                      <div className="flex items-start gap-3">
                        {severityIcons[sev]}
                        <div className="flex-1">
                          <div className="flex justify-between items-start mb-2">
                            <div>
                              <span className="text-xs font-mono text-zinc-400">{i.campaign}</span>
                              <h4 className="text-sm font-semibold text-zinc-100 mt-0.5">{i.issue}</h4>
                            </div>
                            <span className="text-xs px-2 py-0.5 rounded-full bg-zinc-800 text-zinc-300">{i.category}</span>
                          </div>
                          <p className="text-sm text-zinc-300 leading-relaxed">{i.recommendation}</p>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              );
            })}
          </div>
        )}

        {/* ACTION PLAN */}
        {tab === 'actionplan' && (
          <div className="space-y-6">
            <div className="flex items-start justify-between flex-wrap gap-4">
              <div>
                <h2 className="text-xl font-bold flex items-center gap-2"><ListChecks className="w-5 h-5 text-emerald-400" /> Action Plan</h2>
                <p className="text-sm text-zinc-500 mt-1">Sequenced playbook of what to do, when to do it, and what each move is worth. Check items off as you complete them.</p>
              </div>
              <div className="flex items-center gap-3 text-xs">
                <div className="font-mono text-zinc-400">
                  {Object.values(completedActions).filter(Boolean).length} / {actionPlan.length} done
                </div>
                <div className="w-32 h-2 bg-zinc-900 rounded-full overflow-hidden border border-zinc-800">
                  <div
                    className="h-full bg-emerald-500 transition-all"
                    style={{ width: `${actionPlan.length > 0 ? (Object.values(completedActions).filter(Boolean).length / actionPlan.length) * 100 : 0}%` }}
                  />
                </div>
                {Object.keys(completedActions).length > 0 && (
                  <button
                    onClick={() => setCompletedActions({})}
                    className="text-zinc-500 hover:text-zinc-300 text-xs"
                  >Reset</button>
                )}
              </div>
            </div>

            {actionPlan.length === 0 && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-10 text-center">
                <CheckCircle2 className="w-10 h-10 text-emerald-400 mx-auto mb-3" />
                <p className="text-zinc-300 font-medium">No actions needed</p>
                <p className="text-xs text-zinc-500 mt-1">Add campaigns and goals to generate a custom playbook.</p>
              </div>
            )}

            {[
              { tier: 'this-week', label: 'This Week', sub: 'Stop the bleed — do these first', icon: Flame, accent: 'text-red-400', border: 'border-red-900/60', bg: 'bg-red-950/20' },
              { tier: 'this-month', label: 'This Month', sub: 'Optimize and grow', icon: Calendar, accent: 'text-amber-400', border: 'border-amber-900/60', bg: 'bg-amber-950/10' },
              { tier: 'next-quarter', label: 'Next Quarter', sub: 'Strategic & structural', icon: CalendarDays, accent: 'text-blue-400', border: 'border-blue-900/60', bg: 'bg-blue-950/10' },
            ].map(group => {
              const items = actionPlan.filter(a => a.tier === group.tier);
              if (items.length === 0) return null;
              const groupIcon = <group.icon className={`w-5 h-5 ${group.accent}`} />;
              const completedInGroup = items.filter(a => completedActions[a.priority]).length;

              return (
                <div key={group.tier} className={`border ${group.border} ${group.bg} rounded-lg overflow-hidden`}>
                  <div className="p-4 border-b border-zinc-800/60 flex items-center justify-between">
                    <div className="flex items-center gap-3">
                      {groupIcon}
                      <div>
                        <h3 className={`font-bold text-base ${group.accent}`}>{group.label}</h3>
                        <p className="text-xs text-zinc-500">{group.sub}</p>
                      </div>
                    </div>
                    <div className="text-xs font-mono text-zinc-400">
                      {completedInGroup}/{items.length}
                    </div>
                  </div>

                  <div className="divide-y divide-zinc-800/60">
                    {items.map(action => {
                      const isExpanded = expandedAction === action.priority;
                      const isComplete = !!completedActions[action.priority];
                      const impactStyles = {
                        savings: 'bg-emerald-950/40 text-emerald-400 border-emerald-900',
                        'cost-reduction': 'bg-blue-950/40 text-blue-400 border-blue-900',
                        performance: 'bg-amber-950/40 text-amber-400 border-amber-900',
                        growth: 'bg-purple-950/40 text-purple-400 border-purple-900',
                        strategic: 'bg-zinc-900 text-zinc-300 border-zinc-800',
                      };

                      return (
                        <div key={action.priority} className={`transition ${isComplete ? 'opacity-50' : ''}`}>
                          <div className="p-4">
                            <div className="flex items-start gap-3">
                              <button
                                onClick={() => setCompletedActions({ ...completedActions, [action.priority]: !isComplete })}
                                className={`mt-0.5 w-5 h-5 rounded border-2 flex items-center justify-center flex-shrink-0 transition ${isComplete ? 'bg-emerald-500 border-emerald-500' : 'border-zinc-600 hover:border-zinc-400'}`}
                                aria-label={isComplete ? 'Mark incomplete' : 'Mark complete'}
                              >
                                {isComplete && <CheckCircle2 className="w-3.5 h-3.5 text-zinc-950" strokeWidth={3} />}
                              </button>

                              <div className="flex-1 min-w-0">
                                <div className="flex items-start justify-between gap-3 flex-wrap">
                                  <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2 mb-1.5 flex-wrap">
                                      <span className="text-[10px] font-mono text-zinc-500">#{action.priority}</span>
                                      <span className={`text-[10px] font-medium uppercase tracking-wider px-1.5 py-0.5 rounded border ${impactStyles[action.impactType]}`}>
                                        {action.impactType.replace('-', ' ')}
                                      </span>
                                      <span className="text-[10px] text-zinc-500 flex items-center gap-1">
                                        <Clock className="w-3 h-3" /> {action.effort}
                                      </span>
                                    </div>
                                    <h4 className={`text-sm font-semibold ${isComplete ? 'line-through text-zinc-500' : 'text-zinc-100'}`}>
                                      {action.title}
                                    </h4>
                                    <div className="mt-1.5 flex items-center gap-2 flex-wrap text-xs">
                                      <span className="text-emerald-400 font-medium">→ {action.impact}</span>
                                    </div>
                                    <div className="mt-1.5 flex items-center gap-1 flex-wrap">
                                      {action.affected.map((name, i) => (
                                        <span key={i} className="text-[10px] font-mono text-zinc-400 bg-zinc-900 border border-zinc-800 px-1.5 py-0.5 rounded">
                                          {name}
                                        </span>
                                      ))}
                                    </div>
                                  </div>
                                  <button
                                    onClick={() => setExpandedAction(isExpanded ? null : action.priority)}
                                    className="text-zinc-500 hover:text-zinc-300 flex-shrink-0 flex items-center gap-1 text-xs px-2 py-1 rounded hover:bg-zinc-800/50"
                                  >
                                    {isExpanded ? <ChevronDown className="w-4 h-4" /> : <ChevronRight className="w-4 h-4" />}
                                    {isExpanded ? 'Hide' : `${action.steps.length} steps`}
                                  </button>
                                </div>

                                {isExpanded && (
                                  <div className="mt-3 pl-3 border-l-2 border-zinc-800">
                                    <p className="text-[10px] uppercase tracking-wider text-zinc-500 mb-2 font-semibold">Execution checklist</p>
                                    <ol className="space-y-1.5">
                                      {action.steps.map((step, i) => (
                                        <li key={i} className="flex gap-2 text-xs text-zinc-300">
                                          <span className="text-zinc-600 font-mono flex-shrink-0">{i + 1}.</span>
                                          <span className="leading-relaxed">{step}</span>
                                        </li>
                                      ))}
                                    </ol>
                                  </div>
                                )}
                              </div>
                            </div>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              );
            })}

            {actionPlan.length > 0 && (
              <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 text-xs text-zinc-400">
                <p className="text-zinc-300 font-semibold mb-2 flex items-center gap-1.5"><Sparkles className="w-3.5 h-3.5 text-amber-400" /> How to use this plan</p>
                <ul className="space-y-1 list-disc list-inside text-zinc-400">
                  <li>Work top-down. <span className="text-zinc-300">This Week</span> items are the highest ROI per hour spent.</li>
                  <li>Don't skip ahead — fixing waste &amp; QS first multiplies the impact of every later step.</li>
                  <li>Click an item to expand the execution checklist with exact steps inside Google Ads.</li>
                  <li>Check items off as you complete them. Re-run the analysis after 14 days to refresh the plan.</li>
                </ul>
              </div>
            )}
          </div>
        )}

        {/* KEYWORDS */}
        {tab === 'keywords' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold">Keyword &amp; Ad Copy Generator</h2>
              <p className="text-sm text-zinc-500 mt-1">Tell us your business and main offering to generate a starter keyword &amp; ad copy set.</p>
            </div>

            <div className="grid md:grid-cols-2 gap-3">
              <div>
                <label className="text-xs text-zinc-500 uppercase tracking-wider font-mono">Business / industry</label>
                <input value={business} onChange={(e) => setBusiness(e.target.value)} placeholder="e.g. Chicago roofing company" className="mt-1 w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-emerald-500 outline-none" />
              </div>
              <div>
                <label className="text-xs text-zinc-500 uppercase tracking-wider font-mono">Main offering / service</label>
                <input value={offering} onChange={(e) => setOffering(e.target.value)} placeholder="e.g. roof replacement" className="mt-1 w-full bg-zinc-900 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-emerald-500 outline-none" />
              </div>
            </div>

            {keywordRecs && (
              <div className="grid md:grid-cols-2 gap-4">
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><MousePointerClick className="w-4 h-4 text-emerald-400" /> Exact match (highest intent)</h3>
                  <ul className="space-y-1.5 text-sm font-mono">
                    {keywordRecs.exactMatch.map((k, i) => <li key={i} className="text-zinc-300 bg-zinc-950 px-2 py-1 rounded">{k}</li>)}
                  </ul>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><Target className="w-4 h-4 text-blue-400" /> Phrase match (broader)</h3>
                  <ul className="space-y-1.5 text-sm font-mono">
                    {keywordRecs.phraseMatch.map((k, i) => <li key={i} className="text-zinc-300 bg-zinc-950 px-2 py-1 rounded">{k}</li>)}
                  </ul>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><TrendingUp className="w-4 h-4 text-purple-400" /> Long-tail (lower CPC)</h3>
                  <ul className="space-y-1.5 text-sm font-mono">
                    {keywordRecs.longTail.map((k, i) => <li key={i} className="text-zinc-300 bg-zinc-950 px-2 py-1 rounded">{k}</li>)}
                  </ul>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><TrendingDown className="w-4 h-4 text-red-400" /> Negative keywords (start here)</h3>
                  <ul className="space-y-1.5 text-sm font-mono">
                    {keywordRecs.negative.map((k, i) => <li key={i} className="text-zinc-300 bg-zinc-950 px-2 py-1 rounded">-{k}</li>)}
                  </ul>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 md:col-span-2">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-amber-400" /> Responsive Search Ad — Headlines (30 char max)</h3>
                  <div className="grid md:grid-cols-2 gap-2">
                    {keywordRecs.adHeadlines.map((h, i) => (
                      <div key={i} className="bg-zinc-950 px-3 py-2 rounded text-sm flex justify-between items-center">
                        <span>{h}</span>
                        <span className={`text-xs font-mono ${h.length > 30 ? 'text-red-400' : 'text-zinc-500'}`}>{h.length}/30</span>
                      </div>
                    ))}
                  </div>
                </div>
                <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5 md:col-span-2">
                  <h3 className="text-sm font-semibold mb-3 flex items-center gap-2"><FileText className="w-4 h-4 text-amber-400" /> Descriptions (90 char max)</h3>
                  <div className="space-y-2">
                    {keywordRecs.descriptions.map((d, i) => (
                      <div key={i} className="bg-zinc-950 px-3 py-2 rounded text-sm flex justify-between items-start gap-3">
                        <span className="flex-1">{d}</span>
                        <span className={`text-xs font-mono ${d.length > 90 ? 'text-red-400' : 'text-zinc-500'}`}>{d.length}/90</span>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {!keywordRecs && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-10 text-center">
                <FileText className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                <p className="text-zinc-400 text-sm">Enter your business and main offering above to generate recommendations.</p>
              </div>
            )}
          </div>
        )}

        {/* BUDGET */}
        {tab === 'budget' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-xl font-bold">Budget Optimizer</h2>
              <p className="text-sm text-zinc-500 mt-1">Redistribute budget across campaigns based on ROAS, conversions, and CTR performance.</p>
            </div>

            <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-5">
              <label className="text-xs text-zinc-500 uppercase tracking-wider font-mono">Total monthly budget ($)</label>
              <input type="number" value={newBudget} onChange={(e) => setNewBudget(e.target.value)} placeholder="e.g. 25000" className="mt-1 w-full bg-zinc-950 border border-zinc-800 rounded px-3 py-2 text-sm focus:border-emerald-500 outline-none" />
              <p className="text-xs text-zinc-600 mt-2">Current total spend: ${totals.totalCost.toLocaleString(undefined, {maximumFractionDigits: 0})}</p>
            </div>

            {budgetRecs && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg overflow-hidden">
                <table className="w-full text-sm">
                  <thead className="bg-zinc-950 text-xs uppercase tracking-wider text-zinc-500 font-mono">
                    <tr>
                      <th className="text-left p-3">Campaign</th>
                      <th className="text-right p-3">Current</th>
                      <th className="text-right p-3">Recommended</th>
                      <th className="text-right p-3">Change</th>
                      <th className="text-right p-3">Score</th>
                      <th className="text-left p-3">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {budgetRecs.map((r, i) => (
                      <tr key={i} className="border-t border-zinc-800">
                        <td className="p-3 font-medium">{r.name}</td>
                        <td className="p-3 text-right font-mono text-zinc-400">${r.currentCost.toFixed(0)}</td>
                        <td className="p-3 text-right font-mono text-zinc-100 font-semibold">${r.recommendedBudget.toLocaleString()}</td>
                        <td className={`p-3 text-right font-mono font-semibold ${r.change > 0 ? 'text-emerald-400' : r.change < 0 ? 'text-red-400' : 'text-zinc-500'}`}>
                          {r.change > 0 ? '+' : ''}${r.change.toLocaleString()}
                        </td>
                        <td className="p-3 text-right font-mono text-zinc-400">{r.score}</td>
                        <td className="p-3 text-xs text-zinc-400">{r.reasoning}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}

            {!budgetRecs && (
              <div className="bg-zinc-900 border border-zinc-800 rounded-lg p-10 text-center">
                <DollarSign className="w-10 h-10 text-zinc-600 mx-auto mb-3" />
                <p className="text-zinc-400 text-sm">Enter a monthly budget above to generate optimized allocations.</p>
              </div>
            )}

            <div className="bg-zinc-900/50 border border-zinc-800 rounded-lg p-4 text-xs text-zinc-400">
              <p className="text-zinc-300 font-semibold mb-2">How scoring works:</p>
              <p>Each campaign's score weights ROAS (60%), conversion volume (20%), and CTR (20%). Budget allocation is proportional to score. Use this as a starting point — always consider seasonality, launch/learning phases, and strategic campaigns (brand defense, new market tests) before reallocating.</p>
            </div>
          </div>
        )}
      </main>

      <footer className="border-t border-zinc-800 mt-12 py-6">
        <div className="max-w-7xl mx-auto px-6 text-xs text-zinc-600 flex justify-between">
          <span>Google Ads Analyzer • Generic tool for any business</span>
          <span className="font-mono">Data stays local in your browser</span>
        </div>
      </footer>
    </div>
  );
}
