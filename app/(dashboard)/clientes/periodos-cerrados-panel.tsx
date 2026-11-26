'use client';

import { useCallback, useEffect, useState } from 'react';
import { CalendarCheck, Lock, Unlock } from 'lucide-react';
import { toast } from 'sonner';

import {
  closeClientRewardPeriod,
  getClientClosedRewardPeriods,
  reopenClientRewardPeriod,
} from '@/app/services/reward/client';
import { useUserStore } from '@/app/store/useUserStore';
import { PERMISSIONS } from '@/app/domain/auth/permissions';

type Props = {
  clientCode: string;
  // Con el libro cerrado por completo no se cierran meses sueltos (el backend lo rechaza).
  ledgerClosed: boolean;
};

const MONTHS = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const formatMonth = (month: string) => {
  const [year, value] = month.split('-');
  return `${MONTHS[Number(value) - 1] ?? value} ${year}`;
};
const previousMonth = () => {
  const now = new Date();
  const date = new Date(now.getFullYear(), now.getMonth() - 1, 1);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}`;
};

// Cierre por mes del libro de premios: congela el resultado de ese mes (un recálculo futuro no
// lo vuelve a tocar) sin cerrar el libro completo. Reabrir devuelve el mes al recálculo normal.
export default function PeriodosCerradosPanel({ clientCode, ledgerClosed }: Props) {
  const { can } = useUserStore();
  const canClose = can(PERMISSIONS.LEDGER_CLOSE);
  const [periods, setPeriods] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [month, setMonth] = useState(previousMonth);
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      setPeriods(await getClientClosedRewardPeriods(clientCode));
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los meses cerrados');
    } finally {
      setLoading(false);
    }
  }, [clientCode]);

  useEffect(() => {
    void load();
  }, [load]);

  const closeMonth = async () => {
    if (!month) return;
    if (
      !window.confirm(
        `¿Cerrar ${formatMonth(month)} para el cliente ${clientCode}? Se recalcula con las reglas actuales y queda congelado: ` +
          'los recálculos futuros no lo modificarán.',
      )
    )
      return;
    try {
      setBusy(month);
      setError(null);
      await closeClientRewardPeriod(clientCode, month);
      toast.success(`${formatMonth(month)} cerrado`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo cerrar el mes');
    } finally {
      setBusy(null);
    }
  };

  const reopenMonth = async (period: string) => {
    if (
      !window.confirm(
        `¿Reabrir ${formatMonth(period)}? Los recálculos futuros volverán a modificarlo y se perderán las correcciones manuales hechas mientras estuvo cerrado.`,
      )
    )
      return;
    try {
      setBusy(period);
      setError(null);
      await reopenClientRewardPeriod(clientCode, period);
      toast.success(`${formatMonth(period)} reabierto`);
      await load();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudo reabrir el mes');
    } finally {
      setBusy(null);
    }
  };

  return (
    <div className="rounded-lg border border-border bg-muted/20 p-4">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <CalendarCheck size={18} className="text-primary" />
          <h4 className="text-sm font-medium text-foreground">Meses cerrados</h4>
        </div>
        {canClose && !ledgerClosed && (
          <div className="flex items-center gap-2">
            <input
              type="month"
              value={month}
              onChange={(event) => setMonth(event.target.value)}
              className="rounded border border-border bg-background px-2 py-1 text-sm"
            />
            <button
              type="button"
              onClick={() => void closeMonth()}
              disabled={!month || !!busy}
              className="inline-flex items-center gap-1 rounded border border-primary px-3 py-1 text-xs text-primary hover:bg-primary/10 disabled:opacity-50"
            >
              <Lock size={14} />
              {busy === month ? 'Cerrando...' : 'Cerrar mes'}
            </button>
          </div>
        )}
      </div>

      {ledgerClosed && (
        <p className="mb-2 text-xs text-muted-foreground">
          El libro está cerrado por completo; para cerrar o reabrir meses sueltos primero reábralo.
        </p>
      )}

      {loading ? (
        <p className="text-sm text-muted-foreground">Cargando...</p>
      ) : periods.length === 0 ? (
        <p className="text-sm text-muted-foreground">No hay meses cerrados.</p>
      ) : (
        <div className="flex flex-wrap gap-2">
          {periods.map((period) => (
            <span
              key={period}
              className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-3 py-1 text-xs text-foreground"
            >
              {formatMonth(period)}
              {canClose && !ledgerClosed && (
                <button
                  type="button"
                  onClick={() => void reopenMonth(period)}
                  disabled={!!busy}
                  className="inline-flex items-center gap-1 text-amber-700 hover:underline disabled:opacity-50"
                  title="Reabrir este mes"
                >
                  <Unlock size={12} />
                  {busy === period ? 'Reabriendo...' : 'Reabrir'}
                </button>
              )}
            </span>
          ))}
        </div>
      )}

      {error && <p className="mt-2 text-sm text-rose-600">{error}</p>}
    </div>
  );
}
