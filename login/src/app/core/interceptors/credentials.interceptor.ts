import { HttpInterceptorFn } from '@angular/common/http';

const API_HOST_PREFIX = 'http://localhost:5080';
const XSRF_COOKIE_NAME = 'XSRF-TOKEN';
const XSRF_HEADER_NAME = 'X-XSRF-TOKEN';
const XSRF_STORAGE_KEY = 'xsrf_rtk';

function leerCookieXsrf(): string | null {
  if (typeof document === 'undefined' || !document.cookie) {
    return null;
  }

  const partes = document.cookie.split(';');
  for (const parte of partes) {
    const [nombre, ...valorResto] = parte.trim().split('=');
    if (nombre === XSRF_COOKIE_NAME) {
      return decodeURIComponent(valorResto.join('='));
    }
  }

  return null;
}

function leerXsrfStorage(): string | null {
  if (typeof sessionStorage === 'undefined') {
    return null;
  }
  return sessionStorage.getItem(XSRF_STORAGE_KEY);
}

export const credentialsInterceptor: HttpInterceptorFn = (req, next) => {
  const esPeticionApi = req.url.startsWith(API_HOST_PREFIX) || req.url.startsWith('/api/');

  if (!esPeticionApi) {
    return next(req);
  }

  const esMetodoMutacion = !['GET', 'HEAD', 'OPTIONS'].includes(req.method.toUpperCase());
  const tokenXsrf = esMetodoMutacion ? leerXsrfStorage() : null;

  const headersActualizados =
    tokenXsrf && !req.headers.has(XSRF_HEADER_NAME)
      ? req.headers.set(XSRF_HEADER_NAME, tokenXsrf)
      : req.headers;

  const clonada = req.clone({
    withCredentials: true,
    headers: headersActualizados,
  });

  return next(clonada);
};
