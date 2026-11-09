import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, Observer, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { environment } from '../../environments/environment';
export type EstadoAnimal = 
  | 'Perdido'
  | 'Encontrado'
  | 'Buscando propietario'
  | 'Pendiente de revisión'
  | 'Disponible para adopción'
  | 'En proceso de adopción'
  | 'Adoptado'
  | 'Reunido con propietario'
  | 'No disponible'
  | 'En evaluación';

export type TipoCaso = 'adopcion_directa' | 'encontrado' | 'perdido' | 'presunto_abandono' | 'maltrato' | 'presunto_maltrato';

export interface HistorialEstado {
  id?: number;
  animal_id: number;
  estado_anterior?: string;
  estado_nuevo: string;
  usuario_id?: number;
  nombre_usuario?: string;
  motivo_observacion?: string;
  fecha_hora?: string;
}

export interface Mascota {
  id: number;
  usuario_id?: number | null;
  nombre: string;
  especie: string;
  raza?: string;
  genero?: 'Macho' | 'Hembra' | string;
  edad?: string;
  peso?: string;
  vacunado?: string;
  descripcion: string;
  ubicacion: string;
  lat?: number;
  lng?: number;
  imagen: string;
  es_destacado?: boolean;
  responsable_nombre?: string;
  responsable_contacto?: string;
  estado?: EstadoAnimal;
  tipo_caso?: TipoCaso;
  fecha_reporte?: string;
  fecha_registro?: string;
  fecha_limite_revision?: string;
  motivo_no_disponible?: string;
  dias_busqueda?: number;
  dias_restantes?: number;
  historial?: HistorialEstado[];
  historial_ubicaciones?: HistorialUbicacion[];
}

export interface HistorialUbicacion {
  id: number;
  animal_id: number;
  usuario_id?: number | null;
  ubicacion_anterior?: string;
  ubicacion_nueva: string;
  lat_anterior?: number;
  lng_anterior?: number;
  lat_nueva?: number;
  lng_nueva?: number;
  observacion?: string;
  fecha_hora: string;
  reportado_por?: string;
}

export interface Notificacion {
  id: number;
  usuario_id: number;
  animal_id?: number | null;
  tipo: string;
  titulo: string;
  mensaje: string;
  ubicacion_nueva?: string;
  fecha_hora: string;
  leida: boolean;
  datos_extra?: any;
  nombre_mascota?: string;
  foto_mascota?: string;
  especie_mascota?: string;
}

export interface Avistamiento {
  id?: number;
  usuario_id?: number;
  nombre_animal: string;
  especie: string;
  descripcion: string;
  ubicacion: string;
  lat?: number;
  lng?: number;
  imagen_evidencia?: string;
  foto?: string;
  es_anonimo?: boolean;
  tipo_reporte?: 'avistamiento' | 'maltrato' | 'presunto_maltrato' | 'encontrado' | 'perdido' | 'presunto_abandono';
  fecha_avistamiento?: string;
  nombre_usuario?: string;
  estado?: EstadoAnimal | string;
  animal_id?: number;
}

export interface Estadisticas {
  usuarios: number;
  usuarios_admin: number;
  usuarios_generales: number;
  solicitudes_admin: number;
  mascotas_registradas: number;
  mascotas_disponibles: number;
  mascotas_en_proceso: number;
  mascotas_adoptadas: number;
  total_reportes: number;
  reportes_perdidos: number;
  reportes_encontrados: number;
  reportes_abandono: number;
  reportes_maltrato: number;
  avistamientos: number;
  adopciones: number;
  solicitudes_pendientes: number;
}

export const ESPECIES_PRINCIPALES = ['Perro', 'Gato', 'Ave', 'Pez'];

@Injectable({
  providedIn: 'root'
})
export class MascotasService {


  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `http://${host}`;
  }
  private apiMascotasUrl = this.getBaseUrl() + '/petmatch/api/mascotas.php';
  private apiAvistamientosUrl = this.getBaseUrl() + '/petmatch/api/avistamientos.php';
  private apiUploadUrl = this.getBaseUrl() + '/petmatch/api/upload.php';
  private apiEstadisticasUrl = this.getBaseUrl() + '/petmatch/api/estadisticas.php';
  private apiNotificacionesUrl = this.getBaseUrl() + '/petmatch/api/notificaciones.php';

  private mascotasSubject = new BehaviorSubject<Mascota[]>([]);
  public mascotas$: Observable<Mascota[]> = this.mascotasSubject.asObservable();

  private avistamientosSubject = new BehaviorSubject<Avistamiento[]>([]);
  public avistamientos$: Observable<Avistamiento[]> = this.avistamientosSubject.asObservable();

  private estadisticasSubject = new BehaviorSubject<Estadisticas | null>(this.loadCachedStats());
  public estadisticas$: Observable<Estadisticas | null> = this.estadisticasSubject.asObservable();

  private notificacionesSubject = new BehaviorSubject<Notificacion[]>([]);
  public notificaciones$: Observable<Notificacion[]> = this.notificacionesSubject.asObservable();

  private conteoNoLeidasSubject = new BehaviorSubject<number>(0);
  public conteoNoLeidas$: Observable<number> = this.conteoNoLeidasSubject.asObservable();

  private loadCachedStats(): Estadisticas | null {
    try {
      const saved = localStorage.getItem('petmatch_estadisticas');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  }

  constructor(private http: HttpClient) {
    this.cargarMascotas();
    this.cargarAvistamientos();
    this.cargarEstadisticas().subscribe();
  }

  public cargarEstadisticas(): Observable<Estadisticas> {
    const ts = new Date().getTime();
    return this.http.get<Estadisticas>(`${this.apiEstadisticasUrl}?t=${ts}`).pipe(
      catchError(() => {
        return this.http.get<Estadisticas>(`${this.apiMascotasUrl}?action=estadisticas&t=${ts}`);
      }),
      tap(stats => {
        if (stats && typeof stats.total_reportes === 'number') {
          localStorage.setItem('petmatch_estadisticas', JSON.stringify(stats));
          this.estadisticasSubject.next(stats);
        }
      }),
      catchError(err => {
        console.warn('Error al cargar estadísticas:', err);
        const cached = this.loadCachedStats();
        if (cached) {
          return of(cached);
        }
        const fallback: Estadisticas = {
          usuarios: 0,
          usuarios_admin: 0,
          usuarios_generales: 0,
          solicitudes_admin: 0,
          mascotas_registradas: 0,
          mascotas_disponibles: 0,
          mascotas_en_proceso: 0,
          mascotas_adoptadas: 0,
          total_reportes: 0,
          reportes_perdidos: 0,
          reportes_encontrados: 0,
          reportes_abandono: 0,
          reportes_maltrato: 0,
          avistamientos: 0,
          adopciones: 0,
          solicitudes_pendientes: 0
        };
        return of(fallback);
      })
    );
  }

  private loadLocalMascotas(): Mascota[] {
    const saved = localStorage.getItem('petmatch_mascotas');
    if (saved) {
      try {
        return JSON.parse(saved);
      } catch (e) {
        console.error(e);
      }
    }
    return [];
  }

  private saveLocalMascotas(mascotas: Mascota[]) {
    localStorage.setItem('petmatch_mascotas', JSON.stringify(mascotas));
    this.mascotasSubject.next(mascotas);
  }

  // Cargar lista de mascotas DIRECTAMENTE de MySQL / TablePlus
  public cargarMascotas(especie: string = 'Todos', busqueda: string = '', estado: string = '') {
    let url = `${this.apiMascotasUrl}?especie=${encodeURIComponent(especie)}&q=${encodeURIComponent(busqueda)}&estado=${encodeURIComponent(estado)}`;
    this.http.get<Mascota[]>(url).pipe(
      tap((data: any) => {
        if (Array.isArray(data)) {
          this.saveLocalMascotas(data);
        }
      }),
      catchError(err => {
        console.warn('API PHP offline. Filtrando datos locales.', err);
        let list = this.loadLocalMascotas();
        if (especie !== 'Todos' && especie !== 'All') {
          if (especie === 'Otros') {
            list = list.filter(m => !ESPECIES_PRINCIPALES.includes(m.especie.trim()));
          } else {
            list = list.filter(m => m.especie.toLowerCase().includes(especie.toLowerCase()));
          }
        }
        if (busqueda.trim() !== '') {
          const q = busqueda.toLowerCase();
          list = list.filter(m => m.nombre.toLowerCase().includes(q) || m.descripcion.toLowerCase().includes(q));
        }
        if (estado && estado !== 'todos' && estado !== 'Todos') {
          list = list.filter(m => m.estado?.toLowerCase() === estado.toLowerCase());
        }
        this.mascotasSubject.next(list);
        return of(list);
      })
    ).subscribe();
  }

  public obtenerMascotaPorId(id: number): Observable<Mascota | null> {
    return this.http.get<Mascota>(`${this.apiMascotasUrl}?id=${id}`).pipe(
      catchError(err => {
        console.warn('Error al obtener mascota por id:', err);
        const local = this.loadLocalMascotas().find(m => m.id === id);
        return of(local || null);
      })
    );
  }

  public cambiarEstado(animalId: number, nuevoEstado: EstadoAnimal, usuarioId?: number, motivo?: string): Observable<any> {
    const payload = {
      action: 'cambiar_estado',
      animal_id: animalId,
      estado_nuevo: nuevoEstado,
      usuario_id: usuarioId,
      motivo_observacion: motivo || ''
    };
    return this.http.post<any>(this.apiMascotasUrl, payload).pipe(
      tap(() => {
        this.cargarMascotas();
      }),
      catchError(err => {
        console.warn('Error al cambiar estado del animal en backend:', err);
        const current = this.loadLocalMascotas();
        const updated = current.map(m => m.id === animalId ? { ...m, estado: nuevoEstado, motivo_no_disponible: motivo } : m);
        this.saveLocalMascotas(updated);
        return of({ exito: true, mensaje: 'Estado actualizado localmente' });
      })
    );
  }

  // --- SUBIDA DE IMÁGENES DESDE EL DISPOSITIVO ---
  public subirImagen(file: File): Observable<{ exito: boolean; url: string; mensaje?: string }> {
    const formData = new FormData();
    formData.append('imagen', file, file.name);
    return this.http.post<{ exito: boolean; url: string; mensaje?: string }>(this.apiUploadUrl, formData).pipe(
      catchError(err => {
        console.warn('Error al subir imagen al servidor:', err);
        // Fallback: convertir a base64 y devolver como data URI
        return new Observable<{ exito: boolean; url: string; mensaje?: string }>(observer => {
          const reader = new FileReader();
          reader.onload = () => {
            observer.next({ exito: true, url: reader.result as string, mensaje: 'Imagen en base64 (sin servidor)' });
            observer.complete();
          };
          reader.onerror = () => {
            observer.next({ exito: false, url: '', mensaje: 'Error al leer el archivo' });
            observer.complete();
          };
          reader.readAsDataURL(file);
        });
      })
    );
  }

  // --- OPERACIONES CRUD ---

  // 1. CREAR MASCOTA (POST)
  public agregarMascota(mascota: Omit<Mascota, 'id'>): Observable<any> {
    return this.http.post<any>(this.apiMascotasUrl, mascota).pipe(
      tap(() => {
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.warn('API offline. Guardando nueva mascota localmente.', err);
        const current = this.loadLocalMascotas();
        const nueva: Mascota = {
          ...mascota,
          id: Date.now()
        };
        const updated = [nueva, ...current];
        this.saveLocalMascotas(updated);
        this.mascotasSubject.next(updated); // Emit event
        return of({ exito: true, mensaje: 'Mascota guardada en modo offline', id: nueva.id });
      })
    );
  }

  // --- DETECCIÓN DE COINCIDENCIAS Y ACTUALIZACIÓN DE UBICACIÓN ---

  public verificarCoincidencia(datos: any): Observable<{ coincidencia: boolean; confianza: number; mascota_existente?: any; motivos?: string[]; mensaje?: string }> {
    return this.http.post<any>(`${this.apiMascotasUrl}?action=verificar_coincidencia`, datos).pipe(
      catchError(err => {
        console.warn('Error al verificar coincidencia en backend:', err);
        return of({ coincidencia: false, confianza: 0 });
      })
    );
  }

  public actualizarUbicacionMascota(payload: {
    animal_id: number;
    nueva_ubicacion: string;
    lat?: number;
    lng?: number;
    usuario_id?: number | null;
    observacion?: string;
    tipo_reporte?: string;
    es_anonimo?: boolean;
    imagen?: string;
  }): Observable<any> {
    return this.http.post<any>(`${this.apiMascotasUrl}?action=actualizar_ubicacion_existente`, payload).pipe(
      tap(() => {
        this.cargarMascotas();
        this.cargarAvistamientos();
        this.cargarEstadisticas().subscribe();
        if (payload.usuario_id) {
          this.obtenerNotificaciones(payload.usuario_id).subscribe();
        }
      }),
      catchError(err => {
        console.error('Error al actualizar ubicación de mascota:', err);
        const backendError = err.error;
        const mensaje = backendError?.mensaje || backendError?.error || backendError?.detalle;
        return of({ exito: false, mensaje: mensaje || 'Error al actualizar ubicación' });
      })
    );
  }

  // --- SISTEMA DE NOTIFICACIONES ---

  public obtenerNotificaciones(usuarioId: number): Observable<{ exito: boolean; notificaciones: Notificacion[]; no_leidas: number }> {
    return this.http.get<{ exito: boolean; notificaciones: Notificacion[]; no_leidas: number }>(`${this.apiNotificacionesUrl}?usuario_id=${usuarioId}`).pipe(
      tap(res => {
        if (res && res.exito && Array.isArray(res.notificaciones)) {
          this.notificacionesSubject.next(res.notificaciones);
          this.conteoNoLeidasSubject.next(res.no_leidas || 0);
        }
      }),
      catchError(err => {
        console.warn('Error al obtener notificaciones:', err);
        return of({ exito: true, notificaciones: [], no_leidas: 0 });
      })
    );
  }

  public marcarNotificacionLeida(id?: number, usuarioId?: number): Observable<any> {
    return this.http.post<any>(`${this.apiNotificacionesUrl}?action=marcar_leida`, { id, usuario_id: usuarioId }).pipe(
      tap(() => {
        if (usuarioId) {
          this.obtenerNotificaciones(usuarioId).subscribe();
        }
      }),
      catchError(err => {
        console.warn('Error al marcar notificación como leída:', err);
        return of({ exito: false });
      })
    );
  }

  public eliminarNotificacion(id: number, usuarioId?: number): Observable<any> {
    return this.http.post<any>(`${this.apiNotificacionesUrl}?action=eliminar`, { id }).pipe(
      tap(() => {
        if (usuarioId) {
          this.obtenerNotificaciones(usuarioId).subscribe();
        }
      })
    );
  }

  private getUsuarioActualId(): number {
    try {
      const saved = localStorage.getItem('petmatch_user');
      if (saved) {
        const u = JSON.parse(saved);
        return u && u.id ? Number(u.id) : 0;
      }
    } catch (e) {
      console.error(e);
    }
    return 0;
  }

  // 2. ACTUALIZAR MASCOTA (PUT)
  public actualizarMascota(id: number, mascota: Partial<Mascota>): Observable<any> {
    const userId = this.getUsuarioActualId();
    const payload = { ...mascota, id, usuario_solicitante_id: userId };
    return this.http.put<any>(this.apiMascotasUrl, payload).pipe(
      tap(() => {
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.error('Error al actualizar mascota:', err);
        const msg = err.error?.mensaje || err.message || 'Error desconocido';
        return of({ exito: false, mensaje: 'Error del servidor: ' + msg });
      })
    );
  }

  // 3. ELIMINAR MASCOTA (DELETE)
  public eliminarMascota(id: number): Observable<any> {
    const userId = this.getUsuarioActualId();
    return this.http.delete<any>(`${this.apiMascotasUrl}?id=${id}&usuario_solicitante_id=${userId}`).pipe(
      tap(() => {
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.error('Error del servidor al eliminar:', err);
        const msg = err.error?.mensaje || err.message || 'Error desconocido';
        return of({ exito: false, mensaje: 'Error del servidor: ' + msg });
      })
    );
  }

  // --- REPORTES / AVISTAMIENTOS ---
  public cargarAvistamientos() {
    this.http.get<Avistamiento[]>(this.apiAvistamientosUrl).pipe(
      tap((data: any) => {
        if (Array.isArray(data)) {
          this.avistamientosSubject.next(data);
          localStorage.setItem('petmatch_avistamientos', JSON.stringify(data));
        }
      }),
      catchError(() => {
        const saved = localStorage.getItem('petmatch_avistamientos');
        const list = saved ? JSON.parse(saved) : [];
        this.avistamientosSubject.next(list);
        return of(list);
      })
    ).subscribe();
  }

  public obtenerAvistamientos(): Observable<Avistamiento[]> {
    const ts = new Date().getTime();
    return this.http.get<Avistamiento[]>(`${this.apiAvistamientosUrl}?t=${ts}`).pipe(
      tap((data: any) => {
        if (Array.isArray(data)) {
          this.avistamientosSubject.next(data);
          localStorage.setItem('petmatch_avistamientos', JSON.stringify(data));
        }
      }),
      catchError(() => {
        const saved = localStorage.getItem('petmatch_avistamientos');
        const list = saved ? JSON.parse(saved) : [];
        this.avistamientosSubject.next(list);
        return of(list);
      })
    );
  }

  public crearAvistamiento(avistamiento: Avistamiento): Observable<any> {
    return this.http.post<any>(this.apiAvistamientosUrl, avistamiento).pipe(
      tap(() => {
        this.cargarAvistamientos();
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.warn('API offline. Guardando avistamiento localmente.', err);
        const saved = localStorage.getItem('petmatch_avistamientos');
        const list: Avistamiento[] = saved ? JSON.parse(saved) : [];
        const nuevo = { ...avistamiento, id: Date.now(), fecha_avistamiento: new Date().toISOString().split('T')[0] };
        list.unshift(nuevo);
        localStorage.setItem('petmatch_avistamientos', JSON.stringify(list));
        this.avistamientosSubject.next(list);
        return of({ exito: true, mensaje: 'Reporte registrado exitosamente' });
      })
    );
  }

  public eliminarAvistamiento(id: number): Observable<any> {
    return this.http.request<any>('delete', this.apiAvistamientosUrl, { body: { id } }).pipe(
      tap(() => {
        this.cargarAvistamientos();
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.warn('API offline. Eliminando avistamiento localmente.', err);
        const saved = localStorage.getItem('petmatch_avistamientos');
        if (saved) {
          const list: Avistamiento[] = JSON.parse(saved);
          const filtered = list.filter(r => r.id !== id);
          localStorage.setItem('petmatch_avistamientos', JSON.stringify(filtered));
          this.avistamientosSubject.next(filtered);
        }
        return of({ exito: true, mensaje: 'Reporte eliminado' });
      })
    );
  }
}

