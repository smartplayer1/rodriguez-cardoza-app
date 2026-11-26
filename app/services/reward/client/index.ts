import {
  ClientCouponBalance,
  ClientCouponMovement,
  ClientEarnedReward,
  ClientRewardProgress,
  RewardLedgerStatus,
} from '@/app/type/client';
import { createJsonHeaders, resolveServiceUrl, ServiceRequestContext } from '@/app/services/http';

const extractErrorMessage = async (response: Response, fallback: string) => {
  const errorBody = await response.json().catch(() => null);
  return (
    (errorBody as { message?: string; detail?: string } | null)?.message ||
    (errorBody as { message?: string; detail?: string } | null)?.detail ||
    fallback
  );
};

export const getClientRewardProgress = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<ClientRewardProgress[]> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/progress`, context), {
    method: 'GET',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch client reward progress');
  }

  return response.json();
};

export const getClientEarnedRewards = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<ClientEarnedReward[]> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/earned-rewards`, context), {
    method: 'GET',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch client earned rewards');
  }

  return response.json();
};

export const getClientCouponBalance = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<ClientCouponBalance> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/coupon-balance`, context), {
    method: 'GET',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch client coupon balance');
  }

  return response.json();
};

export const getClientCouponMovements = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<ClientCouponMovement[]> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/coupon-movements`, context), {
    method: 'GET',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error('Failed to fetch client coupon movements');
  }

  return response.json();
};

export const closeClientRewardLedger = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<RewardLedgerStatus> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/reward-ledger/close`, context), {
    method: 'POST',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'No se pudo cerrar el ledger de recompensas'));
  }

  return response.json();
};

export const reopenClientRewardLedger = async (
  clientCode: string,
  context?: ServiceRequestContext,
): Promise<RewardLedgerStatus> => {
  const response = await fetch(resolveServiceUrl(`/api/reward/client/${clientCode}/reward-ledger/reopen`, context), {
    method: 'POST',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'No se pudo reabrir el ledger de recompensas'));
  }

  return response.json();
};

// Meses cerrados del libro de premios del cliente (YYYY-MM).
export const getClientClosedRewardPeriods = async (clientCode: string): Promise<string[]> => {
  const response = await fetch(
    resolveServiceUrl(`/api/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/closed-periods`),
    { method: 'GET', headers: createJsonHeaders(), cache: 'no-store' },
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'No se pudieron cargar los meses cerrados'));
  }
  const periods = (await response.json()) as string[];
  // El backend guarda el primer día del mes en UTC: se toma "YYYY-MM" sin convertir zona horaria.
  return periods.map((period) => period.slice(0, 7)).sort().reverse();
};

// month = "YYYY-MM". Se envía a mitad de mes para que ninguna zona horaria lo corra de mes.
const periodBody = (month: string) => JSON.stringify({ period: `${month}-15T12:00:00Z` });

// Cierra un mes: lo recalcula con las reglas actuales y lo congela.
export const closeClientRewardPeriod = async (clientCode: string, month: string): Promise<void> => {
  const response = await fetch(
    resolveServiceUrl(`/api/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/close-period`),
    { method: 'POST', headers: createJsonHeaders(), body: periodBody(month) },
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'No se pudo cerrar el mes'));
  }
};

// Reabre un mes: un recálculo futuro vuelve a tocarlo.
export const reopenClientRewardPeriod = async (clientCode: string, month: string): Promise<void> => {
  const response = await fetch(
    resolveServiceUrl(`/api/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/reopen-period`),
    { method: 'POST', headers: createJsonHeaders(), body: periodBody(month) },
  );
  if (!response.ok) {
    throw new Error(await extractErrorMessage(response, 'No se pudo reabrir el mes'));
  }
};
