import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter } from '@angular/router';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { LoginComponent } from './login.component';

describe('LoginComponent', () => {
  let httpMock: HttpTestingController;
  let router: Router;

  beforeEach(() => {
    localStorage.clear();
    vi.clearAllMocks();

    TestBed.configureTestingModule({
      imports: [LoginComponent],
      providers: [provideRouter([]), provideHttpClient(), provideHttpClientTesting()],
    });

    httpMock = TestBed.inject(HttpTestingController);
    router = TestBed.inject(Router);
  });

  afterEach(() => {
    httpMock.verify();
  });

  it('muestra errores de validación si se envía vacío y no realiza petición HTTP', () => {
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const form = fixture.nativeElement.querySelector('form') as HTMLFormElement;
    form.dispatchEvent(new Event('submit'));
    fixture.detectChanges();

    const texto = fixture.nativeElement.textContent as string;
    expect(texto).toContain('El campo usuario es obligatorio.');
    expect(texto).toContain('La contraseña es obligatoria.');
    httpMock.expectNone('http://localhost:5080/api/Usuario/login');
  });

  it('envía credenciales válidas, deshabilita submit durante carga y navega a /home', () => {
    const navigateSpy = vi.spyOn(router, 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(LoginComponent);
    fixture.detectChanges();

    const usuarioInput = fixture.nativeElement.querySelector('#usuario') as HTMLInputElement;
    const passwordInput = fixture.nativeElement.querySelector('#password') as HTMLInputElement;
    const submitBtn = fixture.nativeElement.querySelector('button[type="submit"]') as HTMLButtonElement;

    usuarioInput.value = 'admin01';
    usuarioInput.dispatchEvent(new Event('input'));
    passwordInput.value = 'pass1234';
    passwordInput.dispatchEvent(new Event('input'));
    fixture.detectChanges();

    expect(submitBtn.disabled).toBe(false);

    submitBtn.click();
    fixture.detectChanges();
    expect(submitBtn.disabled).toBe(true);

    const req = httpMock.expectOne('http://localhost:5080/api/Usuario/login');
    expect(req.request.body).toEqual({ usuario: 'admin01', password: 'pass1234' });
    req.flush({ estado: 'autenticado', nombre: 'Administrador', rol: 'A' });
    fixture.detectChanges();

    expect(navigateSpy).toHaveBeenCalledWith(['/home']);
  });
});
