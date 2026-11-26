import { proxyToBackend } from '@/app/lib/backend-proxy';

// POST /v1/reward/client/{clientCode}/reward-ledger/reopen-period: reabre un mes cerrado.
// Body: { period }. Un recálculo futuro vuelve a tocarlo (se pierden correcciones manuales).
export async function POST(req: Request, { params }: { params: Promise<{ clientCode: string }> }) {
  const { clientCode } = await params;
  const body = await req.json().catch(() => ({}));
  return proxyToBackend({
    method: 'POST',
    path: `/v1/reward/client/${encodeURIComponent(clientCode)}/reward-ledger/reopen-period`,
    body,
    errorMessage: 'Error al reabrir el mes del libro de premios',
  });
}
