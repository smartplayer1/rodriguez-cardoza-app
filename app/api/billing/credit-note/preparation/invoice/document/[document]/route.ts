import { proxyToBackend } from '@/app/lib/backend-proxy';

// GET /v1/billing/credit-note/preparation/invoice/document/{document}: líneas de la factura con
// la cantidad que todavía se puede acreditar. 404 si la factura no existe.
export async function GET(_req: Request, { params }: { params: Promise<{ document: string }> }) {
  const { document } = await params;
  return proxyToBackend({
    method: 'GET',
    path: `/v1/billing/credit-note/preparation/invoice/document/${encodeURIComponent(document)}`,
    errorMessage: 'Error al consultar la factura para la nota de crédito',
  });
}
