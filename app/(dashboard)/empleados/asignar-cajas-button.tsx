'use client';

import { useEffect, useState } from 'react';
import { Store, X } from 'lucide-react';
import { toast } from 'sonner';

import { getCashRegisters } from '@/app/services/cash-management';
import { getEmployeeCashRegisters, updateEmployeeCashRegisters } from '@/app/services/employee';
import type { CashRegisterRecord } from '@/app/type/cash-management';
import { useUserStore } from '@/app/store/useUserStore';
import { PERMISSIONS } from '@/app/domain/auth/permissions';

type Props = {
  employeeId: number;
  employeeName: string;
  branchId: number | null;
  branchName: string;
};

// Asigna las cajas que el empleado puede operar. Un usuario que no es Admin solo puede abrir y
// operar una caja si está vinculado a un empleado que la tenga asignada; las cajas deben ser de
// la sucursal del empleado (lo valida el backend).
export default function AsignarCajasButton({ employeeId, employeeName, branchId, branchName }: Props) {
  const { can } = useUserStore();
  const [open, setOpen] = useState(false);
  const [registers, setRegisters] = useState<CashRegisterRecord[]>([]);
  const [selected, setSelected] = useState<Set<number>>(new Set());
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const canView = can(PERMISSIONS.EMPLOYEE_VIEW);
  const canEdit = can(PERMISSIONS.EMPLOYEE_EDIT);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    setLoading(true);
    setError(null);
    Promise.all([getCashRegisters({ page: 1, perPage: 200 }), getEmployeeCashRegisters(employeeId)])
      .then(([all, assigned]) => {
        if (cancelled) return;
        setRegisters((all.records ?? []).filter((register) => branchId === null || register.branchId === branchId));
        setSelected(new Set(assigned.map((register) => register.id)));
      })
      .catch((err) => {
        if (!cancelled) setError(err instanceof Error ? err.message : 'No se pudieron cargar las cajas');
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });
    return () => {
      cancelled = true;
    };
  }, [open, employeeId, branchId]);

  if (!canView) return null;

  const toggle = (id: number) =>
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });

  const save = async () => {
    try {
      setSaving(true);
      setError(null);
      const updated = await updateEmployeeCashRegisters(employeeId, Array.from(selected));
      toast.success(`Cajas de ${employeeName} actualizadas (${updated.length})`);
      setOpen(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron asignar las cajas');
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        className="inline-flex items-center gap-1 rounded-lg border border-border px-2 py-1 text-xs text-foreground transition-colors hover:bg-accent"
        title="Cajas que puede operar"
      >
        <Store className="size-3.5" />
        Cajas
      </button>

      {open ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
          <div className="w-full max-w-lg overflow-hidden rounded-3xl border border-border/60 bg-surface shadow-2xl">
            <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
              <div>
                <h3 className="text-foreground">Cajas de {employeeName}</h3>
                <p className="text-sm text-muted-foreground">Sucursal {branchName || 'sin sucursal'}</p>
              </div>
              <button
                type="button"
                onClick={() => setOpen(false)}
                className="rounded-xl border border-border p-2 text-muted-foreground hover:bg-accent"
                aria-label="Cerrar"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <p className="text-xs text-muted-foreground">
                El empleado podrá abrir, operar y cerrar las cajas marcadas. Para usarlas, su usuario debe estar
                vinculado a este empleado (Configuraciones → Usuarios). Los administradores operan cualquier caja.
              </p>

              {loading ? (
                <p className="text-sm text-muted-foreground">Cargando cajas...</p>
              ) : registers.length === 0 ? (
                <p className="text-sm text-muted-foreground">No hay cajas registradoras en la sucursal del empleado.</p>
              ) : (
                <ul className="divide-y divide-border/60 rounded-2xl border border-border/60">
                  {registers.map((register) => (
                    <li key={register.id}>
                      <label className="flex cursor-pointer items-center gap-3 px-4 py-3 text-sm hover:bg-muted/30">
                        <input
                          type="checkbox"
                          checked={selected.has(register.id)}
                          disabled={!canEdit || saving}
                          onChange={() => toggle(register.id)}
                        />
                        <span className="font-medium text-foreground">{register.code}</span>
                        <span className="text-muted-foreground">{register.name}</span>
                      </label>
                    </li>
                  ))}
                </ul>
              )}

              {error ? (
                <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{error}</div>
              ) : null}

              <div className="flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  className="rounded-2xl border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
                >
                  {canEdit ? 'Cancelar' : 'Cerrar'}
                </button>
                {canEdit ? (
                  <button
                    type="button"
                    onClick={() => void save()}
                    disabled={saving || loading}
                    className="rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-60"
                  >
                    {saving ? 'Guardando...' : 'Guardar'}
                  </button>
                ) : null}
              </div>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
