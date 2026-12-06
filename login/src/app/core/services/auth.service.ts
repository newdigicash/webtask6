import { HttpClient, HttpErrorResponse } from '@angular/common/http';
import { Injectable, computed, inject, signal } from '@angular/core';
import { Router } from '@angular/router';
import { Observable, catchError, finalize, map, of, tap, throwError } from 'rxjs';
import {
  CodigoRol,
  EtiquetaRol,
  LoginRequest,
  SesionResponse,
  UsuarioSesion,
} from '../models/auth.models';

const STORAGE_NOMBRE_KEY = 'auth_nombre';
const STORAGE_ROL_KEY = 'auth_rol';
const XSRF_STORAGE_KEY = 'xsrf_rtk';
const API_BASE_URL = 'http://localhost:5080/api/Usuario';

@Injectable({
  providedIn: 'root',
})
export class AuthService {
  private readonly http = inject(HttpClient);
  private readonly router = inject(Router);

  private readonly _usuario = signal<UsuarioSesion | null>(this.leerSesionInicial());
  private readonly _cargando = signal<boolean>(false);
  private readonly _validandoSesion = signal<boolean>(false);
  private readonly _errorMensaje = signal<string | null>(null);
  private readonly _sesionCaducada = signal<boolean>(false);

  readonly usuario = this._usuario.asReadonly();
  readonly cargando = this._cargando.asReadonly();
  readonly validandoSesion = this._validandoSesion.asReadonly();
  readonly errorMensaje = this._errorMensaje.asReadonly();
  readonly sesionCaducada = this._sesionCaducada.asReadonly();

  readonly estaAutenticado = computed(() => this._usuario() !== null);
  readonly nombreUsuario = computed(() => this._usuario()?.nombre ?? '');
  readonly rolCodigo = computed<CodigoRol | null>(() => this._usuario()?.rol ?? null);
  readonly rolEtiqueta = computed<EtiquetaRol | ''>(() => this._usuario()?.rolEtiqueta ?? '');
  readonly esAdministrador = computed(() => this._usuario()?.rol === 'A');

  formatearRol(rol: string): EtiquetaRol | null {
    const normalizado = rol.trim().toUpperCase();
    if (normalizado === 'A') {
      return 'Administrador';
    }
    if (normalizado === 'R') {
      return 'Registrado';
    }
    return null;
  }

  limpiarError(): void {
    this._errorMensaje.set(null);
  }

  login(credenciales: LoginRequest): Observable<UsuarioSesion> {
    this._cargando.set(true);
    this._errorMensaje.set(null);
    this._sesionCaducada.set(false);

    return this.http
      .post<SesionResponse>(`${API_BASE_URL}/login`, credenciales, {
        withCredentials: true,
      })
      .pipe(
        map((res) => this.guardarSesionDesdeRespuesta(res, "1")),
        catchError((error: HttpErrorResponse) => {
          this.limpiarEstadoLocal();
          const mensaje = this.obtenerMensajeLogin(error);
          this._errorMensaje.set(mensaje);
          return throwError(() => error);
        }),
        finalize(() => this._cargando.set(false))
      );
  }

  validarSesion(redirigirSiCaduca = false): Observable<boolean> {
    this._validandoSesion.set(true);

    return this.http
      .get<SesionResponse>(`${API_BASE_URL}/validar-sesion`, {
        withCredentials: true,
      })
      .pipe(
        map((res) => {
          this.guardarSesionDesdeRespuesta(res, "");
          this._sesionCaducada.set(false);
          return true;
        }),
        catchError((error: HttpErrorResponse) => {
          this.limpiarEstadoLocal();
          if (error.status === 401) {
            this._sesionCaducada.set(true);
            this._errorMensaje.set('La sesión ha caducado. Inicie sesión nuevamente.');
            if (redirigirSiCaduca) {
              void this.router.navigate(['/login']);
            }
          }
          return of(false);
        }),
        finalize(() => this._validandoSesion.set(false))
      );
  }

  logout(): void {
    this._cargando.set(true);
    this._errorMensaje.set(null);

    this.http
      .post(`${API_BASE_URL}/logout`, {}, { withCredentials: true })
      .pipe(
        catchError(() => of(null)),
        finalize(() => {
          this.limpiarEstadoLocal();
          this._sesionCaducada.set(false);
          this._cargando.set(false);
          void this.router.navigate(['/login']);
        })
      )
      .subscribe();
  }

  private guardarSesionDesdeRespuesta(res: SesionResponse, opcion: string): UsuarioSesion {
    const rolNormalizado = (res.rol?.trim().toUpperCase() ?? '') as CodigoRol;
    const etiqueta = this.formatearRol(rolNormalizado) ?? 'Registrado';

    const sesion: UsuarioSesion = {
      nombre: res.nombre,
      rol: rolNormalizado,
      rolEtiqueta: etiqueta,
    };

    localStorage.setItem(STORAGE_NOMBRE_KEY, sesion.nombre);
    localStorage.setItem(STORAGE_ROL_KEY, sesion.rol);
    if (opcion == "1"){
    sessionStorage.setItem(XSRF_STORAGE_KEY, res.xsrfToken);
    }
    this._usuario.set(sesion);

    return sesion;
  }

  private limpiarEstadoLocal(): void {
    localStorage.removeItem(STORAGE_NOMBRE_KEY);
    localStorage.removeItem(STORAGE_ROL_KEY);
    sessionStorage.removeItem(XSRF_STORAGE_KEY);
    this._usuario.set(null);
  }

  private leerSesionInicial(): UsuarioSesion | null {
    const nombre = localStorage.getItem(STORAGE_NOMBRE_KEY);
    const rolRaw = localStorage.getItem(STORAGE_ROL_KEY);

    if (!nombre || !rolRaw) {
      return null;
    }

    const etiqueta = this.formatearRol(rolRaw);
    const rolCodigo = rolRaw.trim().toUpperCase() as CodigoRol;

    if (!etiqueta || (rolCodigo !== 'A' && rolCodigo !== 'R')) {
      return null;
    }

    return {
      nombre,
      rol: rolCodigo,
      rolEtiqueta: etiqueta,
    };
  }

  private obtenerMensajeLogin(error: HttpErrorResponse): string {
    if (error.status === 401) {
      const servidorMensaje =
        typeof error.error === 'object' && error.error?.mensaje
          ? String(error.error.mensaje)
          : null;
      return servidorMensaje || 'Usuario o contraseña incorrectos.';
    }

    if (error.status === 400) {
      return 'Complete correctamente los datos de inicio de sesión.';
    }

    if (error.status === 0) {
      return 'No se pudo conectar con el servidor. Intente de nuevo.';
    }

    return 'Ocurrió un error al iniciar sesión. Inténtelo nuevamente.';
  }
}
