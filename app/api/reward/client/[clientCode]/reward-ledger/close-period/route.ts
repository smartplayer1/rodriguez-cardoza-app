import { proxyToBackend } from '@/app/lib/backend-proxy';

// POST /v1/reward/client/{clientCode}/reward-ledger/close-period: cierra un mes. Body: { period }.
// Recalcula ese mes con las reglas actuales y lo congela: un recálculo futuro no lo vuelve a tocar.
export async function POST(req: Request, { params }: { params: Promise<{ clientCode: string }> }) {
  const { clientCode } = await params;
  const body = await req.json().catch(() => ({}));
  return proxyToBackend({
    method: 'POST',
    path: `/v1/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/close-period`,
    body,
    errorMessage: 'Error al cerrar el mes del libro de premios',
  });
}
