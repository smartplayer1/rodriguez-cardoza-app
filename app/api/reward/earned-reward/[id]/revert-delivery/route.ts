import { proxyToBackend } from '@/app/lib/backend-proxy';

// POST /v1/reward/earned-reward/{id}/revert-delivery: deshace una entrega registrada por error
// (el premio vuelve a pendiente).
export async function POST(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyToBackend({
    method: 'POST',
    path: `/v1/reward/earned-reward/${encodeURIComponent(id)}/revert-delivery`,
    body: {},
    errorMessage: 'Error al revertir la entrega del premio',
  });
}
