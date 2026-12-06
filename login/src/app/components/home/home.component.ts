import { Component, OnInit, inject } from '@angular/core';
import { AuthService } from '../../core/services/auth.service';

@Component({
  selector: 'app-home',
  templateUrl: './home.component.html',
  styleUrl: './home.component.css',
})
export class HomeComponent implements OnInit {
  readonly authService = inject(AuthService);

  ngOnInit(): void {
    // Valida la sesión en el backend
    this.authService.validarSesion(true).subscribe();
  }

  cerrarSesion(): void {
    this.authService.logout();
  }
}
