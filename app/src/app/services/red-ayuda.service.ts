import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, map, timeout } from 'rxjs';
import { environment } from '../../environments/environment';

export type CategoriaAyuda =
  | 'fundacion'
  | 'veterinaria'
  | 'hogar_paso'
  | 'refugio'
  | 'policia_ambiental'
  | 'gelma'
  | 'centro_atencion'
  | 'otros';

export interface LugarAyuda {
  id: number;
  nombre: string;
  categoria: CategoriaAyuda;
  descripcion: string;
  direccion: string;
  barrio_vereda: string;
  municipio: string;
  departamento: string;
  telefono: string;
  whatsapp: string;
  correo: string;
  horarios: string;
  tipo_atencion: string;
  sitio_web: string;
  fuente_verificacion: string;
  lat: number | null;
  lng: number | null;
  imagen: string;
  servicios: string;
  disponible: boolean;
  activo: boolean;
}

export const CATEGORIAS_AYUDA: Array<{ id: CategoriaAyuda; nombre: string; color: string }> = [
  { id: 'fundacion', nombre: 'Fundaciones', color: '#c026d3' },
  { id: 'veterinaria', nombre: 'Veterinarias', color: '#06b6d4' },
  { id: 'hogar_paso', nombre: 'Hogares de paso', color: '#0f766e' },
  { id: 'refugio', nombre: 'Refugios', color: '#7c3aed' },
  { id: 'policia_ambiental', nombre: 'Policía Ambiental', color: '#b45309' },
  { id: 'gelma', nombre: 'GELMA', color: '#eab308' },
  { id: 'centro_atencion', nombre: 'Centros de atención animal', color: '#4f46e5' },
  { id: 'otros', nombre: 'Otros establecimientos', color: '#64748b' }
];

@Injectable({ providedIn: 'root' })
export class RedAyudaService {
  private readonly apiUrl = `${window.location.protocol}//${window.location.hostname || 'localhost'}${environment.apiBaseUrl}/red_ayuda.php`;

  constructor(private http: HttpClient) {}

  listar(administrar = false): Observable<LugarAyuda[]> {
    const url = administrar ? `${this.apiUrl}?admin=1` : this.apiUrl;
    return this.http.get<LugarAyuda[]>(url, { withCredentials: true }).pipe(
      timeout({ first: 15000 }),
      map(lugares => lugares.map(lugar => ({
        ...lugar,
        id: Number(lugar.id),
        lat: lugar.lat === null || lugar.lat === undefined ? null : Number(lugar.lat),
        lng: lugar.lng === null || lugar.lng === undefined ? null : Number(lugar.lng),
        disponible: Boolean(lugar.disponible),
        activo: Boolean(lugar.activo)
      })))
    );
  }

  crear(lugar: Omit<LugarAyuda, 'id'>): Observable<{ exito: boolean; mensaje: string }> {
    return this.http.post<{ exito: boolean; mensaje: string }>(
      this.apiUrl,
      { action: 'crear', ...lugar },
      { withCredentials: true }
    );
  }

  actualizar(lugar: LugarAyuda): Observable<{ exito: boolean; mensaje: string }> {
    return this.http.post<{ exito: boolean; mensaje: string }>(
      this.apiUrl,
      { action: 'actualizar', ...lugar },
      { withCredentials: true }
    );
  }

  cambiarVisibilidad(id: number, activo: boolean): Observable<{ exito: boolean; mensaje: string }> {
    return this.http.post<{ exito: boolean; mensaje: string }>(
      this.apiUrl,
      { action: 'visibilidad', id, activo },
      { withCredentials: true }
    );
  }

  eliminar(id: number): Observable<{ exito: boolean; mensaje: string }> {
    return this.http.post<{ exito: boolean; mensaje: string }>(
      this.apiUrl,
      { action: 'eliminar', id },
      { withCredentials: true }
    );
  }
}
