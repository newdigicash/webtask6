import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { HomeComponent } from './home.component';

describe('HomeComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      imports: [HomeComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('valida la sesión al iniciar y muestra nombre, rol legible y botón cerrar sesión', () => {
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    expect(req.request.method).toBe('GET');
    req.flush({ estado: 'activa', nombre: 'Administrador', rol: 'A' });
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('Administrador');
    expect(texto).toContain('Administrador');
    expect(texto).toContain('Cerrar sesión');
  });

  it('cierra sesión al pulsar el botón correspondiente', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(HomeComponent);
    fixture.detectChanges();

    const validarReq = httpMock.expectOne('http://localhost:5080/api/Usuario/validar-sesion');
    validarReq.flush({ estado: 'activa', nombre: 'Administrador', rol: 'A' });
    fixture.detectChanges();

    const logoutBtn = fixture.nativeElement.querySelector('.btn-logout') as HTMLButtonElement;
    logoutBtn.click();
    fixture.detectChanges();

    const logoutReq = httpMock.expectOne('http://localhost:5080/api/Usuario/logout');
    expect(logoutReq.request.method).toBe('POST');
    logoutReq.flush({ estado: 'cerrada' });

    expect(navigateSpy).toHaveBeenCalledWith(['/login']);
  });
});
