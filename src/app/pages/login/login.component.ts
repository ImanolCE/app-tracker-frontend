import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

// Standalone + imports necesarios
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule, ButtonModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'],
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  loading = false;
  errorMsg: string | null = null;

   login(): void {
    this.errorMsg = null;

    if (!this.email || !this.password) {
      this.errorMsg = 'Ingresa correo y contraseña.';
      return;
    }

    this.loading = true;
    this.auth.login(this.email, this.password).subscribe({
      next: ({ usuario }) => {
        this.loading = false;
        // Redirección por rol
        if (usuario.rol === 'admin') this.router.navigateByUrl('/admin');
        else this.router.navigateByUrl('/delivery');
      },
      error: (e) => {
        this.loading = false;
        console.error('Login error', e);
        this.errorMsg =
          e?.error?.message ?? 'No se pudo iniciar sesión. Verifica tus datos.';
      },
    });
  }
}
