"use client";

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { Ban, CheckCircle, ChevronDown, CreditCard, Eye, FileSpreadsheet, FileText, Filter, Link2, Plus, Search, X } from 'lucide-react';
import RelacionarFacturaModal from './relacionar-factura-modal';
import CrearNotaCreditoModal from './crear-nota-credito-modal';
import { toast } from 'sonner';
import { MaterialButton } from '@/components/MaterialButton';
import ImportarFactura from '@/app/(dashboard)/gestion-de-caja/facturacion/modals/ImportarFactura';
import AplicarNotaCreditoModal from './aplicar-nota-credito-modal';
import {
  getCreditNoteApplications,
  getCreditNotes,
  issueCreditNote,
  voidCreditNote,
  voidCreditNoteApplication,
} from '@/app/services/billing/credit-note';
import { CreditNoteApplication, CreditNoteRecord } from '@/app/type/credit-note';
import { TableSkeleton } from '@/components/ui/loading-skeleton';
import { useUserStore } from '@/app/store/useUserStore';
import { PERMISSIONS } from '@/app/domain/auth/permissions';

const getStatusLabel = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'emitida':
    case 'issued':
      return 'Emitida';
    case 'borrador':
    case 'draft':
      return 'Borrador';
    case 'anulada':
    case 'cancelled':
      return 'Anulada';
    default:
      return status || 'Desconocido';
  }
};

const getStatusBadgeClass = (status: string) => {
  switch (status?.toLowerCase()) {
    case 'emitida':
    case 'issued':
      return 'bg-green-100 text-green-700';
    case 'borrador':
    case 'draft':
      return 'bg-yellow-100 text-yellow-700';
    case 'anulada':
    case 'cancelled':
      return 'bg-red-100 text-red-700';
    default:
      return 'bg-gray-100 text-gray-700';
  }
};

const isApplicableStatus = (status: string) => {
  const normalized = status?.toLowerCase();
  return normalized === 'emitida' || normalized === 'issued';
};

const isDraftStatus = (status: string) => {
  const normalized = status?.toLowerCase();
  return normalized === 'borrador' || normalized === 'draft';
};

// Las notas importadas llegan en borrador y sin factura: hay que relacionarlas antes de emitirlas.
const needsInvoiceLink = (record: CreditNoteRecord) =>
  isDraftStatus(record.header.status) && !record.header.invoiceId;

const isVoidedStatus = (status: string) => {
  const normalized = status?.toLowerCase();
  return normalized === 'anulada' || normalized === 'cancelled' || normalized === 'voided';
};

const isActiveApplication = (application: CreditNoteApplication) =>
  application.status?.toLowerCase().startsWith('activ');

export default function NotasCreditoPage() {
  const { can } = useUserStore();
  const [mounted, setMounted] = useState(false);
  useEffect(() => {
    setMounted(true);
  }, []);
  const [records, setRecords] = useState<CreditNoteRecord[]>([]);
  const [loading, setLoading] = useState(false);
  const [issuingId, setIssuingId] = useState<number | null>(null);

  const [searchTerm, setSearchTerm] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [paging, setPaging] = useState({
    perPage: 10,
    currentPage: 1,
    totalRecords: 0,
    totalPages: 1,
  });

  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [isImportOpen, setIsImportOpen] = useState(false);
  const [viewingRecord, setViewingRecord] = useState<CreditNoteRecord | null>(null);
  const [applyingRecord, setApplyingRecord] = useState<CreditNoteRecord | null>(null);
  const loadRecords = useCallback(async () => {
    try {
      setLoading(true);
      const response = await getCreditNotes({
        number: searchTerm || undefined,
        status: statusFilter || undefined,
        page,
        perPage,
      });

      setRecords(response.records || []);
      setPaging(response.paging || { perPage, currentPage: page, totalRecords: 0, totalPages: 1 });
    } catch (error) {
      console.error('Error loading credit notes:', error);
    } finally {
      setLoading(false);
    }
  }, [page, perPage, searchTerm, statusFilter]);

  useEffect(() => {
    const timer = setTimeout(() => {
      loadRecords();
    }, 300);

    return () => clearTimeout(timer);
  }, [loadRecords]);

  useEffect(() => {
    setPage(1);
  }, [searchTerm, statusFilter, perPage]);

  const summary = useMemo(() => {
    return records.reduce(
      (acc, record) => {
        acc.total += 1;
        acc.value += Number(record.header.total || 0);
        const status = record.header.status?.toLowerCase();
        if (status === 'emitida' || status === 'issued') acc.issued += 1;
        if (status === 'borrador' || status === 'draft') acc.draft += 1;
        return acc;
      },
      { total: 0, issued: 0, draft: 0, value: 0 },
    );
  }, [records]);

  const openCreate = () => setIsCreateOpen(true);

  const handleIssue = async (record: CreditNoteRecord) => {
    if (!confirm(`¿Aprobar la nota de crédito ${record.header.number}?`)) return;

    try {
      setIssuingId(record.header.id);
      await issueCreditNote(record.header.id);
      setViewingRecord(null);
      await loadRecords();
    } catch (error) {
      console.error('Error issuing credit note:', error);
      alert(error instanceof Error ? error.message : 'No se pudo aprobar la nota de crédito');
    } finally {
      setIssuingId(null);
    }
  };

  const [voidingId, setVoidingId] = useState<number | null>(null);
  const [linkingRecord, setLinkingRecord] = useState<CreditNoteRecord | null>(null);
  const [applications, setApplications] = useState<CreditNoteApplication[]>([]);
  const [applicationsLoading, setApplicationsLoading] = useState(false);
  const [applicationsError, setApplicationsError] = useState<string | null>(null);
  const [voidingApplicationId, setVoidingApplicationId] = useState<number | null>(null);

  const loadApplications = useCallback(async (creditNoteId: number) => {
    try {
      setApplicationsLoading(true);
      setApplicationsError(null);
      setApplications(await getCreditNoteApplications(creditNoteId));
    } catch (error) {
      setApplications([]);
      setApplicationsError(error instanceof Error ? error.message : 'No se pudieron cargar las aplicaciones');
    } finally {
      setApplicationsLoading(false);
    }
  }, []);

  // Un borrador nunca tiene aplicaciones; para el resto se cargan al abrir el detalle.
  useEffect(() => {
    if (!viewingRecord || isDraftStatus(viewingRecord.header.status)) {
      setApplications([]);
      setApplicationsError(null);
      return;
    }
    void loadApplications(viewingRecord.header.id);
  }, [viewingRecord, loadApplications]);

  // El backend rechaza si la nota tiene aplicaciones activas o una devolución de caja activa,
  // o si su gestión de caja está cerrada; ese mensaje se muestra tal cual.
  const handleVoid = async (record: CreditNoteRecord) => {
    if (voidingId) return;
    const confirmed = confirm(
      `¿Anular la nota de crédito ${record.header.number}? Si tiene aplicaciones a facturas, ` +
        'primero debe anularlas. Esta acción no se puede deshacer.',
    );
    if (!confirmed) return;

    try {
      setVoidingId(record.header.id);
      const updated = await voidCreditNote(record.header.id);
      toast.success(`Nota de crédito ${record.header.number} anulada`);
      if (viewingRecord?.header.id === record.header.id) setViewingRecord(updated);
      await loadRecords();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo anular la nota de crédito');
    } finally {
      setVoidingId(null);
    }
  };

  const handleVoidApplication = async (application: CreditNoteApplication) => {
    if (voidingApplicationId) return;
    const confirmed = confirm(
      `¿Anular la aplicación de C$${Number(application.appliedAmountNio).toFixed(2)} a la factura ` +
        `${application.targetInvoiceDocument}? El monto vuelve al saldo de la nota y al pendiente de la factura.`,
    );
    if (!confirmed) return;

    try {
      setVoidingApplicationId(application.id);
      await voidCreditNoteApplication(application.id);
      toast.success('Aplicación anulada');
      await loadApplications(application.creditNoteId);
    } catch (error) {
      toast.error(error instanceof Error ? error.message : 'No se pudo anular la aplicación');
    } finally {
      setVoidingApplicationId(null);
    }
  };

  const totalPages = paging.totalPages || 1;
  const hasAnyFilter = !!searchTerm || !!statusFilter;

  return (
    <div className="flex-1 overflow-auto">
      <div className="max-w-7xl mx-auto p-6">
        <div className="mb-8 flex items-center justify-between gap-4 flex-wrap">
          <div>
            <div className="flex items-center gap-3 mb-2">
              <FileText size={32} className="text-primary" />
              <h2 className="text-foreground">Notas de Crédito</h2>
            </div>
            <p className="text-muted-foreground">Listado, creación e importación Excel de notas de crédito.</p>
          </div>

          <div className="flex items-center gap-2 flex-wrap">
            {mounted && can(PERMISSIONS.CREDIT_NOTE_CREATE) && (
              <MaterialButton variant="contained" color="primary" startIcon={<Plus size={18} />} onClick={openCreate}>
                Nueva Nota
              </MaterialButton>
            )}
            {mounted && can(PERMISSIONS.CREDIT_NOTE_CREATE) && (
              <MaterialButton variant="outlined" color="secondary" startIcon={<FileSpreadsheet size={18} />} onClick={() => setIsImportOpen(true)}>
                Importar Excel
              </MaterialButton>
            )}
          </div>
        </div>

        <details className="group bg-surface rounded elevation-2 p-6 mb-6 space-y-4" open>
          <summary className="flex cursor-pointer list-none items-center justify-between text-foreground [&::-webkit-details-marker]:hidden">
            <span>Filtros de búsqueda</span>
            <ChevronDown className="size-5 text-muted-foreground transition-transform duration-200 group-open:rotate-180" />
          </summary>
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4 mt-4">
            <div className="relative lg:col-span-2">
              <Search size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Buscar por numero o documento..."
                className="w-full pl-10 pr-4 py-3 bg-input-background border-b-2 border-border focus:border-primary rounded-t transition-colors outline-none"
              />
            </div>

            <div className="relative">
              <Filter size={20} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                className="w-full pl-10 pr-10 py-3 bg-input-background border-b-2 border-border focus:border-primary rounded-t transition-colors outline-none appearance-none"
              >
                <option value="">Todos los estados</option>
                <option value="borrador">Borrador</option>
                <option value="emitida">Emitida</option>
                <option value="anulada">Anulada</option>
              </select>
              <ChevronDown size={20} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground pointer-events-none" />
            </div>
          </div>

          <div className="flex items-center justify-between gap-4 text-sm text-muted-foreground flex-wrap">
            <div>{loading ? 'Cargando notas...' : `${paging.totalRecords} registro(s) encontrados`}</div>
            {hasAnyFilter && (
              <button
                type="button"
                className="text-primary hover:underline"
                onClick={() => {
                  setSearchTerm('');
                  setStatusFilter('');
                }}
              >
                Limpiar filtros
              </button>
            )}
          </div>
        </details>

        <div className="grid grid-cols-1 md:grid-cols-4 gap-4 mb-6">
          <div className="bg-surface rounded elevation-2 p-4">
            <p className="text-sm text-muted-foreground">Total notas</p>
            <p className="text-2xl text-foreground">{summary.total}</p>
          </div>
          <div className="bg-surface rounded elevation-2 p-4">
            <p className="text-sm text-muted-foreground">Emitidas</p>
            <p className="text-2xl text-foreground">{summary.issued}</p>
          </div>
          <div className="bg-surface rounded elevation-2 p-4">
            <p className="text-sm text-muted-foreground">Borradores</p>
            <p className="text-2xl text-foreground">{summary.draft}</p>
          </div>
          <div className="bg-surface rounded elevation-2 p-4">
            <p className="text-sm text-muted-foreground">Valor total</p>
            <p className="text-2xl text-foreground">C${summary.value.toFixed(2)}</p>
          </div>
        </div>

        <div className="bg-surface rounded elevation-2 overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead className="bg-muted border-b border-border">
                <tr>
                  <th className="px-6 py-4 text-left text-sm">Número</th>
                  <th className="px-6 py-4 text-left text-sm">Factura</th>
                  <th className="px-6 py-4 text-left text-sm">Fecha</th>
                  <th className="px-6 py-4 text-left text-sm">Estado</th>
                  <th className="px-6 py-4 text-right text-sm">Total</th>
                  <th className="px-6 py-4 text-right text-sm">Detalles</th>
                  <th className="px-6 py-4 text-right text-sm">Acciones</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {loading ? (
                  <TableSkeleton columns={7} />
                ) : records.length > 0 ? (
                  records.map((record) => (
                    <tr key={record.header.id} className="hover:bg-muted/30 transition-colors">
                      <td className="px-6 py-4 font-mono text-sm text-foreground">{record.header.number}</td>
                      <td className="px-6 py-4 text-sm text-foreground">{record.header.invoiceDocument || '-'}</td>
                      <td className="px-6 py-4 text-sm text-foreground">{new Date(record.header.startDate).toLocaleDateString()}</td>
                      <td className="px-6 py-4">
                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs ${getStatusBadgeClass(record.header.status)}`}>
                          {getStatusLabel(record.header.status)}
                        </span>
                      </td>
                      <td className="px-6 py-4 text-right font-mono text-foreground">C${Number(record.header.total).toFixed(2)}</td>
                      <td className="px-6 py-4 text-right text-foreground">{record.details.length}</td>
                      <td className="px-6 py-4">
                        <div className="flex justify-end gap-2">
                          <button
                            onClick={() => setViewingRecord(record)}
                            className="p-2 rounded-lg hover:bg-blue-100 text-blue-600"
                            title="Ver detalle"
                          >
                            <Eye size={18} />
                          </button>
                          {mounted && can(PERMISSIONS.CREDIT_NOTE_EDIT) && needsInvoiceLink(record) && (
                            <button
                              onClick={() => setLinkingRecord(record)}
                              className="p-2 rounded-lg hover:bg-amber-100 text-amber-600"
                              title="Relacionar con su factura (necesario para aprobarla)"
                            >
                              <Link2 size={18} />
                            </button>
                          )}
                          {mounted && can(PERMISSIONS.CREDIT_NOTE_ISSUE) && isDraftStatus(record.header.status) && !needsInvoiceLink(record) && (
                            <button
                              onClick={() => handleIssue(record)}
                              disabled={issuingId === record.header.id}
                              className="p-2 rounded-lg hover:bg-emerald-100 text-emerald-600 disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Aprobar nota de crédito"
                            >
                              <CheckCircle size={18} />
                            </button>
                          )}
                          {mounted && can(PERMISSIONS.CREDIT_NOTE_ISSUE) && isApplicableStatus(record.header.status) && (
                            <button
                              onClick={() => setApplyingRecord(record)}
                              className="p-2 rounded-lg hover:bg-green-100 text-green-600"
                              title="Aplicar a factura"
                            >
                              <CreditCard size={18} />
                            </button>
                          )}
                          {mounted && can(PERMISSIONS.CREDIT_NOTE_VOID) && !isVoidedStatus(record.header.status) && (
                            <button
                              onClick={() => void handleVoid(record)}
                              disabled={voidingId === record.header.id}
                              className="p-2 rounded-lg hover:bg-rose-100 text-rose-600 disabled:opacity-50 disabled:cursor-not-allowed"
                              title="Anular nota de crédito"
                            >
                              <Ban size={18} />
                            </button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))
                ) : (
                  <tr>
                    <td colSpan={7} className="px-6 py-12 text-center text-muted-foreground">
                      {hasAnyFilter ? 'No se encontraron notas con los filtros aplicados' : 'No hay notas de crédito registradas'}
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>

          <div className="flex items-center justify-between gap-4 px-6 py-4 border-t border-border flex-col md:flex-row">
            <div className="text-sm text-muted-foreground">
              Página <span className="font-medium text-foreground">{paging.currentPage}</span> de <span className="font-medium text-foreground">{totalPages}</span>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                disabled={page === 1}
                className="h-10 px-4 rounded-lg border border-border flex items-center gap-2 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Anterior
              </button>
              <button
                onClick={() => setPage((prev) => Math.min(totalPages, prev + 1))}
                disabled={page === totalPages}
                className="h-10 px-4 rounded-lg border border-border flex items-center gap-2 hover:bg-muted disabled:opacity-50 disabled:cursor-not-allowed"
              >
                Siguiente
              </button>
            </div>
          </div>
        </div>
      </div>

      {viewingRecord && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 p-4">
          <div className="bg-surface rounded-lg elevation-4 max-w-5xl w-full max-h-[90vh] overflow-y-auto">
            <div className="p-6">
              <div className="flex items-center justify-between mb-6">
                <div>
                  <h3 className="text-foreground">Nota de Crédito {viewingRecord.header.number}</h3>
                  <p className="text-sm text-muted-foreground">
                    {viewingRecord.header.invoiceDocument
                      ? `Factura ${viewingRecord.header.invoiceDocument}`
                      : 'Sin factura relacionada: relaciónela para poder aprobarla'}
                  </p>
                </div>
                <button onClick={() => setViewingRecord(null)} className="text-muted-foreground hover:text-foreground transition-colors">
                  <X size={24} />
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
                <div className="bg-muted/30 rounded p-4 space-y-2">
                  <div className="flex justify-between"><span className="text-muted-foreground">Estado</span><span>{getStatusLabel(viewingRecord.header.status)}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Fecha</span><span>{new Date(viewingRecord.header.startDate).toLocaleString()}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Emitida por</span><span>{viewingRecord.header.issuedBy || 'N/D'}</span></div>
                </div>
                <div className="bg-muted/30 rounded p-4 space-y-2">
                  <div className="flex justify-between"><span className="text-muted-foreground">Caja</span><span>{viewingRecord.header.cashRegisterName || 'N/D'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Codigo caja</span><span>{viewingRecord.header.cashRegisterCode || 'N/D'}</span></div>
                  <div className="flex justify-between"><span className="text-muted-foreground">Total</span><span>C${Number(viewingRecord.header.total).toFixed(2)}</span></div>
                </div>
              </div>

              <div className="overflow-x-auto mb-6">
                <table className="w-full min-w-[900px]">
                  <thead className="bg-muted border-b border-border">
                    <tr>
                      <th className="px-4 py-3 text-left text-sm">Articulo</th>
                      <th className="px-4 py-3 text-right text-sm">Cantidad</th>
                      <th className="px-4 py-3 text-right text-sm">Precio</th>
                      <th className="px-4 py-3 text-right text-sm">Impuesto 1</th>
                      <th className="px-4 py-3 text-right text-sm">Impuesto 2</th>
                      <th className="px-4 py-3 text-right text-sm">Total</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {viewingRecord.details.map((detail) => (
                      <tr key={detail.id}>
                        <td className="px-4 py-3">{detail.article}</td>
                        <td className="px-4 py-3 text-right">{detail.quantity}</td>
                        <td className="px-4 py-3 text-right">C${Number(detail.price).toFixed(2)}</td>
                        <td className="px-4 py-3 text-right">C${Number(detail.tax1).toFixed(2)}</td>
                        <td className="px-4 py-3 text-right">C${Number(detail.tax2).toFixed(2)}</td>
                        <td className="px-4 py-3 text-right">C${Number(detail.total).toFixed(2)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {!isDraftStatus(viewingRecord.header.status) && (
                <div className="mb-6">
                  <h4 className="mb-3 text-sm font-medium text-foreground">Aplicaciones a facturas</h4>
                  {applicationsLoading ? (
                    <p className="text-sm text-muted-foreground">Cargando aplicaciones...</p>
                  ) : applicationsError ? (
                    <p className="text-sm text-rose-600">{applicationsError}</p>
                  ) : applications.length === 0 ? (
                    <p className="text-sm text-muted-foreground">La nota no tiene aplicaciones.</p>
                  ) : (
                    <div className="overflow-x-auto rounded border border-border">
                      <table className="w-full min-w-[700px] text-sm">
                        <thead className="bg-muted border-b border-border">
                          <tr>
                            <th className="px-4 py-2 text-left">Factura</th>
                            <th className="px-4 py-2 text-left">Fecha</th>
                            <th className="px-4 py-2 text-left">Gestión</th>
                            <th className="px-4 py-2 text-right">Monto</th>
                            <th className="px-4 py-2 text-left">Estado</th>
                            <th className="px-4 py-2 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-border">
                          {applications.map((application) => (
                            <tr key={application.id} className={isActiveApplication(application) ? '' : 'opacity-60'}>
                              <td className="px-4 py-2">{application.targetInvoiceDocument}</td>
                              <td className="px-4 py-2">{new Date(application.createdAt).toLocaleString()}</td>
                              <td className="px-4 py-2">#{application.cashManagementId}</td>
                              <td className="px-4 py-2 text-right">C${Number(application.appliedAmountNio).toFixed(2)}</td>
                              <td className="px-4 py-2">
                                {isActiveApplication(application)
                                  ? 'Activa'
                                  : `Anulada${application.voidedBy ? ` · ${application.voidedBy}` : ''}`}
                              </td>
                              <td className="px-4 py-2 text-right">
                                {mounted && can(PERMISSIONS.CREDIT_NOTE_VOID) && isActiveApplication(application) && (
                                  <button
                                    onClick={() => void handleVoidApplication(application)}
                                    disabled={voidingApplicationId === application.id}
                                    className="inline-flex items-center gap-1 rounded-lg border border-rose-200 px-2 py-1 text-xs text-rose-700 hover:bg-rose-50 disabled:opacity-50"
                                  >
                                    <Ban size={14} />
                                    {voidingApplicationId === application.id ? 'Anulando...' : 'Anular'}
                                  </button>
                                )}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              <div className="flex justify-end gap-3">
                <MaterialButton variant="outlined" color="secondary" onClick={() => setViewingRecord(null)}>
                  Cerrar
                </MaterialButton>
                {mounted && can(PERMISSIONS.CREDIT_NOTE_VOID) && !isVoidedStatus(viewingRecord.header.status) && (
                  <MaterialButton
                    variant="outlined"
                    color="secondary"
                    startIcon={<Ban size={18} />}
                    disabled={voidingId === viewingRecord.header.id}
                    onClick={() => void handleVoid(viewingRecord)}
                  >
                    Anular nota
                  </MaterialButton>
                )}
                {mounted && can(PERMISSIONS.CREDIT_NOTE_EDIT) && needsInvoiceLink(viewingRecord) && (
                  <MaterialButton
                    variant="contained"
                    color="primary"
                    startIcon={<Link2 size={18} />}
                    onClick={() => setLinkingRecord(viewingRecord)}
                  >
                    Relacionar factura
                  </MaterialButton>
                )}
                {mounted && can(PERMISSIONS.CREDIT_NOTE_ISSUE) && isDraftStatus(viewingRecord.header.status) && !needsInvoiceLink(viewingRecord) && (
                  <MaterialButton
                    variant="contained"
                    color="primary"
                    startIcon={<CheckCircle size={18} />}
                    disabled={issuingId === viewingRecord.header.id}
                    onClick={() => handleIssue(viewingRecord)}
                  >
                    Aprobar
                  </MaterialButton>
                )}
                {mounted && can(PERMISSIONS.CREDIT_NOTE_ISSUE) && isApplicableStatus(viewingRecord.header.status) && (
                  <MaterialButton
                    variant="contained"
                    color="primary"
                    startIcon={<CreditCard size={18} />}
                    onClick={() => {
                      setApplyingRecord(viewingRecord);
                      setViewingRecord(null);
                    }}
                  >
                    Aplicar a factura
                  </MaterialButton>
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      <CrearNotaCreditoModal
        open={isCreateOpen}
        onClose={() => setIsCreateOpen(false)}
        onCreated={() => {
          setIsCreateOpen(false);
          void loadRecords();
        }}
      />

      <ImportarFactura
        open={isImportOpen}
        onClose={() => {
          setIsImportOpen(false);
          void loadRecords();
        }}
      />

      <AplicarNotaCreditoModal
        creditNote={applyingRecord}
        onClose={() => setApplyingRecord(null)}
        onApplied={loadRecords}
      />

      <RelacionarFacturaModal
        creditNote={linkingRecord}
        onClose={() => setLinkingRecord(null)}
        onLinked={(updated) => {
          setLinkingRecord(null);
          if (viewingRecord?.header.id === updated.header.id) setViewingRecord(updated);
          void loadRecords();
        }}
      />
    </div>
  );
}
