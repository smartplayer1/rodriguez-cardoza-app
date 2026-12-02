import * as XLSX from 'xlsx';

import { EarnedRewardRecord } from '@/app/type/reward';
import { formatUtcDate, windowState } from './delivery-window';

const deliveryLabel = (reward: EarnedRewardRecord) => {
  if (reward.deliveredAt) return 'Entregado';
  const state = windowState(reward);
  return state === 'expired' ? 'Vencido sin entregar' : state === 'not-started' ? 'Pendiente (retiro aún no inicia)' : 'Pendiente';
};

export const exportDeliveries = (records: EarnedRewardRecord[], filterLabel: string) => {
  const rows = records.map((reward) => ({
    'Código Cliente': reward.clientCode,
    Cliente: reward.clientName ?? '',
    Regla: reward.incentiveRuleName,
    Factura: reward.sourceInvoiceDocument,
    'Fecha Factura': formatUtcDate(reward.sourceInvoiceIssuedAt),
    'Código Artículo': reward.articleCode ?? '',
    Artículo: reward.article?.articleName ?? reward.rewardType,
    Cantidad: reward.quantity,
    'Inicio Retiro': formatUtcDate(reward.withdrawalStartDate),
    'Fin Retiro': formatUtcDate(reward.withdrawalDeadline),
    Estado: deliveryLabel(reward),
    'Fecha Entrega': reward.deliveredAt ? new Date(reward.deliveredAt).toLocaleString('es-NI') : '',
    'Entregado Por': reward.deliveredBy ?? '',
    Nota: reward.deliveryNote ?? '',
  }));

  const sheet = XLSX.utils.json_to_sheet(rows);
  const book = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(book, sheet, 'Entregas');
  const stamp = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(book, `entregas-premios-${filterLabel.toLowerCase().replace(/\s+/g, '-')}-${stamp}.xlsx`);
};
