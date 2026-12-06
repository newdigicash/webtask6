import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { provideHttpClient } from '@angular/common/http';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AuthService } from './auth.service';

describe('AuthService', () => {
  let service: AuthService;
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        AuthService,
      ],
    });

    service = TestBed.inject(AuthService);
    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('inicia sesión, guarda nombre y rol en signals y localStorage, y mapea rol A a Administrador', () => {
    let sesionRecibida: unknown;

    service.login({ usuario: 'admin01', password: 'pass1234' }).subscribe((res) => {
      sesionRecibida = res;
    });

    expect(service.cargando()).toBe(true);

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/login');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ estado: 'autenticado', nombre: 'Administrador', rol: 'A' });

    expect(sesionRecibida).toEqual({
      nombre: 'Administrador',
      rol: 'A',
      rolEtiqueta: 'Administrador',
    });
    expect(service.estaAutenticado()).toBe(true);
    expect(service.nombreUsuario()).toBe('Administrador');
    expect(service.rolCodigo()).toBe('A');
    expect(service.rolEtiqueta()).toBe('Administrador');
    expect(service.esAdministrador()).toBe(true);
    expect(service.cargando()).toBe(false);
    expect(localStorage.getItem('auth_nombre')).toBe('Administrador');
    expect(localStorage.getItem('auth_rol')).toBe('A');
  });

  it('maneja credenciales inválidas (401) limpiando estado y exponiendo errorMensaje', () => {
    let errorCapturado = false;

    service.login({ usuario: 'admin01', password: 'otrapas' }).subscribe({
      next: () => {},
      error: () => {
        errorCapturado = true;
      },
    });

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/login');
    req.flush(
      { estado: 'invalido', mensaje: 'Credenciales incorrectas.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(errorCapturado).toBe(true);
    expect(service.estaAutenticado()).toBe(false);
    expect(service.errorMensaje()).toBe('Credenciales incorrectas.');
    expect(localStorage.getItem('auth_nombre')).toBeNull();
    expect(localStorage.getItem('auth_rol')).toBeNull();
  });

  it('valida sesión activa en el backend y sincroniza rol R como Registrado', () => {
    let esValida = false;

    service.validarSesion().subscribe((val) => {
      esValida = val;
    });

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    expect(req.request.method).toBe('GET');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ estado: 'activa', nombre: 'Luis Pérez', rol: 'R' });

    expect(esValida).toBe(true);
    expect(service.nombreUsuario()).toBe('Luis Pérez');
    expect(service.rolEtiqueta()).toBe('Registrado');
    expect(service.sesionCaducada()).toBe(false);
  });

  it('marca sesionCaducada y redirige a /login cuando validar-sesion responde 401', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    localStorage.setItem('auth_nombre', 'Administrador');
    localStorage.setItem('auth_rol', 'A');

    let esValida = true;
    service.validarSesion(true).subscribe((val) => {
      esValida = val;
    });

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    req.flush(
      { estado: 'caducada', mensaje: 'La sesión ha caducado.' },
      { status: 401, statusText: 'Unauthorized' }
    );

    expect(esValida).toBe(false);
    expect(service.estaAutenticado()).toBe(false);
    expect(service.sesionCaducada()).toBe(true);
    expect(localStorage.getItem('auth_nombre')).toBeNull();
    expect(localStorage.getItem('auth_rol')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });

  it('ejecuta logout limpiando localStorage y navegando a /login', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    localStorage.setItem('auth_nombre', 'Administrador');
    localStorage.setItem('auth_rol', 'A');

    service.logout();

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/logout');
    expect(req.request.method).toBe('POST');
    expect(req.request.withCredentials).toBe(true);
    req.flush({ estado: 'cerrada', mensaje: 'Sesión cerrada.' });

    expect(service.estaAutenticado()).toBe(false);
    expect(localStorage.getItem('auth_nombre')).toBeNull();
    expect(localStorage.getItem('auth_rol')).toBeNull();
    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
