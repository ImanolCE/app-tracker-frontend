import { AfterViewInit, Component, ElementRef, HostListener, OnDestroy, OnInit, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { TableModule } from 'primeng/table';
import { ButtonModule } from 'primeng/button';
import { DialogModule } from 'primeng/dialog';
import { InputTextModule } from 'primeng/inputtext';
import { TagModule } from 'primeng/tag';
import * as L from 'leaflet';
import { io, Socket } from 'socket.io-client';

import { UbicacionService } from '../../services/ubicacion.service';
import { AuthService } from '../../services/auth.service';
import { environment } from '../../../environments/environments';
import { ConteoPorUsuarioRow, PaquetesService } from '../../services/paquetes.service';

type DeliveryRow = {
  usuario_id: number;
  nombre: string;
  status: 'working' | 'off' | null;
  lat?: number | null;
  lng?: number | null;
  fecha?: string;

};

@Component({
  selector: 'app-admin-panel',
  standalone: true,
  imports: [CommonModule, FormsModule, TableModule, ButtonModule, DialogModule, InputTextModule, TagModule],
  templateUrl: './admin-panel.component.html',
  styleUrls: ['./admin-panel.component.scss']
})
export class AdminPanelComponent implements OnInit, AfterViewInit, OnDestroy {
  @ViewChild('mapEl', { static: true }) mapEl?: ElementRef<HTMLDivElement>;

  private map?: L.Map;
  private markersLayer = L.layerGroup();
  private socket!: Socket;
  private isDelivery = (u: any) =>
  (u?.rol ?? u?.role) === 'delivery' || String(u?.nombre ?? '').toLowerCase() !== 'admin';


  
  markers: Record<number, L.Marker> = {};
  deliveries: DeliveryRow[] = [];
  paqueteCounts: Partial<Record<number, number>> = {};


  displayModal = false;
  direccionEntrega = '';
  selectedUserId: number | null = null;

  constructor(
    private ubicacionService: UbicacionService,
    private paquetesService: PaquetesService,
    private auth: AuthService,
    private router: Router
  ) {}

  // --- Barra superior ---
  // Lista filtrada que usa la tabla
get deliveriesFiltered(): any[] {
  const list = Array.isArray(this.deliveries) ? this.deliveries : [];
  return list.filter(this.isDelivery);
}

// Contadores basados SOLO en deliveries
get workingCount(): number {
  return this.deliveriesFiltered.filter(d => d?.status === 'working').length;
}
get offCount(): number {
  const list = this.deliveriesFiltered;
  return list.length - list.filter(d => d?.status === 'working').length;
}

  cerrarSesion(): void {
    this.auth.logout();
    this.router.navigate(['/login']);
    
  }

  // --- Ciclo de vida ---
  ngOnInit(): void {
    // Socket para tiempo real
    this.socket = io(environment.socketUrl, { transports: ['websocket'] });
    this.socket.on('ubicacion', () => this.loadUbicaciones());
    this.loadPaqueteCounts();


    // Carga inicial
    this.loadUbicaciones();
  }

  ngAfterViewInit(): void {
    const el = this.mapEl?.nativeElement ?? document.getElementById('adminMap') as HTMLDivElement | null;
    if (!el) return;

    this.map = L.map(el, { zoomControl: true, scrollWheelZoom: true })
      .setView([19.4326, -99.1332], 11);

    L.tileLayer(environment.map.tileUrl, { attribution: environment.map.attribution })
      .addTo(this.map);

    this.markersLayer.addTo(this.map);

    // Corrige “parches” de tiles
    requestAnimationFrame(() => this.map?.invalidateSize());
    setTimeout(() => this.map?.invalidateSize(), 150);

    // Si ya hubiera datos cuando se crea el mapa, dibuja
    this.drawMarkers();
  }

  @HostListener('window:resize')
  onResize() { setTimeout(() => this.map?.invalidateSize(), 0); }

  ngOnDestroy(): void {
    this.socket?.disconnect();
    this.map?.remove();
  }

  // --- Datos / UI ---
  private loadUbicaciones(): void {
    this.ubicacionService.getUbicaciones().subscribe({
      next: (res: any[]) => {

      
        // Solo deliveries (excluye admin). Si la API no trae 'rol/role' no filtramos.
      const soloDeliveries = Array.isArray(res) && res.some((r: any) => 'rol' in (r||{}) || 'role' in (r||{}));
      if (soloDeliveries) {
        res = (res ?? []).filter((r: any) => (r.rol ?? r.role) === 'delivery');
      }

        this.deliveries = (res || []).map(r => ({
          usuario_id: r.usuario_id,
          nombre: r.nombre ?? r.username ?? `User ${r.usuario_id}`,
          status: r.status ?? null,
          lat: r.lat,
          lng: r.lng,
          fecha: r.fecha
        }));
        this.drawMarkers();
      },
      error: (err) => console.error('Error cargando ubicaciones', err)
    });
  }

   private loadPaqueteCounts(): void {
    this.paquetesService.getConteoPorUsuario().subscribe({
      next: (rows: ConteoPorUsuarioRow[]) => {
        
        const map: Record<number, number> = {};
        (rows ?? []).forEach((r) => {
          map[r.usuario_id] = r.total;
        });
        this.paqueteCounts = map; // objeto plano, no Map<,>
      },
      error: (e: unknown) =>
        console.error('Error conteos paquetes', e),
    });
  }

  private drawMarkers(): void {
    const map = this.map;
    if (!map) return;

    // limpia capa y cache
    this.markersLayer.clearLayers();
    this.markers = {};

    // bounds dinámicos
    const bounds = L.latLngBounds([]);
    let hasAny = false;

    this.deliveries.forEach(row => {
      if (row.lat != null && row.lng != null) {
        hasAny = true;
        const pos = L.latLng(row.lat, row.lng);

        const marker = L.marker(pos).bindPopup(this.markerPopup(row));
        marker.addTo(this.markersLayer);
        this.markers[row.usuario_id] = marker;

        bounds.extend(pos);
      }
    });

    if (hasAny) {
      map.fitBounds(bounds, { padding: [30, 30], maxZoom: 15 });
    } else {
      map.setView([19.4326, -99.1332], 11);
    }

    requestAnimationFrame(() => map.invalidateSize());
  }

  private markerPopup(row: DeliveryRow): string {
    return `<b>${row.nombre}</b><br/>Estado: ${row.status ?? '—'}`;
  }

  abrirModal(userId: number): void {
    this.selectedUserId = userId;
    this.direccionEntrega = '';
    this.displayModal = true;
  }

   asignarPaquete(): void {
    if (!this.selectedUserId || !this.direccionEntrega.trim()) return;

    this.paquetesService.asignarPaquete(this.direccionEntrega.trim(), this.selectedUserId).subscribe({
      next: () => {
        this.displayModal = false;
        this.direccionEntrega = '';
        this.loadPaqueteCounts();
      },
      error: () => alert('Error al asignar paquete'),
    });
  }

  

}
