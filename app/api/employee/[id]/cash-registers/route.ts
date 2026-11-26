import { proxyToBackend } from '@/app/lib/backend-proxy';

// GET /v1/employee/{id}/cash-registers: cajas que el empleado puede operar.
export async function GET(_req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return proxyToBackend({
    method: 'GET',
    path: `/v1/employee/${encodeURIComponent(id)}/cash-registers`,
    errorMessage: 'Error al consultar las cajas del empleado',
  });
}

// PUT /v1/employee/{id}/cash-registers: reemplaza las cajas asignadas. Body: { cashRegisterIds }.
// Todas deben ser de la sucursal del empleado. Sin asignación, un usuario que no es Admin no
// puede abrir ni operar esa caja.
export async function PUT(req: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json().catch(() => ({}));
  return proxyToBackend({
    method: 'PUT',
    path: `/v1/employee/${encodeURIComponent(id)}/cash-registers`,
    body,
    errorMessage: 'Error al asignar las cajas al empleado',
  });
}
