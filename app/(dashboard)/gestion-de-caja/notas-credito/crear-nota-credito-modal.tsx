"use client";

import { useEffect, useMemo, useState } from "react";
import { Search, X } from "lucide-react";
import { toast } from "sonner";

import { createCreditNote, getCreditNotePreparationByDocument } from "@/app/services/billing/credit-note";
import { getCashManagementRecords } from "@/app/services/cash-management";
import type { CreditNotePreparation } from "@/app/type/credit-note";
import type { CashManagementRecord } from "@/app/type/cash-management";

type Props = {
  open: boolean;
  onClose: () => void;
  onCreated: () => void;
};

const todayLocal = () => {
  const now = new Date();
  return new Date(now.getTime() - now.getTimezoneOffset() * 60000).toISOString().slice(0, 10);
};
const formatAmount = (value: number) =>
  new Intl.NumberFormat("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const formatQty = (value: number) => new Intl.NumberFormat("es-NI", { maximumFractionDigits: 4 }).format(value);

// Crea una nota de crédito a partir de una factura: se busca la factura por su número y se
// elige cuánto acreditar de cada línea (nunca más de lo disponible: lo facturado menos lo ya
// acreditado en notas emitidas). La nota queda en borrador y se aprueba después.
export default function CrearNotaCreditoModal({ open, onClose, onCreated }: Props) {
  const [number, setNumber] = useState("");
  const [startDate, setStartDate] = useState(todayLocal);
  const [documentInput, setDocumentInput] = useState("");
  const [preparation, setPreparation] = useState<CreditNotePreparation | null>(null);
  const [loadingInvoice, setLoadingInvoice] = useState(false);
  const [quantities, setQuantities] = useState<Record<number, string>>({});
  const [managements, setManagements] = useState<CashManagementRecord[]>([]);
  const [cashManagementId, setCashManagementId] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  useEffect(() => {
    if (!open) return;
    let cancelled = false;
    // Todas las gestiones abiertas a las que el usuario tiene acceso (el backend filtra por sucursal).
    getCashManagementRecords({ status: "Abierta", page: 1, perPage: 100 })
      .then((response) => {
        if (cancelled) return;
        const records = response.records ?? [];
        setManagements(records);
        if (records.length === 1) setCashManagementId(String(records[0].id));
      })
      .catch(() => {
        if (!cancelled) setManagements([]);
      });
    return () => {
      cancelled = true;
    };
  }, [open]);

  const reset = () => {
    setNumber("");
    setStartDate(todayLocal());
    setDocumentInput("");
    setPreparation(null);
    setQuantities({});
    setCashManagementId("");
    setErrorMessage(null);
  };

  const close = () => {
    if (saving) return;
    reset();
    onClose();
  };

  const loadInvoice = async () => {
    const document = documentInput.trim();
    if (!document) {
      setErrorMessage("Escriba el número de la factura.");
      return;
    }
    try {
      setLoadingInvoice(true);
      setErrorMessage(null);
      setPreparation(null);
      setQuantities({});
      setPreparation(await getCreditNotePreparationByDocument(document));
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo consultar la factura");
    } finally {
      setLoadingInvoice(false);
    }
  };

  const lines = useMemo(() => preparation?.lines ?? [], [preparation]);

  // Cantidad válida por línea (0 si vacía); y errores si supera lo disponible.
  const parsed = useMemo(
    () =>
      lines.map((line) => {
        const raw = quantities[line.invoiceLineId] ?? "";
        const qty = raw.trim() === "" ? 0 : Number(raw);
        const invalid = !Number.isFinite(qty) || qty < 0 || qty > line.availableQuantity;
        const unitAmount = line.availableQuantity > 0 ? line.availableAmount / line.availableQuantity : 0;
        return { line, qty: invalid ? 0 : qty, invalid, amount: invalid ? 0 : qty * unitAmount };
      }),
    [lines, quantities],
  );
  const selected = parsed.filter((item) => item.qty > 0);
  const estimatedTotal = selected.reduce((sum, item) => sum + item.amount, 0);
  const hasInvalid = parsed.some((item) => item.invalid);

  const setQty = (invoiceLineId: number, value: string) =>
    setQuantities((prev) => ({ ...prev, [invoiceLineId]: value }));

  const creditAllAvailable = () =>
    setQuantities(
      Object.fromEntries(
        lines.filter((line) => line.availableQuantity > 0).map((line) => [line.invoiceLineId, String(line.availableQuantity)]),
      ),
    );

  const handleSave = async () => {
    setErrorMessage(null);
    if (!number.trim()) return setErrorMessage("El número de la nota es obligatorio.");
    if (!preparation) return setErrorMessage("Busque la factura de origen.");
    if (!cashManagementId) return setErrorMessage("Seleccione una gestión de caja abierta.");
    if (hasInvalid) return setErrorMessage("Hay cantidades mayores a lo disponible para acreditar.");
    if (selected.length === 0) return setErrorMessage("Indique al menos una línea con cantidad a acreditar.");

    try {
      setSaving(true);
      await createCreditNote({
        number: number.trim(),
        invoiceId: preparation.invoiceId,
        invoiceDocument: preparation.invoiceDocument,
        cashManagementId: Number(cashManagementId),
        startDate: `${startDate}T12:00:00Z`,
        details: selected.map((item) => ({ invoiceLineId: item.line.invoiceLineId, quantity: item.qty })),
      });
      toast.success(`Nota de crédito ${number.trim()} creada en borrador`);
      reset();
      onCreated();
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo crear la nota de crédito");
    } finally {
      setSaving(false);
    }
  };

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-5xl overflow-hidden rounded-3xl border border-border/60 bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div>
            <h3 className="text-foreground">Nueva nota de crédito</h3>
            <p className="text-sm text-muted-foreground">
              Busque la factura y elija cuánto acreditar de cada artículo. Se crea en borrador.
            </p>
          </div>
          <button
            type="button"
            onClick={close}
            className="rounded-xl border border-border p-2 text-muted-foreground transition-colors hover:bg-accent"
            aria-label="Cerrar"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[calc(92vh-80px)] space-y-4 overflow-y-auto p-5">
          <div className="grid gap-3 md:grid-cols-3">
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Número de la nota *</span>
              <input
                value={number}
                onChange={(event) => setNumber(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Fecha *</span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Gestión de caja *</span>
              <select
                value={cashManagementId}
                onChange={(event) => setCashManagementId(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="">{managements.length === 0 ? "No hay gestiones abiertas" : "Seleccione una gestión"}</option>
                {managements.map((record) => (
                  <option key={record.id} value={record.id}>
                    #{record.id} · {record.cashRegisterCode} - {record.cashRegisterName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <form
            onSubmit={(event) => {
              event.preventDefault();
              void loadInvoice();
            }}
            className="flex flex-wrap items-end gap-3"
          >
            <label className="min-w-[260px] flex-1 space-y-1 text-sm">
              <span className="text-muted-foreground">Factura de origen *</span>
              <input
                value={documentInput}
                onChange={(event) => setDocumentInput(event.target.value)}
                placeholder="Número de factura, ej. 48FAC-0000003804"
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              />
            </label>
            <button
              type="submit"
              disabled={loadingInvoice}
              className="inline-flex items-center gap-2 rounded-2xl border border-border px-4 py-2 text-sm text-foreground hover:bg-accent disabled:opacity-60"
            >
              <Search className="size-4" />
              {loadingInvoice ? "Buscando..." : "Buscar factura"}
            </button>
          </form>

          {preparation ? (
            <div className="overflow-hidden rounded-2xl border border-border/60">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border/60 bg-muted/30 px-4 py-3 text-sm">
                <div>
                  <span className="font-medium text-foreground">Factura {preparation.invoiceDocument}</span>
                  <span className="text-muted-foreground">
                    {" "}
                    · {preparation.clientCode} {preparation.clientName ? `– ${preparation.clientName}` : ""} · Total C$
                    {formatAmount(Number(preparation.invoiceNetTotal))}
                  </span>
                </div>
                {preparation.hasAvailableLines ? (
                  <button
                    type="button"
                    onClick={creditAllAvailable}
                    className="rounded-xl border border-border px-3 py-1 text-xs text-foreground hover:bg-accent"
                  >
                    Acreditar todo lo disponible
                  </button>
                ) : null}
              </div>

              {!preparation.hasAvailableLines ? (
                <p className="px-4 py-6 text-sm text-amber-700">
                  Esta factura ya no tiene cantidades disponibles para acreditar.
                </p>
              ) : (
                <table className="w-full text-sm">
                  <thead className="bg-muted/20">
                    <tr>
                      <th className="px-4 py-2 text-left">Artículo</th>
                      <th className="px-4 py-2 text-right">Facturado</th>
                      <th className="px-4 py-2 text-right">Ya acreditado</th>
                      <th className="px-4 py-2 text-right">Disponible</th>
                      <th className="px-4 py-2 text-right">Precio</th>
                      <th className="px-4 py-2 text-right">A acreditar</th>
                      <th className="px-4 py-2 text-right">Monto</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {parsed.map(({ line, invalid, amount }) => (
                      <tr key={line.invoiceLineId} className={line.canCredit ? "" : "opacity-50"}>
                        <td className="px-4 py-2 font-medium text-foreground">{line.article}</td>
                        <td className="px-4 py-2 text-right">{formatQty(line.invoicedQuantity)}</td>
                        <td className="px-4 py-2 text-right">{formatQty(line.alreadyIssuedQuantity)}</td>
                        <td className="px-4 py-2 text-right">{formatQty(line.availableQuantity)}</td>
                        <td className="px-4 py-2 text-right">C${formatAmount(Number(line.salePrice))}</td>
                        <td className="px-4 py-2 text-right">
                          {line.canCredit ? (
                            <div className="inline-flex items-center gap-1">
                              <input
                                type="number"
                                min="0"
                                step="1"
                                max={line.availableQuantity}
                                value={quantities[line.invoiceLineId] ?? ""}
                                onChange={(event) => setQty(line.invoiceLineId, event.target.value)}
                                className={`w-20 rounded-lg border px-2 py-1 text-right ${
                                  invalid ? "border-rose-400 bg-rose-50" : "border-border bg-background"
                                }`}
                              />
                              <button
                                type="button"
                                onClick={() => setQty(line.invoiceLineId, String(line.availableQuantity))}
                                className="rounded-lg border border-border px-2 py-1 text-xs hover:bg-accent"
                                title="Acreditar todo lo disponible de esta línea"
                              >
                                Todo
                              </button>
                            </div>
                          ) : (
                            <span className="text-xs text-muted-foreground">Sin disponible</span>
                          )}
                        </td>
                        <td className="px-4 py-2 text-right">{amount > 0 ? `C$${formatAmount(amount)}` : "—"}</td>
                      </tr>
                    ))}
                  </tbody>
                  <tfoot>
                    <tr className="border-t border-border/60 bg-muted/20">
                      <td colSpan={6} className="px-4 py-2 text-right text-muted-foreground">
                        Total estimado de la nota ({selected.length} línea(s))
                      </td>
                      <td className="px-4 py-2 text-right font-medium text-foreground">C${formatAmount(estimatedTotal)}</td>
                    </tr>
                  </tfoot>
                </table>
              )}
            </div>
          ) : null}

          {errorMessage ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</div>
          ) : null}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={close}
              disabled={saving}
              className="rounded-2xl border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleSave()}
              disabled={saving || !preparation || selected.length === 0 || hasInvalid}
              className="rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              {saving ? "Guardando..." : "Crear nota"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
