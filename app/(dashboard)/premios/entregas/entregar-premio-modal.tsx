'use client';

import { useState } from 'react';
import { AlertTriangle, PackageCheck, X } from 'lucide-react';
import { toast } from 'sonner';

import { MaterialButton } from '@/components/MaterialButton';
import { deliverEarnedReward } from '@/app/services/reward/earned-reward';
import { EarnedRewardRecord } from '@/app/type/reward';
import { formatUtcDate, todayLocal, utcDay, windowState } from './delivery-window';

type Props = {
  reward: EarnedRewardRecord;
  onClose: () => void;
  onDelivered: () => void;
};

export default function EntregarPremioModal({ reward, onClose, onDelivered }: Props) {
  const today = todayLocal();
  const [day, setDay] = useState(today);
  const [note, setNote] = useState('');
  const [saving, setSaving] = useState(false);

  const state = windowState(reward, day);
  const minDay = utcDay(reward.sourceInvoiceIssuedAt);

  const handleSubmit = async () => {
    if (!day) {
      toast.error('Seleccione la fecha de entrega');
      return;
    }
    if (day > today) {
      toast.error('La fecha de entrega no puede ser futura');
      return;
    }
    if (
      state !== 'open' &&
      !confirm(
        state === 'expired'
          ? `La ventana de retiro venció el ${formatUtcDate(reward.withdrawalDeadline)}. ¿Registrar la entrega de todas formas?`
          : `La ventana de retiro inicia el ${formatUtcDate(reward.withdrawalStartDate)}. ¿Registrar la entrega de todas formas?`,
      )
    ) {
      return;
    }

    try {
      setSaving(true);
      // Hoy: el backend toma la hora actual. Otro día: mediodía local de ese día.
      const deliveredAt = day === today ? undefined : new Date(`${day}T12:00:00`).toISOString();
      await deliverEarnedReward(reward.id, { deliveredAt, note: note.trim() || undefined });
      toast.success('Entrega registrada');
      onDelivered();
    } catch (err) {
      toast.error(err instanceof Error ? err.message : 'No se pudo registrar la entrega');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="w-full max-w-md rounded-lg bg-surface elevation-4">
        <div className="flex items-center justify-between border-b border-border px-6 py-4">
          <div className="flex items-center gap-2">
            <PackageCheck size={20} className="text-primary" />
            <h3 className="text-foreground">Registrar entrega</h3>
          </div>
          <button onClick={onClose} className="rounded p-1 hover:bg-muted" aria-label="Cerrar">
            <X size={18} />
          </button>
        </div>

        <div className="space-y-4 px-6 py-4 text-sm">
          <div className="rounded bg-muted/40 p-3">
            <div className="text-foreground">
              {reward.clientName || '-'} <span className="text-muted-foreground">({reward.clientCode})</span>
            </div>
            <div className="text-muted-foreground">
              {reward.article?.articleName || reward.articleCode || reward.rewardType} · Cant. {reward.quantity}
            </div>
            <div className="text-xs text-muted-foreground">
              {reward.incentiveRuleName} · Factura {reward.sourceInvoiceDocument}
            </div>
            <div className="text-xs text-muted-foreground">
              Retiro: {formatUtcDate(reward.withdrawalStartDate)} – {formatUtcDate(reward.withdrawalDeadline)}
            </div>
          </div>

          <label className="block space-y-1">
            <span className="text-muted-foreground">Fecha de entrega</span>
            <input
              type="date"
              value={day}
              min={minDay || undefined}
              max={today}
              onChange={(e) => setDay(e.target.value)}
              className="w-full rounded-lg border border-border bg-background px-3 py-2"
            />
          </label>

          {state !== 'open' && (
            <div className="flex gap-2 rounded border border-amber-300 bg-amber-50 px-3 py-2 text-amber-800">
              <AlertTriangle size={16} className="mt-0.5 shrink-0" />
              <span>
                {state === 'expired'
                  ? `Fuera de la ventana de retiro: venció el ${formatUtcDate(reward.withdrawalDeadline)}.`
                  : `Fuera de la ventana de retiro: inicia el ${formatUtcDate(reward.withdrawalStartDate)}.`}
              </span>
            </div>
          )}

          <label className="block space-y-1">
            <span className="text-muted-foreground">Nota (opcional)</span>
            <textarea
              value={note}
              onChange={(e) => setNote(e.target.value)}
              maxLength={500}
              rows={3}
              placeholder="Ej: retirado en sucursal por el titular"
              className="w-full rounded-lg border border-border bg-background px-3 py-2"
            />
          </label>
        </div>

        <div className="flex justify-end gap-2 border-t border-border px-6 py-4">
          <MaterialButton variant="outlined" color="secondary" onClick={onClose} disabled={saving}>
            Cancelar
          </MaterialButton>
          <MaterialButton variant="contained" color="primary" onClick={handleSubmit} disabled={saving}>
            {saving ? 'Guardando...' : 'Registrar entrega'}
          </MaterialButton>
        </div>
      </div>
    </div>
  );
}
