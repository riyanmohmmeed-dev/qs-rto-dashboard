export interface RawPayload {
  meta: {
    generated_at: string;
    date_min: string;
    date_max: string;
    totals: {
      qs_raw_valid_rows: number;
      qs_unique_orders: number;
      delivered: number;
      rto: number;
      in_flight: number;
      cancelled: number;
      lost_damaged: number;
      total_payable_gmv: number;
      rto_payable_gmv: number;
      rto_list_val: number;
      rto_zero_val_count: number;
      rto_zero_val_list_val: number;
      xray_total_rows: number;
      xray_matched_qs: number;
      xray_unmatched_qs_id: number;
      lr_auc: number;
    };
    xray_funnel: Array<{
      'Fulfilment type': string;
      'Fulfillment dashboard status': string;
      Status: string;
      rows: number;
    }>;
    repeat_summary: {
      unique_users: number;
      users_with_rto: number;
      multi_order_users: number;
      multi_order_total_orders: number;
      multi_order_total_rtos: number;
      repeat_rto_users_ge2: number;
      repeat_rto_orders_ge2: number;
      repeat_rto_rtos_ge2: number;
      top_repeat_users: Array<{
        user_masked: string;
        orders: number;
        rto: number;
        delivered: number;
        cod: number;
        zero_val: number;
        payable_rto: number;
        top_source: string;
        top_state: string;
      }>;
    };
    sku_table: Array<{
      SKU: string;
      lines: number;
      units: number;
      delivered: number;
      rto: number;
      cod: number;
      zero_val: number;
      cmt: number;
      hoskote_dtdc: number;
      rto_pct: number;
    }>;
    logistic_model: {
      auc: number;
      n_closed: number;
      baselines: Record<string, string>;
      factors: Array<{
        feature: string;
        odds_ratio: number;
        ci_low: number;
        ci_high: number;
        z_stat: number;
        support_n: number;
      }>;
    };
  };
  dicts: {
    outcomes: string[];
    statuses: string[];
    sources: string[];
    paySegs: string[];
    couriers: string[];
    pickupCities: string[];
    zones: string[];
    states: string[];
    skuGroups: string[];
    primarySkus: string[];
    ndrSubs: string[];
    ndrOwners: string[];
    ndr1Remarks: string[];
    wfLevers: string[];
  };
  // Compact tuple array matching export_dashboard_data.py
  rows: Array<
    [
      string, // 0: orderId
      string, // 1: day
      number, // 2: outcomeI
      number, // 3: statusI
      number, // 4: sourceI
      number, // 5: paySegI
      number, // 6: courierI
      number, // 7: pickupCityI
      number, // 8: zoneI
      number, // 9: stateI
      string, // 10: pin
      string, // 11: city
      number, // 12: payableVal
      number, // 13: listVal
      number, // 14: attempts
      number, // 15: ndrSubI
      number, // 16: ndrOwnerI
      number, // 17: ndr1I
      number, // 18: hasNdr1
      number, // 19: ndrDepth
      number, // 20: hasPriorRto
      number, // 21: userOrderSeq
      number, // 22: eddBreached
      number | null, // 23: pickupHrs
      number | null, // 24: transitHrs
      number, // 25: skuGrpI
      number, // 26: primarySkuI
      string, // 27: userMasked
      number, // 28: splitFlag
      number, // 29: riskMask
      string, // 30: eddDay
      number, // 31: wfLeverI
      number, // 32: skuCount
      number, // 33: totalUnits
      number, // 34: hasOfdEdd
      number  // 35: eddBreachedOfd
    ]
  >;
}

export interface OrderRecord {
  orderId: string;
  day: string;
  outcome: 'Delivered' | 'RTO' | 'In-Flight' | 'Cancelled' | 'Lost/Damaged';
  status: string;
  source: string;
  paySeg: 'COD' | 'PrePaid_Paid' | 'PrePaid_ZeroVal';
  courier: string;
  pickupCity: string;
  zone: string;
  state: string;
  pin: string;
  city: string;
  payableVal: number;
  listVal: number;
  attempts: number;
  ndrSub: string;
  ndrOwner: string;
  ndr1: string;
  hasNdr1: boolean;
  ndrDepth: number;
  hasPriorRto: boolean;
  userOrderSeq: number;
  eddBreached: boolean;
  hasOfdEdd: boolean;
  eddBreachedOfd: boolean;
  pickupHrs: number | null;
  transitHrs: number | null;
  skuGroup: string;
  primarySku: string;
  userMasked: string;
  splitFlag: boolean;
  riskMask: number;
  eddDay: string;
  wfLever: string;
  skuCount: number;
  totalUnits: number;
}

export interface FilterState {
  dateFrom: string;
  dateTo: string;
  paySeg: string;
  source: string;
  pickupCity: string;
  courier: string;
  zone: string;
  state: string;
  priorRtoOnly: 'ALL' | 'PRIOR_RTO' | 'CLEAN';
  outcome: string;
}

export interface LeverConfig {
  id: string;
  code: string;
  title: string;
  owner: string;
  priority: 'P0' | 'P1';
  timeframe: string;
  capturePct: number;
  conservativePct: number;
  stretchPct: number;
  description: string;
  executionSteps: string[];
}
