import {
  CreditInvoiceListResponse,
  InvoiceGetFilters,
  InvoiceListResponse,
  ServerInvoicePayload,
  ServerInvoiceUpdatePayload,
} from "@/app/type/invoice";
import { createJsonHeaders, resolveServiceUrl, ServiceRequestContext } from '@/app/services/http';
import type { CreditNoteImportPayload } from '@/app/services/billing/credit-note';

type InvoiceGetFiltersWithContext = InvoiceGetFilters & {
  baseUrl?: string;
  cookieHeader?: string;
};

const buildQueryString = (filters?: InvoiceGetFiltersWithContext) => {
  if (!filters) return "";

  const params = new URLSearchParams();

  if (filters.document?.trim()) params.set("document", filters.document.trim());
  if (filters.chargeStatus?.trim()) params.set("chargeStatus", filters.chargeStatus.trim());
  if (filters.clientCode?.trim()) params.set("clientCode", filters.clientCode.trim());
  if (filters.clientName?.trim()) params.set("clientName", filters.clientName.trim());
  if (filters.promoterCode?.trim()) params.set("promoterCode", filters.promoterCode.trim());
  if (filters.branchCode?.trim()) params.set("branchCode", filters.branchCode.trim());
  if (filters.issuedAt?.trim()) params.set("issuedAt", filters.issuedAt.trim());
  if (filters.dateFrom?.trim()) params.set("dateFrom", filters.dateFrom.trim());
  if (filters.dateTo?.trim()) params.set("dateTo", filters.dateTo.trim());
  if (typeof filters.page === 'number' && filters.page > 0) params.set('Page', String(filters.page));
  if (typeof filters.perPage === 'number' && filters.perPage > 0) params.set('PerPage', String(filters.perPage));

  const query = params.toString();
  return query ? `?${query}` : "";
};

export const getInvoices = async (filters?: InvoiceGetFiltersWithContext): Promise<InvoiceListResponse> => {
  const res = await fetch(resolveServiceUrl(`/api/invoice${buildQueryString(filters)}`, {
    baseUrl: filters?.baseUrl,
  }), {
    headers: createJsonHeaders(filters?.cookieHeader),
  });

  if (!res.ok) {
    throw new Error("Failed to fetch invoices");
  }

  return res.json();
};

export const getCreditInvoices = async (filters?: InvoiceGetFiltersWithContext): Promise<CreditInvoiceListResponse> => {
  const res = await fetch(resolveServiceUrl(`/api/invoice/credit${buildQueryString(filters)}`, {
    baseUrl: filters?.baseUrl,
  }), {
    headers: createJsonHeaders(filters?.cookieHeader),
  });

  if (!res.ok) {
    throw new Error('Failed to fetch credit invoices');
  }

  return res.json();
};

export const createInvoices = async (payload: ServerInvoicePayload[], context?: ServiceRequestContext) => {
  return await fetch(resolveServiceUrl('/api/invoice', context), {
    method: "POST",
    headers: createJsonHeaders(context?.cookieHeader),
    body: JSON.stringify(payload),
  });
};

// POST /v1/invoice/batch: pensado para cargas masivas. A diferencia de
// createInvoices (que recalcula premios/cupones por cada factura, caro en
// un loop), este endpoint omite ese cálculo y crea todo el lote en una sola
// llamada — pero es todo o nada: si una sola factura falla, no se crea
// ninguna.
export const createInvoicesBatch = async (
  invoices: ServerInvoicePayload[],
  context?: ServiceRequestContext,
) => {
  return await fetch(resolveServiceUrl('/api/invoice/batch', context), {
    method: "POST",
    headers: createJsonHeaders(context?.cookieHeader),
    body: JSON.stringify({ invoices }),
  });
};

// POST /v1/invoice/batch/with-credit-notes: facturas y notas de crédito en una
// sola transacción — si cualquiera falla no se guarda nada (400 con `detail`).
// Devuelve la Response cruda para que el llamador lea status y body.
export const createInvoicesWithCreditNotes = async (
  invoices: ServerInvoicePayload[],
  creditNotes: CreditNoteImportPayload[],
  context?: ServiceRequestContext,
) => {
  return await fetch(resolveServiceUrl('/api/invoice/batch/with-credit-notes', context), {
    method: "POST",
    headers: createJsonHeaders(context?.cookieHeader),
    body: JSON.stringify({ invoices, creditNotes }),
  });
};

export const updateInvoice =async (payload: ServerInvoiceUpdatePayload, context?: ServiceRequestContext) => {
  const response = await fetch(resolveServiceUrl('/api/invoice', context), {
    method: 'PUT',
    headers: createJsonHeaders(context?.cookieHeader),
    body: JSON.stringify(payload),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.message || errorData?.error || 'Failed to update invoice');
  }

  return response.json();
};

// Anula una factura (204). El backend rechaza si tiene cobros activos (hay que anularlos
// antes), si es histórica o si su gestión de caja está cerrada; lanza ese mensaje.
export const voidInvoice = async (invoiceId: number, context?: ServiceRequestContext): Promise<void> => {
  const response = await fetch(resolveServiceUrl(`/api/invoice/${invoiceId}/void`, context), {
    method: 'POST',
    headers: createJsonHeaders(context?.cookieHeader),
  });

  if (!response.ok) {
    const errorData = await response.json().catch(() => null);
    throw new Error(errorData?.message || errorData?.detail || 'No se pudo anular la factura');
  }
};
