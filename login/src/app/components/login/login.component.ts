import { Component, OnInit, inject } from '@angular/core';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router } from '@angular/router';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-login',
  imports: [ReactiveFormsModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css',
})
export class LoginComponent implements OnInit {
  private readonly fb = inject(FormBuilder);
  private readonly router = inject(Router);
  readonly authService = inject(AuthService);

  readonly loginForm = this.fb.nonNullable.group({
    usuario: ['', [Validators.required, Validators.maxLength(50)]],
    password: ['', [Validators.required]],
  });

  get usuarioControl() {
    return this.loginForm.controls.usuario;
  }

  get passwordControl() {
    return this.loginForm.controls.password;
  }

  ngOnInit(): void {
    // Si existe sesión previa en localStorage al recargar /login, verifica con el backend.
    if (this.authService.estaAutenticado()) {
      this.authService.validarSesion(false).subscribe((valida) => {
        if (valida) {
          void this.router.navigate(['/home']);
        }
      });
    }
  }

  onSubmit(): void {
    this.authService.limpiarError();

    if (this.loginForm.invalid) {
      this.loginForm.markAllAsTouched();
      return;
    }

    if (this.authService.cargando()) {
      return;
    }

    const credenciales = this.loginForm.getRawValue();

    this.authService.login(credenciales).subscribe({
      next: () => {
        this.loginForm.controls.password.reset('');
        void this.router.navigate(['/home']);
      },
      error: () => {
        // El mensaje y el estado de error esta gestionan en AuthService con signals.
      },
    });
  }
}
