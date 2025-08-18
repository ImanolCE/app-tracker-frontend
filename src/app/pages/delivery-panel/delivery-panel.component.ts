import {
  AfterViewInit,
  Component,
  ElementRef,
  OnDestroy,
  OnInit,
  ViewChild,
} from '@angular/core';
import { CommonModule } from '@angular/common';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import * as L from 'leaflet';
import { io, Socket } from 'socket.io-client';

import { PaquetesService } from '../../services/paquetes.service';
import { AuthService } from '../../services/auth.service';
import { UbicacionService } from '../../services/ubicacion.service';
import { Router } from '@angular/router';
import { environment } from '../../../environments/environments';



type Paquete = {
  id: number;
  direccion_entrega: string;
  status: 'En transito' | 'Entregado' | 'Regresado';
  usuario_id: number;
};

@Component({
  selector: 'app-delivery-panel',
  standalone: true,
  imports: [CommonModule, TableModule, ButtonModule],
  templateUrl: './delivery-panel.component.html',
  styleUrls: ['./delivery-panel.component.scss'],
})
export class DeliveryPanelComponent
  implements OnInit, AfterViewInit, OnDestroy
{
  @ViewChild('mapEl', { static: true }) mapEl?: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private myMarker?: L.Marker;
  private socket!: Socket;
  private tickId: any;

  private userId!: number; // garantizado tras validar sesión
  displayName = 'Delivery';

  paquetes: Paquete[] = [];

  constructor(
    private paquetesService: PaquetesService,
    private authService: AuthService,
    private ubicacionService: UbicacionService,
    private router: Router
  ) {}

  // ---------- Sesión ----------
  cerrarSesion(): void {
    this.authService.logout();
    this.router.navigate(['/login']);
  }

  // ---------- Ciclo de vida ----------
  ngOnInit(): void {
    // 1) Validar sesión
    const uid = this.authService.getUserId();
    if (uid == null) {
      this.authService.logout();
      this.router.navigate(['/login']);
      return;
    }
    this.userId = uid;
    this.displayName = this.authService.getUserName() ?? `Delivery ${this.userId}`;

    // 2) Socket
    this.socket = io(environment.socketUrl, { transports: ['websocket'] });

    // 3) Cargar paquetes
    this.loadPaquetes();

    // 4) Ticker de ubicación + ping inmediato cuando vuelve a primer plano
    document.addEventListener('visibilitychange', () => {
      if (document.visibilityState === 'visible') {
        this.sendImmediateLocation();
      }
    });
    this.startLocationTicker();
  }

  ngAfterViewInit(): void {
    const el =
      this.mapEl?.nativeElement ??
      (document.getElementById('map-delivery') as HTMLDivElement | null);

    if (!el) return;

    this.map = L.map(el, { zoomControl: true }).setView(
      [19.4326, -99.1332],
      12
    );

    L.tileLayer(environment.map.tileUrl, {
      attribution: environment.map.attribution,
    }).addTo(this.map);

    // primera ubicación (si el usuario concede permiso)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;
        this.placeOrMoveMarker(latitude, longitude);
        this.map?.setView([latitude, longitude], 14);
      },
      () => {},
      { enableHighAccuracy: true, timeout: 8000 }
    );

    // si el contenedor cambia de tamaño
    setTimeout(() => this.map?.invalidateSize(), 0);
  }

  ngOnDestroy(): void {
    if (this.tickId) clearInterval(this.tickId);
    this.socket?.disconnect();
    this.map?.remove();
  }

  // ---------- Datos ----------
  private loadPaquetes(): void {
    this.paquetesService.paquetesPorUsuario(this.userId).subscribe({
      next: (paquetes) => (this.paquetes = paquetes),
      error: (error: unknown) => console.error('Paquetes error', error),
    });
  }

  cambiarEstado(
    id: number,
    estado: 'En transito' | 'Entregado' | 'Regresado'
  ): void {
    this.paquetesService.cambiarEstado(id, estado).subscribe({
      next: () => this.loadPaquetes(),
      error: () => alert('No se pudo actualizar el estado'),
    });
  }

  // ---------- Geolocalización ----------
  private placeOrMoveMarker(lat: number, lng: number): void {
    if (!this.map) return;
    const loc: L.LatLngExpression = [lat, lng];
    if (this.myMarker) {
      this.myMarker.setLatLng(loc);
    } else {
      this.myMarker = L.marker(loc).addTo(this.map).bindPopup('Tu ubicación');
    }
  }

  // Enviar una ubicación ahora mismo (al volver a primer plano)
  private sendImmediateLocation(): void {
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        const { latitude, longitude } = pos.coords;

        // 1) Guardar en BD
        this.ubicacionService
          .enviarUbicacion(this.userId, latitude, longitude, 'working')
          .subscribe({ error: (e) => console.error('Ping inmediato error', e) });

        // 2) Emitir por socket
        this.socket.emit('ubicacion', {
          usuario_id: this.userId,
          lat: latitude,
          lng: longitude,
          status: 'working',
        });

        // 3) Mover marcador/localizar
        this.placeOrMoveMarker(latitude, longitude);
        this.map?.setView([latitude, longitude], this.map?.getZoom() ?? 14, {
          animate: true,
        });
      },
      (err) => console.error('Geo inmediata error', err),
      { enableHighAccuracy: true, timeout: 8000 }
    );
  }

  // Enviar ubicación cada N segundos
  private startLocationTicker(): void {
    const period = environment.locationIntervalMs ?? 10_000;

    // disparo inicial
    this.sendImmediateLocation();

    this.tickId = setInterval(() => {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const { latitude, longitude } = pos.coords;

          // 1) Guardar en BD
          this.ubicacionService
            .enviarUbicacion(this.userId, latitude, longitude, 'working')
            .subscribe({
              error: (err) => console.error('Ubicación periódica error', err),
            });

          // 2) Emitir por socket
          this.socket.emit('ubicacion', {
            usuario_id: this.userId,
            lat: latitude,
            lng: longitude,
            status: 'working',
          });

          // 3) Refrescar marcador
          this.placeOrMoveMarker(latitude, longitude);
        },
        (err) => console.error('Geolocalización denegada/fallida', err),
        { enableHighAccuracy: true, maximumAge: 0, timeout: 10000 }
      );
    }, period);
  }
}
