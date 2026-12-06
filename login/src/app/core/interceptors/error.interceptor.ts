import { HttpErrorResponse, HttpInterceptorFn } from '@angular/common/http';
import { inject } from '@angular/core';
import { Router } from '@angular/router';
import { catchError, retry, throwError, timer } from 'rxjs';
import { AuthService } from '../services/auth.service';

const METODOS_ACEPTADOS = new Set(['GET', 'HEAD', 'OPTIONS']);

function extraerMensajeServidor(error: HttpErrorResponse): string | null {
  if (typeof error.error === 'object' && error.error !== null) {
    if ('mensaje' in error.error && typeof error.error.mensaje === 'string') {
      return error.error.mensaje;
    }
    if ('message' in error.error && typeof error.error.message === 'string') {
      return error.error.message;
    }
  }
  return null;
}

export const errorInterceptor: HttpInterceptorFn = (req, next) => {
  const router = inject(Router);
  const authService = inject(AuthService);

  const esLogin = req.url.includes('/login');
  const esLogout = req.url.includes('/logout');
  const puedeReintentar = METODOS_ACEPTADOS.has(req.method.toUpperCase()) && !req.url.includes('/validar-sesion');

  return next(req).pipe(
    retry({
      count: puedeReintentar ? 1 : 0,
      delay: (error: HttpErrorResponse) => {
        if (error.status === 0 || error.status >= 500) {
          return timer(400);
        }
        return throwError(() => error);
      },
    }),
    catchError((error: HttpErrorResponse) => {
      const mensajeServidor = extraerMensajeServidor(error);

      if (error.status === 401 && !esLogin && !esLogout) {
        authService.logout();
        if (router.url !== '/login') {
          void router.navigate(['/login']);
        }
      }

      if (error.status === 403) {
        console.warn(mensajeServidor ?? 'Acceso denegado (403): permisos insuficientes.');
      }

      if (error.status === 400) {
        console.warn(mensajeServidor ?? 'Petición inválida (400).');
      }

      return throwError(() => error);
    })
  );
};
