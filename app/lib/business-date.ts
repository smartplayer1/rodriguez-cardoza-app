// Fecha "de hoy" del negocio (Nicaragua) en formato yyyy-MM-dd. Se usa igual en el servidor
// (que puede correr en UTC) y en el navegador, para que el filtro por defecto sea el mismo día.
export const BUSINESS_TIME_ZONE = 'America/Managua';

export const businessToday = (date: Date = new Date()) =>
  new Intl.DateTimeFormat('en-CA', {
    timeZone: BUSINESS_TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(date);
