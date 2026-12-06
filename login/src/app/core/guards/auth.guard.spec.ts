import { HttpClient, provideHttpClient, withInterceptors } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRouteSnapshot, RouterStateSnapshot, UrlTree, provideRouter } from '@angular/router';
import { firstValueFrom, isObservable, of } from 'rxjs';
import { describe, expect, it } from 'vitest';
import { credentialsInterceptor } from '../interceptors/credentials.interceptor';
import { authGuard } from './auth.guard';

describe('authGuard y credentialsInterceptor', () => {
  it('permite el acceso cuando validar-sesion responde 200 y adjunta withCredentials', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([credentialsInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    const guardPromise = isObservable(result) ? firstValueFrom(result) : of(result).toPromise();

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ estado: 'activa', nombre: 'Ana López', rol: 'A' });

    expect(await guardPromise).toBe(true);
    httpMock.verify();
  });

  it('devuelve UrlTree hacia /login cuando validar-sesion responde 401', async () => {
    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(withInterceptors([credentialsInterceptor])),
        provideHttpClientTesting(),
      ],
    });

    const httpMock = TestBed.inject(HttpTestingController);
    const result = TestBed.runInInjectionContext(() =>
      authGuard({} as ActivatedRouteSnapshot, {} as RouterStateSnapshot)
    );

    const guardPromise = isObservable(result) ? firstValueFrom(result) : of(result).toPromise();

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    req.flush({ estado: 'caducada' }, { status: 401, statusText: 'Unauthorized' });

    const resolved = await guardPromise;
    expect(resolved).toBeInstanceOf(UrlTree);
    expect((resolved as UrlTree).toString()).toBe('/login');
    httpMock.verify();
  });

  it('verifica que HttpClient funcione en el contexto de prueba', () => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    expect(TestBed.inject(HttpClient)).toBeDefined();
  });
});
