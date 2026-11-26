import { proxyToBackend } from '@/app/lib/backend-proxy';

// GET /v1/reward/client/{clientCode}/reward-ledger/closed-periods: meses cerrados del cliente
// (fechas al primer día del mes).
export async function GET(_req: Request, { params }: { params: Promise<{ clientCode: string }> }) {
  const { clientCode } = await params;
  return proxyToBackend({
    method: 'GET',
    path: `/v1/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/closed-periods`,
    errorMessage: 'Error al consultar los meses cerrados del cliente',
  });
}
