import { proxyToBackend } from '@/app/lib/backend-proxy';

// POST /v1/billing/credit-note/{id}/link-invoice: relaciona una nota en borrador (p. ej.
// importada) con su factura de origen. Body: { invoiceId, cashManagementId? }. El backend cruza
// cada artículo de la nota con las líneas de la factura que tengan cantidad disponible y exige
// que la factura sea del mismo cliente. La gestión de caja es necesaria para emitirla después.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return proxyToBackend({
    method: 'POST',
    path: `/v1/billing/credit-note/${encodeURIComponent(id)}/link-invoice`,
    body,
    errorMessage: 'Error al relacionar la nota de crédito con la factura',
  });
}
