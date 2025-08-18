import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap } from 'rxjs';
import { Router } from '@angular/router';
import { environment } from '../../environments/environments';

export interface Usuario {
  id: number;
  nombre: string;
  email: string;
  rol: 'admin' | 'delivery';
}
export interface LoginResponse {
  token: string;
  usuario: Usuario;
}

@Injectable({ providedIn: 'root' })
export class AuthService {
  private http = inject(HttpClient);
  private router = inject(Router);

  private storageTokenKey = 'token';
  private storageUserKey = 'user';

  // --- LOGIN: mantiene tu flujo actual y guarda token/usuario ---
  login(email: string, password: string): Observable<LoginResponse> {
    return this.http
      .post<LoginResponse>(`${environment.apiBase}/auth/login`, { email, password })
      .pipe(
        tap((res) => {
          // Guarda sesión (igual que ya hacías)
          localStorage.setItem(this.storageTokenKey, res.token);
          localStorage.setItem(this.storageUserKey, JSON.stringify(res.usuario));
        })
      );
  }

  // --- Alternativa por si la llamas desde el componente (seguridad) ---
  saveSession(res: LoginResponse): void {
    if (!res?.token) return;
    localStorage.setItem(this.storageTokenKey, res.token);
    if (res.usuario) {
      localStorage.setItem(this.storageUserKey, JSON.stringify(res.usuario));
    }
  }

  logout(): void {
    localStorage.removeItem(this.storageTokenKey);
    localStorage.removeItem(this.storageUserKey);
    this.router.navigateByUrl('/login');
  }

  // --- Helpers que faltaban (corrigen TS2339 y TS2367) ---
  getToken(): string | null { return this.token; }

  getRole(): 'admin' | 'delivery' | null {
    return this.currentUser?.rol ?? null;
  }

  getUserId(): number | null {
    return this.currentUser?.id ?? null;
  }

  getUserName(): string | null {
    return this.currentUser?.nombre ?? null;
  }

  // --- Getters existentes/útiles ---
  get token(): string | null {
    return localStorage.getItem(this.storageTokenKey);
  }

  get currentUser(): Usuario | null {
    const raw = localStorage.getItem(this.storageUserKey);
    return raw ? (JSON.parse(raw) as Usuario) : null;
  }

  isLoggedIn(): boolean {
    return !!this.token;
  }
}
