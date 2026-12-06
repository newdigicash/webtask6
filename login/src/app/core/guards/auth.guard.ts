import { inject } from '@angular/core';
import { CanActivateFn, Router } from '@angular/router';
import { map } from 'rxjs';
import { AuthService } from '../services/auth.service';

export const authGuard: CanActivateFn = () => {
  const authService = inject(AuthService);
  const router = inject(Router);

  return authService.validarSesion(false).pipe(
    map((valida) => {
      if (valida) {
        return true;
      }
      return router.createUrlTree(['/login']);
    })
  );
};
