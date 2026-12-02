import type { FilterState, LeverConfig, OrderRecord, RawPayload } from '../types';

export const DEFAULT_FILTERS: FilterState = {
  dateFrom: '2026-09-01',
  dateTo: '2026-11-30',
  paySeg: 'ALL',
  source: 'ALL',
  pickupCity: 'ALL',
  courier: 'ALL',
  zone: 'ALL',
  state: 'ALL',
  priorRtoOnly: 'ALL',
  outcome: 'ALL',
};

export const DEFAULT_LEVERS: LeverConfig[] = [
  {
    id: 'L1',
    code: 'L1',
    title: 'Pause & Reroute Hoskote + DTDC_Surface',
    owner: 'Ops / Logistics',
    priority: 'P0',
    timeframe: 'Day 1',
    capturePct: 80,
    conservativePct: 80,
    stretchPct: 88,
    description:
      'Hoskote warehouse shipments routed via DTDC_Surface suffered 60.6% closed RTO (129 RTOs / 213 closed; 93.1% in October) with 97.7% returning silently with 0 delivery attempts. 96 In-Flight orders are exposed right now.',
    executionSteps: [
      'Immediately disable DTDC_Surface pickup mapping at Hoskote (Bengaluru) FC in QuickShift routing rules.',
      'Reallocate volume to DelhiveryENT (6.6% RTO at Hoskote) and ShadowfaxBig4 (4.0% RTO at Hoskote).',
      'Audit all 96 currently In-Flight Hoskote + DTDC_Surface AWBs and trigger proactive courier escalation.'
    ],
  },
  {
    id: 'L2',
    code: 'L2',
    title: 'Prior-RTO Customer Verification & COD Block Gate',
    owner: 'Product / OMS + Risk',
    priority: 'P0',
    timeframe: 'Week 1',
    capturePct: 45,
    conservativePct: 45,
    stretchPct: 65,
    description:
      'Customers with >=1 prior RTO exhibit a 28.08% RTO rate (OR 5.43x) — jumping to 32.67% on orders placed immediately after an RTO (median 8.8 days, 80.7% same SKU). Just 196 repeat-RTO users generated 506 RTOs (38.7% of all RTOs).',
    executionSteps: [
      'Flag every User ID and Address ID with >=1 historical RTO inside SF_OMS / Xray before QS creation.',
      'Auto-disable COD for repeat-RTO accounts and require a 1-tap WhatsApp address + slot confirmation before AWB generation.',
      'Pause automatic coach/CMT refills for users whose previous shipment RTO’d until address/phone is re-verified.'
    ],
  },
  {
    id: 'L3',
    code: 'L3',
    title: 'Smart COD Firewall & Prepay Conversion Nudge',
    owner: 'Growth / Checkout + Ops',
    priority: 'P0',
    timeframe: 'Week 1–2',
    capturePct: 35,
    conservativePct: 35,
    stretchPct: 50,
    description:
      'COD orders carry an 8.13x independent odds ratio (25.83% raw / 27.49% closed RTO; 383 RTOs = ₹6.99L payable GMV). 50.9% of COD RTOs are explicit doorstep refusals/verified cancellations and 28.2% are unreachable.',
    executionSteps: [
      'Run automated WhatsApp/IVR intent confirmation within 2 hours of COD order placement on Shopify AF & Backend.',
      'Offer a ₹50–₹75 instant UPI prepay conversion link (post-purchase WhatsApp + checkout nudge) targeting high-risk capsule SKUs & Tier-1/2 risky pincodes.',
      'Auto-cancel unconfirmed high-risk COD orders before pickup manifest to avoid forward + reverse freight loss.'
    ],
  },
  {
    id: 'L4',
    code: 'L4',
    title: 'SUGARFIT_CMT & Albus Refill Opt-In Workflow',
    owner: 'Care Team / Retention',
    priority: 'P1',
    timeframe: 'Week 2–3',
    capturePct: 45,
    conservativePct: 45,
    stretchPct: 60,
    description:
      'SUGARFIT_CMT ₹0 program dispatches show a 16.35% RTO rate (244 RTOs — 3.3x App PrePaid). Customers often have zero financial commitment or weren’t expecting the dispatch (e.g., Vitamin D3, Magnesium, Gift Cards, Protein).',
    executionSteps: [
      'Require customer 1-tap WhatsApp confirmation ("Confirm kit + delivery address + 2-day window") 48h prior to CMT/Albus dispatch.',
      'Eliminate physical shipping for GIFT_CARD SKUs (17.5% RTO across 120 orders) by switching to digital fulfillment.',
      'Surface last-delivery outcome directly in the Care Management portal before coaches schedule refills.'
    ],
  },
  {
    id: 'L5',
    code: 'L5',
    title: 'Courier SLA Reallocation (Ekart & Non-Hoskote DTDC)',
    owner: 'Logistics / Carrier Mgmt',
    priority: 'P1',
    timeframe: 'Week 2',
    capturePct: 35,
    conservativePct: 35,
    stretchPct: 50,
    description:
      'Even after controlling for payment, source, and zone, Ekartsurface (OR 2.76x; 12.7% PrePaid, 50% COD) and DTDC_Surface (OR 2.29x) drive 65%+ silent 0-attempt RTOs without NDR telemetry. ShadowfaxBig4 (2.78% PrePaid) & DelhiveryENT (3.52% PrePaid) outperform sharply.',
    executionSteps: [
      'Shift PrePaid orders off Ekartsurface (also 9.2% pre-ship cancellation rate) to ShadowfaxBig4 & DelhiveryENT.',
      'Enforce mandatory 3-attempt + NDR webhook telemetry SLAs in carrier QBRs; penalize 0-attempt silent RTOs.',
      'Cap ATS share on low-NDR-recovery lanes (ATS NDR save rate is 55.7% vs 69–70% peers).'
    ],
  },
  {
    id: 'L6',
    code: 'L6',
    title: 'Proactive NDR 1→2 Rescue & EDD Breach Alerts',
    owner: 'NDR Ops / CX',
    priority: 'P1',
    timeframe: 'Week 3–4',
    capturePct: 25,
    conservativePct: 25,
    stretchPct: 40,
    description:
      '2,495 orders entered NDR 1 (61.4% overall save rate). Once orders hit NDR 3 (461 orders), save rate collapses from 76.3% (NDR 1) -> 66.3% (NDR 2) -> 15.5% (NDR 3). Breaching QS EDD nearly doubles RTO (10.65% vs 5.52%).',
    executionSteps: [
      'Trigger instant WhatsApp self-reschedule + address pin verification immediately on NDR 1 ("Consignee Unavailable" 343 RTOs).',
      'Deploy live CX outbound calls between NDR 1 and NDR 2 (before the NDR 3 cliff) for orders >₹1,000 and PrePaid.',
      'Send proactive delay reassurance messages whenever transit crosses >4 days or EDD breaches, preventing customer "lost intent" refusals.'
    ],
  },
  {
    id: 'RES',
    code: 'RES',
    title: 'Early Pre-Dispatch Cancel & OTP Delivery Hygiene',
    owner: 'OMS / Tech',
    priority: 'P1',
    timeframe: 'Week 4',
    capturePct: 10,
    conservativePct: 10,
    stretchPct: 20,
    description:
      'Captures remaining PrePaid refusals, OTP delivery code failures (84.5% saveable when caught!), and pre-pickup OMS cancellations where orders still got handed to courier.',
    executionSteps: [
      'Sync Xray CANCELLED events instantly to QuickShift webhook to intercept parcels before pickup scan (eliminates 27+ OMS-cancelled RTOs).',
      'Auto-resend delivery OTP via WhatsApp on OFD morning to eliminate "Consignee did not receive code" / OTP friction.'
    ],
  },
];

export function decodeOrders(payload: RawPayload): OrderRecord[] {
  const { dicts, rows } = payload;
  return rows.map((r) => ({
    orderId: r[0],
    day: r[1],
    outcome: dicts.outcomes[r[2]] as OrderRecord['outcome'],
    status: dicts.statuses[r[3]],
    source: dicts.sources[r[4]],
    paySeg: dicts.paySegs[r[5]] as OrderRecord['paySeg'],
    courier: dicts.couriers[r[6]],
    pickupCity: dicts.pickupCities[r[7]],
    zone: dicts.zones[r[8]],
    state: dicts.states[r[9]],
    pin: r[10],
    city: r[11],
    payableVal: r[12],
    listVal: r[13],
    attempts: r[14],
    ndrSub: dicts.ndrSubs[r[15]],
    ndrOwner: dicts.ndrOwners[r[16]],
    ndr1: dicts.ndr1Remarks[r[17]],
    hasNdr1: r[18] === 1,
    ndrDepth: r[19],
    hasPriorRto: r[20] === 1,
    userOrderSeq: r[21],
    eddBreached: r[22] === 1,
    pickupHrs: r[23],
    transitHrs: r[24],
    skuGroup: dicts.skuGroups[r[25]],
    primarySku: dicts.primarySkus[r[26]],
    userMasked: r[27],
    splitFlag: r[28] === 1,
    riskMask: r[29],
    eddDay: r[30],
    wfLever: dicts.wfLevers[r[31]],
    skuCount: r[32],
    totalUnits: r[33],
    hasOfdEdd: r[34] === 1,
    eddBreachedOfd: r[35] === 1,
  }));
}

export function filterOrders(orders: OrderRecord[], filters: FilterState): OrderRecord[] {
  return orders.filter((o) => {
    if (filters.dateFrom && o.day && o.day < filters.dateFrom) return false;
    if (filters.dateTo && o.day && o.day > filters.dateTo) return false;
    if (filters.paySeg !== 'ALL' && o.paySeg !== filters.paySeg) return false;
    if (filters.source !== 'ALL' && o.source !== filters.source) return false;
    if (filters.pickupCity !== 'ALL' && o.pickupCity !== filters.pickupCity) return false;
    if (filters.courier !== 'ALL' && o.courier !== filters.courier) return false;
    if (filters.zone !== 'ALL' && o.zone !== filters.zone) return false;
    if (filters.state !== 'ALL' && o.state !== filters.state) return false;
    if (filters.outcome !== 'ALL' && o.outcome !== filters.outcome) return false;
    if (filters.priorRtoOnly === 'PRIOR_RTO' && !o.hasPriorRto) return false;
    if (filters.priorRtoOnly === 'CLEAN' && o.hasPriorRto) return false;
    return true;
  });
}

export interface KpiSummary {
  totalOrders: number;
  delivered: number;
  rto: number;
  inFlight: number;
  cancelled: number;
  lostDamaged: number;
  closedOrders: number;
  rtoPctAll: number;
  rtoPctClosed: number;
  deliveryPctAll: number;
  deliveryPctClosed: number;
  totalPayableGmv: number;
  rtoPayableGmv: number;
  rtoListVal: number;
  rtoCodCount: number;
  rtoPrepaidPaidCount: number;
  rtoZeroValCount: number;
  customerRtoCount: number;
  opsRtoCount: number;
  inFlightFlagged: number;
  inFlightEddBreached: number;
  inFlightPayableGmv: number;
}

export function computeKpis(orders: OrderRecord[]): KpiSummary {
  let delivered = 0;
  let rto = 0;
  let inFlight = 0;
  let cancelled = 0;
  let lostDamaged = 0;
  let totalPayableGmv = 0;
  let rtoPayableGmv = 0;
  let rtoListVal = 0;
  let rtoCodCount = 0;
  let rtoPrepaidPaidCount = 0;
  let rtoZeroValCount = 0;
  let customerRtoCount = 0;
  let opsRtoCount = 0;
  let inFlightFlagged = 0;
  let inFlightEddBreached = 0;
  let inFlightPayableGmv = 0;

  for (const o of orders) {
    totalPayableGmv += o.payableVal;
    if (o.outcome === 'Delivered') delivered++;
    else if (o.outcome === 'RTO') {
      rto++;
      rtoPayableGmv += o.payableVal;
      rtoListVal += o.listVal;
      if (o.paySeg === 'COD') rtoCodCount++;
      else if (o.paySeg === 'PrePaid_Paid') rtoPrepaidPaidCount++;
      else rtoZeroValCount++;
      if (o.ndrOwner === 'Customer') customerRtoCount++;
      else opsRtoCount++;
    } else if (o.outcome === 'In-Flight') {
      inFlight++;
      inFlightPayableGmv += o.payableVal;
      if (o.riskMask > 0) inFlightFlagged++;
      if (o.eddBreached) inFlightEddBreached++;
    } else if (o.outcome === 'Cancelled') cancelled++;
    else lostDamaged++;
  }

  const totalOrders = orders.length;
  const closedOrders = delivered + rto;
  return {
    totalOrders,
    delivered,
    rto,
    inFlight,
    cancelled,
    lostDamaged,
    closedOrders,
    rtoPctAll: totalOrders ? (rto / totalOrders) * 100 : 0,
    rtoPctClosed: closedOrders ? (rto / closedOrders) * 100 : 0,
    deliveryPctAll: totalOrders ? (delivered / totalOrders) * 100 : 0,
    deliveryPctClosed: closedOrders ? (delivered / closedOrders) * 100 : 0,
    totalPayableGmv,
    rtoPayableGmv,
    rtoListVal,
    rtoCodCount,
    rtoPrepaidPaidCount,
    rtoZeroValCount,
    customerRtoCount,
    opsRtoCount,
    inFlightFlagged,
    inFlightEddBreached,
    inFlightPayableGmv,
  };
}

export interface GroupMetric {
  key: string;
  orders: number;
  delivered: number;
  rto: number;
  inFlight: number;
  cancelled: number;
  cod: number;
  zeroVal: number;
  rtoPct: number;
  closedRtoPct: number;
  rtoGmv: number;
}

export function groupByField(
  orders: OrderRecord[],
  keyFn: (o: OrderRecord) => string
): GroupMetric[] {
  const map = new Map<string, GroupMetric>();
  for (const o of orders) {
    const k = keyFn(o) || 'Unknown';
    let cur = map.get(k);
    if (!cur) {
      cur = {
        key: k,
        orders: 0,
        delivered: 0,
        rto: 0,
        inFlight: 0,
        cancelled: 0,
        cod: 0,
        zeroVal: 0,
        rtoPct: 0,
        closedRtoPct: 0,
        rtoGmv: 0,
      };
      map.set(k, cur);
    }
    cur.orders++;
    if (o.paySeg === 'COD') cur.cod++;
    if (o.paySeg === 'PrePaid_ZeroVal') cur.zeroVal++;
    if (o.outcome === 'Delivered') cur.delivered++;
    else if (o.outcome === 'RTO') {
      cur.rto++;
      cur.rtoGmv += o.payableVal;
    } else if (o.outcome === 'In-Flight') cur.inFlight++;
    else if (o.outcome === 'Cancelled') cur.cancelled++;
  }
  const out = Array.from(map.values());
  for (const g of out) {
    const closed = g.delivered + g.rto;
    g.rtoPct = g.orders ? (g.rto / g.orders) * 100 : 0;
    g.closedRtoPct = closed ? (g.rto / closed) * 100 : 0;
  }
  return out;
}

export interface WaterfallSimulationResult {
  baselineRtos: number;
  baselineTotalOrders: number;
  baselineRtoRate: number;
  projectedRtos: number;
  projectedRtoRate: number;
  totalSavedRtos: number;
  totalSavedGmv: number;
  totalSavedFreight: number;
  totalEconomicBenefit: number;
  steps: Array<{
    lever: LeverConfig;
    bucketRtos: number;
    bucketGmv: number;
    savedRtos: number;
    savedGmv: number;
    savedFreight: number;
    remainingAfter: number;
  }>;
}

export function simulateWaterfall(
  orders: OrderRecord[],
  levers: LeverConfig[],
  freightCostPerRto: number
): WaterfallSimulationResult {
  const rtoOrders = orders.filter((o) => o.outcome === 'RTO');
  const bucketCounts = new Map<string, { count: number; gmv: number }>();
  for (const o of rtoOrders) {
    const cur = bucketCounts.get(o.wfLever) ?? { count: 0, gmv: 0 };
    cur.count++;
    cur.gmv += o.payableVal;
    bucketCounts.set(o.wfLever, cur);
  }

  let runningRemaining = rtoOrders.length;
  let totalSavedRtos = 0;
  let totalSavedGmv = 0;

  const steps = levers.map((lever) => {
    const b = bucketCounts.get(lever.code) ?? { count: 0, gmv: 0 };
    const ratio = Math.max(0, Math.min(1, lever.capturePct / 100));
    const savedRtos = Math.round(b.count * ratio);
    const savedGmv = Math.round(b.gmv * ratio);
    const savedFreight = savedRtos * freightCostPerRto;
    runningRemaining = Math.max(0, runningRemaining - savedRtos);
    totalSavedRtos += savedRtos;
    totalSavedGmv += savedGmv;
    return {
      lever,
      bucketRtos: b.count,
      bucketGmv: b.gmv,
      savedRtos,
      savedGmv,
      savedFreight,
      remainingAfter: runningRemaining,
    };
  });

  const baselineRtos = rtoOrders.length;
  const baselineTotalOrders = orders.length;
  const projectedRtos = Math.max(0, baselineRtos - totalSavedRtos);
  const totalSavedFreight = totalSavedRtos * freightCostPerRto;

  return {
    baselineRtos,
    baselineTotalOrders,
    baselineRtoRate: baselineTotalOrders ? (baselineRtos / baselineTotalOrders) * 100 : 0,
    projectedRtos,
    projectedRtoRate: baselineTotalOrders ? (projectedRtos / baselineTotalOrders) * 100 : 0,
    totalSavedRtos,
    totalSavedGmv,
    totalSavedFreight,
    totalEconomicBenefit: totalSavedGmv + totalSavedFreight,
    steps,
  };
}

export function formatINR(val: number): string {
  const abs = Math.abs(val);
  const sign = val < 0 ? '-' : '';
  if (abs >= 10000000) return `${sign}₹${(abs / 10000000).toFixed(2)} Cr`;
  if (abs >= 100000) return `${sign}₹${(abs / 100000).toFixed(2)} L`;
  return `${sign}₹${Math.round(abs).toLocaleString('en-IN')}`;
}

export function formatINRFull(val: number): string {
  return `₹${Math.round(val).toLocaleString('en-IN')}`;
}

export function decodeRiskFlags(o: OrderRecord): string[] {
  const flags: string[] = [];
  if ((o.riskMask & 1) !== 0) flags.push('Hoskote+DTDC_Surface');
  if ((o.riskMask & 2) !== 0) flags.push('Prior-RTO Customer');
  if ((o.riskMask & 4) !== 0) flags.push(`Active NDR (${o.ndr1 || 'NDR'})`);
  if ((o.riskMask & 8) !== 0) flags.push('COD');
  if ((o.riskMask & 16) !== 0) flags.push('EDD Breached');
  if ((o.riskMask & 32) !== 0) flags.push('Ekartsurface');
  return flags;
}

export function recommendRescueAction(o: OrderRecord): string {
  if ((o.riskMask & 1) !== 0) return 'Escalate DTDC_Surface Hoskote hub / re-verify delivery scan';
  if ((o.riskMask & 4) !== 0) {
    if (o.ndrSub === 'Customer Refusal / Verified Cancel') return 'Urgent CX retention call + prepay/reship save check';
    return 'Trigger WhatsApp slot reschedule + address pin verify before NDR 3';
  }
  if ((o.riskMask & 2) !== 0) return 'Proactive WhatsApp confirmation (repeat-RTO user)';
  if ((o.riskMask & 8) !== 0 && (o.riskMask & 16) !== 0) return 'Send delay reassurance + UPI prepay nudge (late COD)';
  if ((o.riskMask & 16) !== 0) return 'Send proactive EDD update to prevent lost-intent refusal';
  if ((o.riskMask & 8) !== 0) return 'Pre-OFD COD availability confirmation';
  return 'Standard courier tracking';
}
