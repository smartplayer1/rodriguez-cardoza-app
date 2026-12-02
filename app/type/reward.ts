import type { ClientEarnedReward, EarnedRewardStatus } from '@/app/type/client';
import type { Paging } from '@/app/type/incentive';

export interface MonthlyAccrualSetting {
  id: number;
  purchaseAmountThreshold: number;
  couponBonusAmount: number;
  expirationDays: number;
  isActive: boolean;
}

export interface UpdateMonthlyAccrualSettingPayload {
  purchaseAmountThreshold?: number;
  couponBonusAmount?: number;
  expirationDays?: number;
  isActive?: boolean;
}

export interface RunMonthlyAccrualPayload {
  period?: string;
}

export interface RunMonthlyAccrualResult {
  periodStart: string;
  clientsCredited: number;
  totalAmountCredited: number;
}

export interface RecalculateRewardsPayload {
  month: string;
}

export interface RecalculateRewardsResult {
  // Inicio del mes recalculado (el backend lo envía como periodStart).
  periodStart: string;
  clientsProcessed: number;
  clientsFailed: number;
  failedClientCodes: string[];
}

export interface CouponConsistencyFlag {
  id: number;
  invoiceId: number;
  invoiceDocument: string;
  clientCode: string;
  period: string;
  indicatedCouponAmount: number;
  monthCumulativeCouponAmount: number;
  monthCumulativeNetTotal: number;
  expectedMonthlyBonusAmount: number;
  detectedAt: string;
}

export type CouponConsistencyFlagFilters = {
  clientCode?: string;
  period?: string;
};

// Listado administrativo (global, no por cliente) de premios ganados por
// incentivos, con filtros y paginación.
export interface EarnedRewardRecord extends ClientEarnedReward {
  clientCode: string;
  clientName: string;
  sourceInvoiceIssuedAt: string;
}

export type EarnedRewardListFilters = {
  clientCode?: string;
  incentiveRuleId?: number;
  status?: EarnedRewardStatus;
  rewardType?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: number;
  perPage?: number;
  deliveryState?: EarnedRewardDeliveryState;
};

// pending: sin entregar; delivered: entregado; expired: sin entregar y con la ventana de retiro
// vencida; available: sin entregar y dentro de la ventana de retiro.
export type EarnedRewardDeliveryState = 'pending' | 'delivered' | 'expired' | 'available';

export interface DeliverEarnedRewardPayload {
  deliveredAt?: string;
  note?: string;
}

export interface EarnedRewardDeliveryResult {
  id: number;
  clientCode: string;
  status: string;
  deliveredAt: string | null;
  deliveredBy: string | null;
  deliveryNote: string | null;
  withdrawalStartDate: string;
  withdrawalDeadline: string;
}

export interface EarnedRewardListResponse {
  records: EarnedRewardRecord[];
  paging: Paging;
}
