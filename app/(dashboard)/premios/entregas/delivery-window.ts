import { EarnedRewardRecord } from '@/app/type/reward';

// Las fechas de la ventana de retiro se guardan como medianoche UTC del día elegido; se comparan y
// muestran por su parte de fecha UTC para no correr un día por la zona horaria (igual que el backend).
export const utcDay = (value?: string | null) => (value ? value.slice(0, 10) : '');

export const formatUtcDate = (value?: string | null) => {
  const day = utcDay(value);
  if (!day) return '-';
  const [year, month, date] = day.split('-');
  return `${date}/${month}/${year}`;
};

export const todayLocal = () => {
  const now = new Date();
  return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}-${String(now.getDate()).padStart(2, '0')}`;
};

export type WindowState = 'open' | 'expired' | 'not-started';

// Situación de un día (yyyy-mm-dd) respecto a la ventana de retiro de la regla.
export const windowState = (reward: EarnedRewardRecord, day: string = todayLocal()): WindowState => {
  const start = utcDay(reward.withdrawalStartDate);
  const deadline = utcDay(reward.withdrawalDeadline);
  if (deadline && day > deadline) return 'expired';
  if (start && day < start) return 'not-started';
  return 'open';
};
