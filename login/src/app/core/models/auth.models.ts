export type CodigoRol = 'A' | 'R';

export type EtiquetaRol = 'Administrador' | 'Registrado';

export interface LoginRequest {
  usuario: string;
  password: string;
}

export interface SesionResponse {
  estado?: string;
  nombre: string;
  rol: CodigoRol;
  xsrfToken: string;
}

export interface UsuarioSesion {
  nombre: string;
  rol: CodigoRol;
  rolEtiqueta: EtiquetaRol;
}
