'use client';

import { useCallback, useEffect, useMemo, useState } from 'react';
import { CalendarClock, CheckCircle2, ChevronDown, Download, PackageCheck, RefreshCw, Undo2 } from 'lucide-react';
import { toast } from 'sonner';

import { MaterialButton } from '@/components/MaterialButton';
import { TableSkeleton } from '@/components/ui/loading-skeleton';
import { useUserStore } from '@/app/store/useUserStore';
import { PERMISSIONS } from '@/app/domain/auth/permissions';
import { getEarnedRewards, revertEarnedRewardDelivery } from '@/app/services/reward/earned-reward';
import { getRewardIncentiveRules } from '@/app/services/reward/incentive';
import { EarnedRewardDeliveryState, EarnedRewardListFilters, EarnedRewardRecord } from '@/app/type/reward';
import EntregarPremioModal from './entregar-premio-modal';
import { exportDeliveries } from './export';
import { formatUtcDate, windowState } from './delivery-window';

const PER_PAGE = 15;

const STATE_TABS: { value: '' | EarnedRewardDeliveryState; label: string }[] = [
  { value: 'pending', label: 'Por entregar' },
  { value: 'available', label: 'En ventana de retiro' },
  { value: 'expired', label: 'Vencidos' },
  { value: 'delivered', label: 'Entregados' },
  { value: '', label: 'Todos' },
];

type Counts = Record<'pending' | 'available' | 'expired' | 'delivered', number | null>;

const formatDateTime = (value?: string | null) => {
  if (!value) return '-';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('es-NI', { dateStyle: 'short', timeStyle: 'short' });
};

export default function EntregasPremiosPage() {
  // Selector reactivo: se actualiza al hidratar el store, sin efecto de "mounted".
  const user = useUserStore((state) => (state.hasHydrated ? state.user : null));
  const canView = !!user?.permissions.includes(PERMISSIONS.LEDGER_VIEW);
  const canDeliver = !!user?.permissions.includes(PERMISSIONS.LEDGER_DELIVER);

  const [rules, setRules] = useState<{ id: number; name: string }[]>([]);
  const [clientCode, setClientCode] = useState('');
  const [ruleId, setRuleId] = useState('');
  const [deliveryState, setDeliveryState] = useState<'' | EarnedRewardDeliveryState>('pending');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');
  const [page, setPage] = useState(1);

  const [records, setRecords] = useState<EarnedRewardRecord[]>([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalRecords, setTotalRecords] = useState(0);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [counts, setCounts] = useState<Counts>({ pending: null, available: null, expired: null, delivered: null });
  const [delivering, setDelivering] = useState<EarnedRewardRecord | null>(null);
  const [revertingId, setRevertingId] = useState<number | null>(null);
  const [exporting, setExporting] = useState(false);

  useEffect(() => {
    getRewardIncentiveRules()
      .then((response) => setRules((response.records || []).map((rule) => ({ id: rule.id, name: rule.name }))))
      .catch(() => setRules([]));
  }, []);

  // Filtros comunes (sin estado ni página): sirven para el listado, los contadores y exportar.
  const baseFilters = useMemo<EarnedRewardListFilters>(
    () => ({
      clientCode: clientCode.trim() || undefined,
      incentiveRuleId: ruleId ? Number(ruleId) : undefined,
      dateFrom: dateFrom || undefined,
      dateTo: dateTo || undefined,
    }),
    [clientCode, ruleId, dateFrom, dateTo],
  );

  const load = useCallback(async () => {
    if (!canView) return;
    setLoading(true);
    setError(null);
    try {
      const [list, ...totals] = await Promise.all([
        getEarnedRewards({ ...baseFilters, deliveryState: deliveryState || undefined, page, perPage: PER_PAGE }),
        ...(['pending', 'available', 'expired', 'delivered'] as const).map((state) =>
          getEarnedRewards({ ...baseFilters, deliveryState: state, page: 1, perPage: 1 }),
        ),
      ]);
      setRecords(list.records || []);
      setTotalPages(Math.max(1, list.paging?.totalPages || 1));
      setTotalRecords(list.paging?.totalRecords || 0);
      setCounts({
        pending: totals[0].paging?.totalRecords ?? 0,
        available: totals[1].paging?.totalRecords ?? 0,
        expired: totals[2].paging?.totalRecords ?? 0,
        delivered: totals[3].paging?.totalRecords ?? 0,
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : 'No se pudieron cargar los premios');
      setRecords([]);
    } finally {
      setLoading(false);
    }
  }, [baseFilters, deliveryState, page, canView]);

  useEffect(() => {
    const timer = setTimeout(() => void load(), 300);
    return () => clearTimeout(timer);
  }, [load]);

  const resetPage = <T,>(setter: (value: T) => void) => (value: T) => {
    setter(value);
    setPage(1);
  };

  const handleRevert = async (reward: EarnedRewardRecord) => {
    if (!confirm(`¿Revertir la entrega del premio #${reward.id} (${reward.clientName || reward.clientCode})? Volverá a quedar pendiente.`)) {
      return;
    }
    try {
      setRevertingId(reward.id);
      await revertEarnedRewardDelivery(reward.id);
      toast.success('Entrega revertida');
      await load();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo revertir la entrega');
    } finally {
      setRevertingId(null);
    }
  };

  const handleExport = async () => {
    try {
      setExporting(true);
      const all: EarnedRewardRecord[] = [];
      for (let current = 1; current <= 50; current++) {
        const response = await getEarnedRewards({ ...baseFilters, deliveryState: deliveryState || undefined, page: current, perPage: 500 });
        all.push(...(response.records || []));
        if (current >= (response.paging?.totalPages || 1)) break;
      }
      if (all.length === 0) {
        toast.info('No hay premios para exportar con estos filtros');
        return;
      }
      const label = STATE_TABS.find((tab) => tab.value === deliveryState)?.label ?? 'Todos';
      exportDeliveries(all, label);
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo exportar');
    } finally {
      setExporting(false);
    }
  };

  if (user && !canView) {
    return <div className="p-6 text-muted-foreground">No tiene permiso para ver las entregas de premios.</div>;
  }

  const counters: { key: keyof Counts; label: string; tone: string }[] = [
    { key: 'pending', label: 'Por entregar', tone: 'text-amber-600' },
    { key: 'available', label: 'En ventana de retiro', tone: 'text-blue-600' },
    { key: 'expired', label: 'Vencidos sin entregar', tone: 'text-red-600' },
    { key: 'delivered', label: 'Entregados', tone: 'text-green-600' },
  ];

  return (
    <div className="p-6">
      <div className="mb-6 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between">
        <div>
          <div className="mb-2 flex items-center gap-3">
            <PackageCheck size={28} className="text-primary" />
            <h2 className="text-foreground">Entregas de premios</h2>
          </div>
          <p className="text-muted-foreground">
            Registre la entrega física de los premios ganados por incentivos. Un premio entregado se conserva aunque
            se recalcule el libro del cliente.
          </p>
        </div>
        <div className="flex gap-2">
          <MaterialButton variant="outlined" color="secondary" startIcon={<RefreshCw size={16} />} onClick={() => void load()} disabled={loading}>
            Actualizar
          </MaterialButton>
          <MaterialButton variant="contained" color="secondary" startIcon={<Download size={16} />} onClick={handleExport} disabled={exporting}>
            {exporting ? 'Exportando...' : 'Exportar Excel'}
          </MaterialButton>
        </div>
      </div>

      <div className="mb-6 grid grid-cols-2 gap-4 lg:grid-cols-4">
        {counters.map((counter) => (
          <button
            key={counter.key}
            type="button"
            onClick={() => resetPage(setDeliveryState)(counter.key)}
            className={`rounded bg-surface p-4 text-left elevation-2 transition-colors hover:bg-muted/40 ${
              deliveryState === counter.key ? 'ring-2 ring-primary' : ''
            }`}
          >
            <span className="text-sm text-muted-foreground">{counter.label}</span>
            <p className={`font-mono text-2xl ${counter.tone}`}>{counts[counter.key] ?? '—'}</p>
          </button>
        ))}
      </div>

      <details className="group mb-6 space-y-4 rounded bg-surface p-4 elevation-2" open>
        <summary className="flex cursor-pointer list-none items-center justify-between text-foreground [&::-webkit-details-marker]:hidden">
          <span>Filtros</span>
          <ChevronDown className="size-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
        </summary>
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-5">
          <label className="space-y-1">
            <span className="text-sm text-muted-foreground">Cliente</span>
            <input
              value={clientCode}
              onChange={(e) => resetPage(setClientCode)(e.target.value)}
              placeholder="Código de cliente"
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            />
          </label>
          <label className="space-y-1">
            <span className="text-sm text-muted-foreground">Regla de incentivo</span>
            <select
              value={ruleId}
              onChange={(e) => resetPage(setRuleId)(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              <option value="">Todas</option>
              {rules.map((rule) => (
                <option key={rule.id} value={rule.id}>
                  {rule.name}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm text-muted-foreground">Estado de entrega</span>
            <select
              value={deliveryState}
              onChange={(e) => resetPage(setDeliveryState)(e.target.value as '' | EarnedRewardDeliveryState)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm"
            >
              {STATE_TABS.map((tab) => (
                <option key={tab.value || 'all'} value={tab.value}>
                  {tab.label}
                </option>
              ))}
            </select>
          </label>
          <label className="space-y-1">
            <span className="text-sm text-muted-foreground">Factura desde</span>
            <input type="date" value={dateFrom} onChange={(e) => resetPage(setDateFrom)(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          </label>
          <label className="space-y-1">
            <span className="text-sm text-muted-foreground">Factura hasta</span>
            <input type="date" value={dateTo} onChange={(e) => resetPage(setDateTo)(e.target.value)} className="w-full rounded-lg border border-border bg-background px-3 py-2 text-sm" />
          </label>
        </div>
        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => {
              setClientCode('');
              setRuleId('');
              setDeliveryState('pending');
              setDateFrom('');
              setDateTo('');
              setPage(1);
            }}
            className="text-sm text-muted-foreground transition-colors hover:text-foreground"
          >
            Limpiar filtros
          </button>
        </div>
      </details>

      <div className="rounded bg-surface p-6 elevation-2">
        {error ? (
          <div className="rounded border border-red-300 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead className="border-b border-border bg-muted">
                <tr>
                  <th className="px-4 py-3 text-left">Cliente</th>
                  <th className="px-4 py-3 text-left">Premio</th>
                  <th className="px-4 py-3 text-left">Regla / factura</th>
                  <th className="px-4 py-3 text-left">Ventana de retiro</th>
                  <th className="px-4 py-3 text-left">Entrega</th>
                  <th className="px-4 py-3 text-right">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <TableSkeleton columns={6} />
                ) : records.length === 0 ? (
                  <tr>
                    <td colSpan={6} className="py-8 text-center text-muted-foreground">
                      No hay premios para este filtro
                    </td>
                  </tr>
                ) : (
                  records.map((reward) => {
                    const delivered = !!reward.deliveredAt;
                    const win = windowState(reward);
                    return (
                      <tr key={reward.id} className="hover:bg-muted/20">
                        <td className="px-4 py-3">
                          <div className="text-foreground">{reward.clientName || '-'}</div>
                          <div className="text-xs text-muted-foreground">{reward.clientCode}</div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-foreground">{reward.article?.articleName || reward.articleCode || reward.rewardType}</div>
                          <div className="text-xs text-muted-foreground">
                            {reward.articleCode ? `${reward.articleCode} · ` : ''}Cant. {reward.quantity}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-foreground">{reward.incentiveRuleName}</div>
                          <div className="text-xs text-muted-foreground">
                            {reward.sourceInvoiceDocument} · {formatUtcDate(reward.sourceInvoiceIssuedAt)}
                          </div>
                        </td>
                        <td className="px-4 py-3">
                          <div className="text-foreground">
                            {formatUtcDate(reward.withdrawalStartDate)} – {formatUtcDate(reward.withdrawalDeadline)}
                          </div>
                          {!delivered && win !== 'open' && (
                            <span
                              className={`mt-1 inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs ${
                                win === 'expired' ? 'bg-red-100 text-red-700' : 'bg-slate-100 text-slate-700'
                              }`}
                            >
                              <CalendarClock size={12} />
                              {win === 'expired' ? 'Vencido' : 'Aún no inicia'}
                            </span>
                          )}
                        </td>
                        <td className="px-4 py-3">
                          {delivered ? (
                            <>
                              <span className="inline-flex items-center gap-1 rounded-full bg-green-100 px-2 py-0.5 text-xs text-green-700">
                                <CheckCircle2 size={12} /> Entregado
                              </span>
                              <div className="mt-1 text-xs text-muted-foreground">
                                {formatDateTime(reward.deliveredAt)} · {reward.deliveredBy}
                              </div>
                              {reward.deliveryNote && <div className="text-xs italic text-muted-foreground">{reward.deliveryNote}</div>}
                            </>
                          ) : (
                            <span className="inline-flex rounded-full bg-amber-100 px-2 py-0.5 text-xs text-amber-700">Pendiente</span>
                          )}
                        </td>
                        <td className="px-4 py-3 text-right">
                          {canDeliver &&
                            (delivered ? (
                              <button
                                onClick={() => handleRevert(reward)}
                                disabled={revertingId === reward.id}
                                title="Revertir entrega"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-red-600 hover:bg-red-100 disabled:opacity-50"
                              >
                                <Undo2 size={14} /> Revertir
                              </button>
                            ) : (
                              <button
                                onClick={() => setDelivering(reward)}
                                title="Registrar entrega"
                                className="inline-flex items-center gap-1 rounded-lg px-2 py-1 text-xs text-green-700 hover:bg-green-100"
                              >
                                <PackageCheck size={14} /> Entregar
                              </button>
                            ))}
                        </td>
                      </tr>
                    );
                  })
                )}
              </tbody>
            </table>
          </div>
        )}

        {totalPages > 1 && (
          <div className="mt-4 flex items-center justify-between">
            <span className="text-sm text-foreground">
              Página {page} de {totalPages} — {totalRecords} registros
            </span>
            <div className="flex gap-2">
              <MaterialButton variant="outlined" color="secondary" onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page === 1}>
                Anterior
              </MaterialButton>
              <MaterialButton variant="outlined" color="secondary" onClick={() => setPage((p) => Math.min(totalPages, p + 1))} disabled={page === totalPages}>
                Siguiente
              </MaterialButton>
            </div>
          </div>
        )}
      </div>

      {delivering && (
        <EntregarPremioModal
          reward={delivering}
          onClose={() => setDelivering(null)}
          onDelivered={() => {
            setDelivering(null);
            void load();
          }}
        />
      )}
    </div>
  );
}
