import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environments';

export interface Paquete {
  id: number;
  direccion_entrega: string;
  status: 'En transito' | 'Entregado' | 'Regresado';
  usuario_id: number;
}

export interface ConteoPorUsuarioRow {
  usuario_id: number;
  total: number;
}

@Injectable({ providedIn: 'root' })
export class PaquetesService {
  private base = `${environment.apiBase}/paquetes`;

  constructor(private http: HttpClient) {}

  asignarPaquete(direccion_entrega: string, usuario_id: number): Observable<any> {
    return this.http.post(`${this.base}/asignar`, { direccion_entrega, usuario_id });
  }

  paquetesPorUsuario(usuario_id: number): Observable<Paquete[]> {
    return this.http.get<Paquete[]>(`${this.base}/usuario/${usuario_id}`);
  }

  // alias para compatibilidad con código previo
  getPaquetesUsuario(usuario_id: number): Observable<Paquete[]> {
    return this.paquetesPorUsuario(usuario_id);
  }

  cambiarEstado(id: number, estado: 'En transito' | 'Entregado' | 'Regresado'): Observable<any> {
    return this.http.put(`${this.base}/${id}/estado`, { estado });
  }

  getConteoPorUsuario(): Observable<ConteoPorUsuarioRow[]> {
    return this.http.get<ConteoPorUsuarioRow[]>(`${this.base}/counts`);
  }
}
