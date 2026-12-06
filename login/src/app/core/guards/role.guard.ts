import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { CodigoRol } from '../models/auth.models';
import { AuthService } from '../services/auth.service';

export const roleGuard = (rolesPermitidos: CodigoRol[]): CanActivateFn => {
  return () => {
    const authService = inject(AuthService);
    const router = inject(Router);

    return authService.validarSesion(false).pipe(
      map((valida) => {
        if (!valida) {
          return router.createUrlTree(['/login']);
        }

        const rolActual = authService.rolCodigo();
        if (rolActual && rolesPermitidos.includes(rolActual)) {
          return true;
        }

        return router.createUrlTree(['/home']);
      })
    );
  };
};
