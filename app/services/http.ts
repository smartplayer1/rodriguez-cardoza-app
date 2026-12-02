export type ServiceRequestContext = {
  baseUrl?: string;
  cookieHeader?: string;
};

const localBaseUrl = process.env.NEXT_PUBLIC_URL_LOCAL?.replace(/\/$/, '');

export const resolveServiceUrl = (path: string, context?: ServiceRequestContext) => {
  const cleanPath = path.startsWith('/') ? path : `/${path}`;
  // En el navegador siempre se usa la ruta relativa (mismo origen): forzar NEXT_PUBLIC_URL_LOCAL
  // rompe el login con "Failed to fetch" cuando la app se abre desde otro origen (127.0.0.1, IP de
  // la red, otro puerto). La URL absoluta sólo hace falta en el servidor.
  const serverBase = typeof window === 'undefined' ? localBaseUrl : '';
  const baseUrl = (context?.baseUrl || serverBase || '').replace(/\/$/, '');

  return baseUrl ? `${baseUrl}${cleanPath}` : cleanPath;
};

export const createJsonHeaders = (cookieHeader?: string): HeadersInit => {
  const headers: HeadersInit = {
    'Content-Type': 'application/json',
  };

  if (cookieHeader) {
    headers.Cookie = cookieHeader;
  }

  return headers;
};