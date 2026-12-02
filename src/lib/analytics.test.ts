import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { describe, expect, it } from 'vitest';
import type { RawPayload } from '../types';
import {
  computeKpis,
  decodeOrders,
  decodeRiskFlags,
  DEFAULT_FILTERS,
  DEFAULT_LEVERS,
  filterOrders,
  groupByField,
  simulateWaterfall,
} from './analytics';

const payloadPath = resolve(__dirname, '../../public/data/qs_rto_data.json');
const payload = JSON.parse(readFileSync(payloadPath, 'utf-8')) as RawPayload;
const orders = decodeOrders(payload);

describe('QS RTO Dashboard Deep Data Integrity Suite', () => {
  it('1. Reconciles all 17,077 QS orders, outcomes, and split-adjusted GMV', () => {
    expect(orders.length).toBe(17077);
    const kpis = computeKpis(orders);
    expect(kpis.delivered).toBe(14902);
    expect(kpis.rto).toBe(1308);
    expect(kpis.inFlight).toBe(683);
    expect(kpis.cancelled).toBe(162);
    expect(kpis.lostDamaged).toBe(22);
    expect(kpis.delivered + kpis.rto + kpis.inFlight + kpis.cancelled + kpis.lostDamaged).toBe(17077);
    expect(kpis.rtoPctAll).toBeCloseTo((1308 / 17077) * 100, 4);
    expect(kpis.rtoPctClosed).toBeCloseTo((1308 / (14902 + 1308)) * 100, 4);

    expect(Math.round(kpis.totalPayableGmv)).toBe(25726334);
    expect(Math.round(kpis.rtoPayableGmv)).toBe(1816366);
    expect(Math.round(kpis.rtoListVal)).toBe(1822991);
    expect(kpis.rtoCodCount).toBe(383);
    expect(kpis.rtoPrepaidPaidCount).toBe(630);
    expect(kpis.rtoZeroValCount).toBe(295);
    expect(kpis.rtoCodCount + kpis.rtoPrepaidPaidCount + kpis.rtoZeroValCount).toBe(1308);
  });

  it('2. Reconciles Xray 28,183 funnel and 42-SKU 20,736 line-item table', () => {
    const xrayRowsSum = payload.meta.xray_funnel.reduce((acc, r) => acc + r.rows, 0);
    expect(xrayRowsSum).toBe(28183);

    expect(payload.meta.sku_table.length).toBe(42);
    const lineSum = payload.meta.sku_table.reduce((acc, s) => acc + s.lines, 0);
    expect(lineSum).toBe(20736);
  });

  it('3. Reconciles MECE Customer vs Ops/Courier RTO attribution', () => {
    const rtos = orders.filter((o) => o.outcome === 'RTO');
    const byOwner = groupByField(rtos, (o) => o.ndrOwner);
    const cust = byOwner.find((g) => g.key === 'Customer')?.orders ?? 0;
    const ops = byOwner.find((g) => g.key === 'Ops/Courier')?.orders ?? 0;
    expect(cust).toBe(723);
    expect(ops).toBe(585);
    expect(cust + ops).toBe(1308);

    const bySub = groupByField(rtos, (o) => o.ndrSub);
    const countSub = (name: string) => bySub.find((g) => g.key === name)?.orders ?? 0;
    expect(countSub('0-Attempt / Silent Courier RTO')).toBe(393);
    expect(countSub('Customer Unreachable / Reschedule')).toBe(343);
    expect(countSub('Customer Refusal / Verified Cancel')).toBe(332);
    expect(countSub('Courier Attempt / Ops Ambiguous')).toBe(166);
    expect(countSub('Pre-Delivery Cancelled in OMS')).toBe(27);
    expect(countSub('Bad / Incomplete Address')).toBe(19);
    expect(countSub('OTP / Verification Friction')).toBe(11);
    expect(countSub('Ops / Seller Cancelled')).toBe(11);
  });

  it('4. Reconciles Source x Pay Segment risk matrix cells', () => {
    const checkCell = (source: string, paySeg: string, expTotal: number, expRto: number) => {
      const sub = filterOrders(orders, { ...DEFAULT_FILTERS, source, paySeg });
      const rto = sub.filter((o) => o.outcome === 'RTO').length;
      expect(sub.length).toBe(expTotal);
      expect(rto).toBe(expRto);
    };
    checkCell('SUGARFIT_LMS_SHOPIFY_AF', 'COD', 1135, 306);
    checkCell('SUGARFIT_LMS_SHOPIFY_AF', 'PrePaid_Paid', 5409, 207);
    checkCell('SUGARFIT_APP', 'PrePaid_Paid', 5551, 275);
    checkCell('SUGARFIT_CMT', 'PrePaid_ZeroVal', 1492, 244);
    checkCell('SUGARFIT_CMT', 'PrePaid_Paid', 231, 18);
    checkCell('SUGARFIT_BACKEND', 'COD', 348, 77);
    checkCell('SUGARFIT_BACKEND', 'PrePaid_Paid', 1903, 118);
    checkCell('SUGARFIT_ALBUS_CONSUMABLE', 'PrePaid_ZeroVal', 735, 49);
  });

  it('5. Reconciles NDR Recovery Funnel and NDR 3 save-rate cliff', () => {
    const ndr = orders.filter((o) => o.hasNdr1);
    expect(ndr.length).toBe(2495);
    expect(ndr.filter((o) => o.outcome === 'Delivered').length).toBe(1533);
    expect(ndr.filter((o) => o.outcome === 'RTO').length).toBe(877);

    const depthSave = (d: number) => {
      const sub = ndr.filter((o) => o.ndrDepth === d);
      const del = sub.filter((o) => o.outcome === 'Delivered').length;
      const rto = sub.filter((o) => o.outcome === 'RTO').length;
      return { total: sub.length, del, rto, pct: (del / (del + rto)) * 100 };
    };
    expect(depthSave(1).pct).toBeCloseTo(76.28, 1);
    expect(depthSave(2).pct).toBeCloseTo(66.29, 1);
    expect(depthSave(3).pct).toBeCloseTo(15.51, 1);
  });

  it('6. Reconciles EDD Breach at First OFD (5.52% vs 10.65%) and Oct 9 Spike', () => {
    const onTime = orders.filter((o) => o.hasOfdEdd && !o.eddBreachedOfd);
    const breached = orders.filter((o) => o.hasOfdEdd && o.eddBreachedOfd);
    expect(onTime.length).toBe(15177);
    expect(onTime.filter((o) => o.outcome === 'RTO').length).toBe(838);
    expect(breached.length).toBe(779);
    expect(breached.filter((o) => o.outcome === 'RTO').length).toBe(83);

    const oct9 = filterOrders(orders, { ...DEFAULT_FILTERS, dateFrom: '2026-10-09', dateTo: '2026-10-09' });
    expect(oct9.length).toBe(1041);
    expect(computeKpis(oct9).rto).toBe(131);
  });

  it('7. Reconciles Repeat-RTO user cohorts and Hoskote+DTDC_Surface anomaly', () => {
    const priorRtoOrders = orders.filter((o) => o.userOrderSeq >= 2 && o.hasPriorRto);
    expect(priorRtoOrders.length).toBe(1110);
    expect(priorRtoOrders.filter((o) => o.outcome === 'RTO').length).toBe(310);

    const cleanRepeat = orders.filter((o) => o.userOrderSeq >= 2 && !o.hasPriorRto);
    expect(cleanRepeat.length).toBe(3002);
    expect(cleanRepeat.filter((o) => o.outcome === 'RTO').length).toBe(154);

    const hoskoteDtdc = filterOrders(orders, {
      ...DEFAULT_FILTERS,
      pickupCity: 'Hoskote',
      courier: 'DTDC_Surface',
    });
    expect(hoskoteDtdc.length).toBe(310);
    const hk = computeKpis(hoskoteDtdc);
    expect(hk.rto).toBe(129);
    expect(hk.delivered).toBe(84);
    expect(hk.inFlight).toBe(96);
    expect(hk.rtoPctClosed).toBeCloseTo(60.56, 1);
  });

  it('8. Reconciles Live In-Flight Rescue Queue & Non-Overlapping Waterfall Simulator', () => {
    const inf = orders.filter((o) => o.outcome === 'In-Flight');
    expect(inf.length).toBe(683);
    expect(inf.filter((o) => o.riskMask > 0).length).toBe(293);
    expect(inf.filter((o) => decodeRiskFlags(o).length >= 2).length).toBe(88);
    expect(inf.filter((o) => (o.riskMask & 1) !== 0).length).toBe(96);
    expect(inf.filter((o) => (o.riskMask & 2) !== 0).length).toBe(45);
    expect(inf.filter((o) => (o.riskMask & 4) !== 0).length).toBe(69);
    expect(inf.filter((o) => (o.riskMask & 8) !== 0).length).toBe(80);
    expect(inf.filter((o) => (o.riskMask & 16) !== 0).length).toBe(108);

    const cons = simulateWaterfall(
      orders,
      DEFAULT_LEVERS.map((l) => ({ ...l, capturePct: l.conservativePct })),
      120
    );
    expect(cons.steps.reduce((a, s) => a + s.bucketRtos, 0)).toBe(1308);
    expect(cons.totalSavedRtos).toBe(483);
    expect(cons.projectedRtoRate).toBeCloseTo(4.83, 2);
    expect(cons.totalSavedGmv).toBe(555088);

    const stretch = simulateWaterfall(
      orders,
      DEFAULT_LEVERS.map((l) => ({ ...l, capturePct: l.stretchPct })),
      120
    );
    expect(stretch.totalSavedRtos).toBe(674);
    expect(stretch.projectedRtoRate).toBeCloseTo(3.71, 2);
    expect(stretch.totalSavedGmv).toBe(817767);
  });
});
