import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable } from 'rxjs';
import { environment } from '../../environments/environments';

export type WorkingStatus = 'working' | 'off';

export interface Ubicacion {
  id?: number;
  usuario_id: number;
  lat: number;
  lng: number;
  status: WorkingStatus;
  fecha?: string;          // opcional, por si el backend lo devuelve
  username?: string;       // opcional, si lo incluyes en responses
  nombre?: string;         // opcional
}

export interface UbicacionPayload {
  // metadata opcional que quieras mandar junto con la ubicación
  timestamp?: number;
  speed?: number | null;
  heading?: number | null;
  source?: 'watch' | 'manual';
}

@Injectable({ providedIn: 'root' })
export class UbicacionService {
  private readonly baseUrl = `${environment.apiBase}/ubicaciones`;

  constructor(private http: HttpClient) {}

  /**
   * POST /ubicaciones
   * - payload es OPCIONAL para no romper llamadas existentes con 4 argumentos
   */
  enviarUbicacion(
    usuario_id: number,
    lat: number,
    lng: number,
    status: WorkingStatus,
    payload?: UbicacionPayload
  ): Observable<{ message: string }> {
    const body = {
      usuario_id,
      lat,
      lng,
      status,
      ...(payload ?? {}) // si no envías payload, se omite
    };
    return this.http.post<{ message: string }>(this.baseUrl, body);
  }

  /**
   * GET /ubicaciones
   */
  getUbicaciones(): Observable<Ubicacion[]> {
    return this.http.get<Ubicacion[]>(this.baseUrl);
  }
}
