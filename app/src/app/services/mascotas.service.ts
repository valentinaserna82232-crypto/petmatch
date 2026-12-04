import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, Observer, of } from 'rxjs';
import { catchError, finalize, map, tap } from 'rxjs/operators';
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
  fecha_reporte?: string;
  fecha_ocurrencia?: string;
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
  adopciones_aceptadas: number;
  solicitudes_pendientes: number;
}

export const ESPECIES_PRINCIPALES = ['Perro', 'Gato', 'Ave', 'Pez'];

@Injectable({
  providedIn: 'root'
})
export class MascotasService {


  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `${window.location.protocol}//${host}`;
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
  private mascotasLoadVersion = 0;
  private cargandoMascotasSubject = new BehaviorSubject<boolean>(false);
  public cargandoMascotas$ = this.cargandoMascotasSubject.asObservable();

  private loadCachedStats(): Estadisticas | null {
    try {
      const saved = localStorage.getItem('petmatch_estadisticas');
      return saved ? JSON.parse(saved) : null;
    } catch (e) {
      return null;
    }
  }

  constructor(private http: HttpClient) {
    this.mascotasSubject.next(this.loadLocalMascotas());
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
          adopciones_aceptadas: 0,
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

  private fechaLocalActual(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }

  private saveLocalMascotas(mascotas: Mascota[]) {
    localStorage.setItem('petmatch_mascotas', JSON.stringify(mascotas));
    this.mascotasSubject.next(mascotas);
  }

  // Cargar lista de mascotas DIRECTAMENTE de MySQL / TablePlus
  public cargarMascotas(especie: string = 'Todos', busqueda: string = '', estado: string = '') {
    const requestVersion = ++this.mascotasLoadVersion;
    this.cargandoMascotasSubject.next(true);
    const consultaCatalogoCompleto =
      (especie === 'Todos' || especie === 'All') &&
      !busqueda.trim() &&
      (!estado || estado.toLowerCase() === 'todos' || estado.toLowerCase() === 'all');
    const url = `${this.apiMascotasUrl}?especie=${encodeURIComponent(especie)}&q=${encodeURIComponent(busqueda)}&estado=${encodeURIComponent(estado)}`;
    this.http.get<Mascota[]>(url).pipe(
      tap((data: any) => {
        if (requestVersion === this.mascotasLoadVersion && Array.isArray(data)) {
          if (consultaCatalogoCompleto) {
            this.saveLocalMascotas(data);
          } else {
            this.mascotasSubject.next(data);
          }
        }
      }),
      catchError(err => {
        console.warn('API PHP offline. Filtrando datos locales.', err);
        if (requestVersion !== this.mascotasLoadVersion) {
          return of(this.mascotasSubject.value);
        }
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
      }),
      finalize(() => {
        if (requestVersion === this.mascotasLoadVersion) {
          this.cargandoMascotasSubject.next(false);
        }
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
      map(res => res?.exito && res.url
        ? { ...res, url: new URL(res.url, this.apiUploadUrl).toString() }
        : res
      ),
      catchError(err => {
        console.warn('Error al subir imagen al servidor:', err);
        return of({ exito: false, url: '', mensaje: err.error?.mensaje || 'No se pudo validar/subir la imagen al servidor.' });
      })
    );
  }

  // --- OPERACIONES CRUD ---

  // 1. CREAR MASCOTA (POST)
  public agregarMascota(mascota: Omit<Mascota, 'id'>): Observable<any> {
    return this.http.post<any>(this.apiMascotasUrl, mascota).pipe(
      tap(res => {
        if (res?.exito !== true) return;
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.error('No se pudo guardar la mascota en la base de datos:', err);
        return of({
          exito: false,
          mensaje: err.error?.mensaje || 'No se pudo guardar la mascota en la base de datos.'
        });
      })
    );
  }

  // --- DETECCIÓN DE COINCIDENCIAS Y ACTUALIZACIÓN DE UBICACIÓN ---

  public verificarCoincidencia(datos: any): Observable<{ exito?: boolean; coincidencia: boolean; confianza: number; mascota_existente?: any; motivos?: string[]; mensaje?: string }> {
    return this.http.post<any>(`${this.apiMascotasUrl}?action=verificar_coincidencia`, datos);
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
    fecha_avistamiento?: string;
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

  public obtenerNotificaciones(usuarioId: number): Observable<{ exito: boolean; notificaciones: Notificacion[]; no_leidas: number; mensaje?: string }> {
    if (!Number.isInteger(usuarioId) || usuarioId <= 0) {
      return of({
        exito: false,
        notificaciones: this.notificacionesSubject.value,
        no_leidas: this.conteoNoLeidasSubject.value,
        mensaje: 'Inicia sesión para consultar tus notificaciones.'
      });
    }
    return this.http.get<{ exito: boolean; notificaciones: Notificacion[]; no_leidas: number }>(this.apiNotificacionesUrl).pipe(
      tap(res => {
        if (res && res.exito && Array.isArray(res.notificaciones)) {
          this.notificacionesSubject.next(res.notificaciones);
          this.conteoNoLeidasSubject.next(res.no_leidas || 0);
        }
      }),
      catchError(err => {
        console.warn('Error al obtener notificaciones:', err);
        return of({
          exito: false,
          notificaciones: this.notificacionesSubject.value,
          no_leidas: this.conteoNoLeidasSubject.value,
          mensaje: 'No se pudieron cargar las notificaciones. Inténtalo de nuevo.'
        });
      })
    );
  }

  public marcarNotificacionLeida(id?: number, usuarioId?: number): Observable<any> {
    return this.http.post<any>(`${this.apiNotificacionesUrl}?action=marcar_leida`, { id }).pipe(
      tap(res => {
        if (res?.exito === true && usuarioId) {
          this.obtenerNotificaciones(usuarioId).subscribe();
        }
      }),
      catchError(err => {
        console.warn('Error al marcar notificación como leída:', err);
        return of({ exito: false, mensaje: 'No se pudo actualizar la notificación.' });
      })
    );
  }

  public eliminarNotificacion(id: number, usuarioId?: number): Observable<any> {
    return this.http.post<any>(`${this.apiNotificacionesUrl}?action=eliminar`, { id }).pipe(
      tap(res => {
        if (res?.exito === true && usuarioId) {
          this.obtenerNotificaciones(usuarioId).subscribe();
        }
      }),
      catchError(err => {
        console.warn('Error al eliminar notificación:', err);
        return of({ exito: false, mensaje: 'No se pudo eliminar la notificación.' });
      })
    );
  }

  private favoritosStorageKey(usuarioId?: number): string {
    let id = usuarioId || 0;
    if (!id) {
      try {
        const saved = localStorage.getItem('petmatch_user');
        id = saved ? Number(JSON.parse(saved)?.id) || 0 : 0;
      } catch (error) {
        console.error('No se pudo leer la sesión para cargar favoritos:', error);
      }
    }
    return `petmatch_favoritos_${id > 0 ? id : 'guest'}`;
  }

  private leerFavoritos(usuarioId?: number): number[] {
    try {
      const saved = localStorage.getItem(this.favoritosStorageKey(usuarioId));
      const favoritos: unknown = saved ? JSON.parse(saved) : [];
      return Array.isArray(favoritos)
        ? favoritos.filter((id): id is number => typeof id === 'number' && Number.isInteger(id) && id > 0)
        : [];
    } catch (error) {
      console.error('No se pudieron leer los favoritos:', error);
      return [];
    }
  }

  public esFavorita(mascotaId: number, usuarioId?: number): boolean {
    return this.leerFavoritos(usuarioId).includes(mascotaId);
  }

  public alternarFavorito(mascotaId: number, usuarioId?: number): boolean {
    const favoritos = this.leerFavoritos(usuarioId);
    const index = favoritos.indexOf(mascotaId);
    const esFavorita = index === -1;
    if (esFavorita) {
      favoritos.push(mascotaId);
    } else {
      favoritos.splice(index, 1);
    }
    localStorage.setItem(this.favoritosStorageKey(usuarioId), JSON.stringify(favoritos));
    return esFavorita;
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
    return this.http.delete<any>(`${this.apiMascotasUrl}?id=${id}`, { withCredentials: true }).pipe(
      tap(res => {
        if (res?.exito !== true) return;
        this.saveLocalMascotas(this.mascotasSubject.value.filter(mascota => mascota.id !== id));
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.error('Error del servidor al eliminar:', err);
        const msg = typeof err.error?.mensaje === 'string'
          ? err.error.mensaje
          : err.status === 0
            ? 'No se pudo conectar con el servidor. Verifica la conexión e inténtalo de nuevo.'
            : 'No se pudo eliminar la mascota. Inténtalo de nuevo.';
        return of({ exito: false, mensaje: msg });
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
      tap(res => {
        if (res?.exito !== true) return;
        this.cargarAvistamientos();
        this.cargarMascotas();
        this.cargarEstadisticas().subscribe();
      }),
      catchError(err => {
        console.error('No se pudo guardar el reporte en la base de datos:', err);
        return of({
          exito: false,
          mensaje: err.error?.mensaje || err.error?.error || 'No se pudo guardar el reporte en la base de datos.'
        });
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

