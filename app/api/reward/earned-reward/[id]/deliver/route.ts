import { proxyToBackend } from '@/app/lib/backend-proxy';

// POST /v1/reward/earned-reward/{id}/deliver: registra la entrega física del premio.
// Body: { deliveredAt?, note? }. No exige cerrar el libro; el premio entregado se conserva en
// los recálculos.
export async function POST(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return proxyToBackend({
    method: 'POST',
    path: `/v1/reward/earned-reward/${encodeURIComponent(id)}/deliver`,
    body,
    errorMessage: 'Error al registrar la entrega del premio',
  });
}
