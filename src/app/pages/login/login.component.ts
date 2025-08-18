import { Component, inject } from '@angular/core';
import { Router } from '@angular/router';
import { AuthService } from '../../services/auth.service';

// Standalone + UI
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { InputTextModule } from 'primeng/inputtext';
import { PasswordModule } from 'primeng/password';
import { ButtonModule } from 'primeng/button';

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [CommonModule, FormsModule, InputTextModule, PasswordModule, ButtonModule],
  templateUrl: './login.component.html',
  styleUrls: ['./login.component.scss'], // si usas .css, cambia a .css
})
export class LoginComponent {
  private auth = inject(AuthService);
  private router = inject(Router);

  email = '';
  password = '';
  loading = false;

  // si ya tenías errorMsg/error, conserva el que uses:
  errorMsg: string | null = null;

  // login.component.ts
credencialesText = `Admin → admin@gmail.com / Admin123!

Delivery 1 → delivery1@gmail.com / Delivery123!

Delivery 2 → delivery2@gmail.com / Delivery123!`;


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
        if (usuario.rol === 'admin') this.router.navigateByUrl('/admin');
        else this.router.navigateByUrl('/delivery');
      },
      error: (e) => {
        this.loading = false;
        console.error('Login error', e);
        this.errorMsg = e?.error?.message ?? 'No se pudo iniciar sesión.';
      },
    });
  }
}
