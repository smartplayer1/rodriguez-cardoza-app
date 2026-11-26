"use client";

import { useEffect, useMemo, useState } from "react";
import { CheckCircle2, Link2, Search, X } from "lucide-react";
import { toast } from "sonner";

import { linkCreditNoteInvoice } from "@/app/services/billing/credit-note";
import { getInvoices } from "@/app/services/invoice";
import { getCashManagementRecords } from "@/app/services/cash-management";
import type { CreditNoteRecord } from "@/app/type/credit-note";
import type { ServerInvoiceResponse } from "@/app/type/invoice";
import type { CashManagementRecord } from "@/app/type/cash-management";

type Props = {
  creditNote: CreditNoteRecord | null;
  onClose: () => void;
  onLinked: (updated: CreditNoteRecord) => void;
};

const normalize = (value: string | null | undefined) => (value ?? "").trim().toLowerCase();
const formatAmount = (value: number) =>
  new Intl.NumberFormat("es-NI", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(value);
const formatDate = (value: string) => {
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString("es-NI");
};

// Relaciona una nota de crédito en borrador (normalmente importada) con su factura de origen.
// El backend exige que la factura sea del mismo cliente y que cada artículo de la nota esté en
// la factura con cantidad disponible; la gestión de caja queda asignada para poder emitirla.
export default function RelacionarFacturaModal({ creditNote, onClose, onLinked }: Props) {
  const [invoices, setInvoices] = useState<ServerInvoiceResponse[]>([]);
  const [loadingInvoices, setLoadingInvoices] = useState(false);
  const [search, setSearch] = useState("");
  const [selectedInvoiceId, setSelectedInvoiceId] = useState<number | null>(null);
  const [managements, setManagements] = useState<CashManagementRecord[]>([]);
  const [cashManagementId, setCashManagementId] = useState("");
  const [saving, setSaving] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const clientCode = creditNote?.header.advisorCode ?? "";

  // Facturas del cliente de la nota (más un número de documento buscado a mano).
  useEffect(() => {
    if (!creditNote) return;
    let cancelled = false;
    setLoadingInvoices(true);
    setErrorMessage(null);
    const term = search.trim();
    const timer = setTimeout(() => {
      getInvoices({ clientCode: clientCode || undefined, document: term || undefined, page: 1, perPage: 50 })
        .then((response) => {
          if (cancelled) return;
          // El filtro del backend es "contiene": se deja solo el cliente exacto y sin anuladas.
          setInvoices(
            (response.records ?? []).filter(
              (invoice) => !invoice.header.isVoided && normalize(invoice.header.clientCode) === normalize(clientCode),
            ),
          );
        })
        .catch((error) => {
          if (!cancelled) {
            setInvoices([]);
            setErrorMessage(error instanceof Error ? error.message : "No se pudieron cargar las facturas del cliente");
          }
        })
        .finally(() => {
          if (!cancelled) setLoadingInvoices(false);
        });
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [creditNote, clientCode, search]);

  useEffect(() => {
    if (!creditNote) return;
    let cancelled = false;
    getCashManagementRecords({ status: "Abierta", page: 1, perPage: 100 })
      .then((response) => {
        if (cancelled) return;
        const records = response.records ?? [];
        setManagements(records);
        // Si la nota ya tenía gestión se respeta; si hay una sola abierta se preselecciona.
        const current = creditNote.header.cashManagementId;
        if (current && records.some((record) => record.id === current)) setCashManagementId(String(current));
        else if (records.length === 1) setCashManagementId(String(records[0].id));
      })
      .catch(() => {
        if (!cancelled) setManagements([]);
      });
    return () => {
      cancelled = true;
    };
  }, [creditNote]);

  // Artículos de la nota que no aparecen en cada factura (indicador previo; la cantidad
  // disponible la valida el backend).
  const missingByInvoice = useMemo(() => {
    const noteArticles = Array.from(new Set((creditNote?.details ?? []).map((detail) => normalize(detail.article))));
    return new Map(
      invoices.map((invoice) => {
        const invoiceArticles = new Set(invoice.details.map((detail) => normalize(detail.article)));
        return [invoice.header.id, noteArticles.filter((article) => !invoiceArticles.has(article))];
      }),
    );
  }, [creditNote, invoices]);

  if (!creditNote) return null;

  const handleLink = async () => {
    if (!selectedInvoiceId) {
      setErrorMessage("Seleccione la factura de origen.");
      return;
    }
    try {
      setSaving(true);
      setErrorMessage(null);
      const updated = await linkCreditNoteInvoice(creditNote.header.id, {
        invoiceId: selectedInvoiceId,
        cashManagementId: cashManagementId ? Number(cashManagementId) : null,
      });
      toast.success(`Nota ${creditNote.header.number} relacionada con la factura ${updated.header.invoiceDocument}`);
      onLinked(updated);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "No se pudo relacionar la nota con la factura");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <div className="max-h-[92vh] w-full max-w-4xl overflow-hidden rounded-3xl border border-border/60 bg-surface shadow-2xl">
        <div className="flex items-center justify-between border-b border-border/60 px-5 py-4">
          <div>
            <h3 className="text-foreground">Relacionar nota {creditNote.header.number} con su factura</h3>
            <p className="text-sm text-muted-foreground">
              Cliente {clientCode || "sin cliente"} · Total C${formatAmount(Number(creditNote.header.total))} ·{" "}
              {creditNote.details.length} artículo(s)
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl border border-border p-2 text-muted-foreground transition-colors hover:bg-accent"
            aria-label="Cerrar"
          >
            <X className="size-4" />
          </button>
        </div>

        <div className="max-h-[calc(92vh-80px)] space-y-4 overflow-y-auto p-5">
          <div className="rounded-2xl border border-border/60 bg-background/60 p-3 text-sm">
            <p className="mb-2 font-medium text-foreground">Artículos de la nota</p>
            <div className="flex flex-wrap gap-2">
              {creditNote.details.map((detail) => (
                <span key={detail.id} className="rounded-full bg-muted px-2 py-1 text-xs text-foreground">
                  {detail.article} × {detail.quantity}
                </span>
              ))}
            </div>
          </div>

          <div className="grid gap-3 md:grid-cols-2">
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Buscar por número de factura</span>
              <div className="relative">
                <Search className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
                <input
                  value={search}
                  onChange={(event) => setSearch(event.target.value)}
                  placeholder="Ej. 48FAC-0000003804"
                  className="w-full rounded-2xl border border-border bg-background py-2 pl-9 pr-3 text-sm text-foreground outline-none focus:border-primary"
                />
              </div>
            </label>
            <label className="space-y-1 text-sm">
              <span className="text-muted-foreground">Gestión de caja (necesaria para emitirla)</span>
              <select
                value={cashManagementId}
                onChange={(event) => setCashManagementId(event.target.value)}
                className="w-full rounded-2xl border border-border bg-background px-3 py-2 text-sm text-foreground outline-none focus:border-primary"
              >
                <option value="">{managements.length === 0 ? "No hay gestiones abiertas" : "Sin asignar"}</option>
                {managements.map((record) => (
                  <option key={record.id} value={record.id}>
                    #{record.id} · {record.cashRegisterCode} - {record.cashRegisterName}
                  </option>
                ))}
              </select>
            </label>
          </div>

          <div className="overflow-hidden rounded-2xl border border-border/60">
            {loadingInvoices ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">Cargando facturas del cliente...</p>
            ) : invoices.length === 0 ? (
              <p className="px-4 py-6 text-sm text-muted-foreground">
                No se encontraron facturas del cliente {clientCode}
                {search.trim() ? ` con el número "${search.trim()}"` : ""}.
              </p>
            ) : (
              <table className="w-full text-sm">
                <thead className="bg-muted/40">
                  <tr>
                    <th className="px-4 py-2 text-left"></th>
                    <th className="px-4 py-2 text-left">Factura</th>
                    <th className="px-4 py-2 text-left">Fecha</th>
                    <th className="px-4 py-2 text-right">Total</th>
                    <th className="px-4 py-2 text-left">Artículos de la nota</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border/50">
                  {invoices.map((invoice) => {
                    const missing = missingByInvoice.get(invoice.header.id) ?? [];
                    const selected = selectedInvoiceId === invoice.header.id;
                    return (
                      <tr
                        key={invoice.header.id}
                        onClick={() => setSelectedInvoiceId(invoice.header.id)}
                        className={`cursor-pointer transition-colors ${selected ? "bg-primary/10" : "hover:bg-muted/30"}`}
                      >
                        <td className="px-4 py-2">
                          <input
                            type="radio"
                            name="invoice"
                            checked={selected}
                            onChange={() => setSelectedInvoiceId(invoice.header.id)}
                          />
                        </td>
                        <td className="px-4 py-2 font-medium text-foreground">{invoice.header.document}</td>
                        <td className="px-4 py-2 text-muted-foreground">{formatDate(invoice.header.issuedAt)}</td>
                        <td className="px-4 py-2 text-right">C${formatAmount(Number(invoice.header.netTotal))}</td>
                        <td className="px-4 py-2">
                          {missing.length === 0 ? (
                            <span className="inline-flex items-center gap-1 text-xs text-emerald-700">
                              <CheckCircle2 className="size-3.5" /> Contiene todos
                            </span>
                          ) : (
                            <span className="text-xs text-amber-700">Faltan: {missing.join(", ")}</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>

          {errorMessage ? (
            <div className="rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-700">{errorMessage}</div>
          ) : null}

          <div className="flex justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              disabled={saving}
              className="rounded-2xl border border-border px-4 py-2 text-sm text-foreground hover:bg-accent"
            >
              Cancelar
            </button>
            <button
              type="button"
              onClick={() => void handleLink()}
              disabled={saving || !selectedInvoiceId}
              className="inline-flex items-center gap-2 rounded-2xl bg-primary px-4 py-2 text-sm text-primary-foreground hover:opacity-90 disabled:opacity-60"
            >
              <Link2 className="size-4" />
              {saving ? "Relacionando..." : "Relacionar"}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
