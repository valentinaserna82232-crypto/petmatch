import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Mascota } from './mascotas.service';
import { Usuario } from './auth.service';
import { environment } from '../../environments/environment';

export interface Seguimiento {
  id: number;
  adopcion_id: number;
  tipo: 7 | 30 | 60 | 90;
  fecha_programada: string;
  fecha_realizacion?: string;
  estado: 'Pendiente' | 'Completado';
  estado_animal?: 'bien' | 'dificultad' | 'ayuda';
  respuestas?: any;
  comentarios?: string;
  evidencia_imagen?: string;
  tipo_ayuda?: string;
}

export interface FormularioAdopcion {
  nombres: string;
  documento: string;
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  fecha_nacimiento: string;
  edad?: string;
  vive_con: string;
  tipo_vivienda: string;
  permite_animales: string;
  todos_de_acuerdo: boolean;
  otros_animales: boolean;
  otros_animales_detalle?: string;
  tuvo_animales: boolean;
  experiencia: boolean;
  tiempo_diario: string;
  responsable_principal: string;
  ausencia_viaje: string;
  donde_vivira: string;
  acceso_agua_comida: boolean;
  disponibilidad_economica: boolean;
  llevar_veterinario: boolean;
  motivo_adoptar: string;
  motivo_elegir_este: string;
  acepta_compromiso: boolean;
  acepta_seguimiento: boolean;
  doc_identidad?: string;
  comprobante_residencia?: string;
  foto_vivienda?: string;
}

export interface Adopcion {
  id: number;
  mascota_id: number;
  mascota: Mascota;
  usuario_id: number;
  usuario?: Usuario;
  fecha_solicitud: string;
  fecha_adopcion?: string;
  fecha_entrega?: string | null;
  estado_general: 'Pendiente de revisión' | 'En revisión' | 'Aprobada' | 'Rechazada' | 'Cancelada' | 'Seguimiento finalizado';
  motivo_rechazo?: string;
  formulario?: FormularioAdopcion;
  seguimientos: Seguimiento[];
}

@Injectable({
  providedIn: 'root'
})
export class SeguimientoService {
  private fechaLocalActual(): string {
    const hoy = new Date();
    return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
  }

  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `${window.location.protocol}//${host}`;
  }
  private apiAdopcionesUrl = this.getBaseUrl() + environment.apiBaseUrl + '/adopciones.php';

  private adopcionesSubject = new BehaviorSubject<Adopcion[]>([]);
  public adopciones$ = this.adopcionesSubject.asObservable();

  constructor(private http: HttpClient) {
    this.cargarAdopcionesLocales();
    this.cargarAdopcionesBackend();
  }

  private cargarAdopcionesLocales() {
    const saved = localStorage.getItem('petmatch_adopciones');
    if (saved) {
      try {
        this.adopcionesSubject.next(JSON.parse(saved));
      } catch (e) {
        console.error(e);
      }
    }
  }

  private guardarAdopciones(adopciones: Adopcion[]) {
    localStorage.setItem('petmatch_adopciones', JSON.stringify(adopciones));
    this.adopcionesSubject.next(adopciones);
  }

  public cargarAdopcionesBackend() {
    this.http.get<Adopcion[]>(this.apiAdopcionesUrl, { withCredentials: true }).pipe(
      tap(data => {
        if (Array.isArray(data) && data.length > 0) {
          const merged = this.combinarConSeguimientosLocales(data);
          this.guardarAdopciones(merged);
        }
      }),
      catchError(err => {
        console.warn('API adopciones offline, usando locales:', err);
        return of([]);
      })
    ).subscribe();
  }

  private combinarConSeguimientosLocales(backendData: Adopcion[]): Adopcion[] {
    const locales = this.adopcionesSubject.value;
    return backendData.map(b => {
      if (!b.fecha_entrega) {
        return { ...b, seguimientos: [] };
      }
      const match = locales.find(l => l.id === b.id || (l.mascota_id === b.mascota_id && l.usuario_id === b.usuario_id));
      if (match && match.seguimientos && match.seguimientos.length > 0) {
        const seguimientos = [...(b.seguimientos || [])];
        for (const local of match.seguimientos.filter(item => item.estado === 'Completado')) {
          const index = seguimientos.findIndex(item => item.tipo === local.tipo);
          if (index >= 0) {
            if (seguimientos[index].estado !== 'Completado') seguimientos[index] = local;
          } else {
            seguimientos.push(local);
          }
        }
        return { ...b, seguimientos: seguimientos.sort((a, b) => a.tipo - b.tipo) };
      }
      return b;
    });
  }

  public obtenerAdopcionesDeUsuario(usuario_id: number): Observable<Adopcion[]> {
    return this.http.get<Adopcion[]>(`${this.apiAdopcionesUrl}?usuario_id=${usuario_id}`, { withCredentials: true }).pipe(
      tap(data => {
        if (Array.isArray(data)) {
          const merged = this.combinarConSeguimientosLocales(data);
          this.guardarAdopciones(merged);
        }
      }),
      catchError(() => {
        const todas = this.adopcionesSubject.value;
        return of(todas.filter(a => a.usuario_id === usuario_id));
      })
    );
  }

  public obtenerTodasLasAdopciones(): Observable<Adopcion[]> {
    return this.http.get<Adopcion[]>(this.apiAdopcionesUrl, { withCredentials: true }).pipe(
      tap(data => {
        if (Array.isArray(data)) {
          const merged = this.combinarConSeguimientosLocales(data);
          this.guardarAdopciones(merged);
        }
      })
    );
  }

  public tieneSolicitudActiva(mascota_id: number, usuario_id: number): boolean {
    return this.adopcionesSubject.value.some(a => 
      a.mascota_id === mascota_id && 
      a.usuario_id === usuario_id && 
      (a.estado_general === 'Pendiente de revisión' || a.estado_general === 'En revisión' || a.estado_general === 'Aprobada')
    );
  }

  public esMascotaAdoptada(mascota_id: number): boolean {
    return this.adopcionesSubject.value.some(a => 
      a.mascota_id === mascota_id && 
      (a.estado_general === 'Aprobada' || a.estado_general === 'Seguimiento finalizado')
    );
  }

  public enviarSolicitudAdopcion(mascota: Mascota, usuario: Usuario, formulario: FormularioAdopcion): Observable<any> {
    const payload = {
      mascota_id: mascota.id,
      usuario_id: usuario.id,
      formulario: formulario
    };

    return this.http.post<any>(this.apiAdopcionesUrl, payload, { withCredentials: true }).pipe(
      tap(res => {
        const adopciones = this.adopcionesSubject.value;
        const nuevaSolicitud: Adopcion = {
          id: res.solicitud_id || Date.now(),
          mascota_id: mascota.id,
          mascota: mascota,
          usuario_id: usuario.id!,
          usuario: usuario,
          fecha_solicitud: this.fechaLocalActual(),
          estado_general: 'Pendiente de revisión',
          formulario: formulario,
          seguimientos: []
        };
        adopciones.unshift(nuevaSolicitud);
        this.guardarAdopciones(adopciones);
      }),
      catchError(err => {
        console.warn('No se pudo registrar la solicitud en el servidor:', err);
        return of({ exito: false, mensaje: err.error?.mensaje || 'No se pudo registrar la solicitud. Intenta de nuevo.' });
      })
    );
  }

  public aprobarSolicitud(adopcionId: number): Observable<any> {
    const payload = { solicitud_id: adopcionId };
    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=aprobar`, payload, { withCredentials: true }).pipe(
      tap(res => {
        if (res?.exito !== true) return;
        const adopciones = this.adopcionesSubject.value;
        const adopcion = adopciones.find(a => a.id === adopcionId);
        if (adopcion) {
          adopcion.estado_general = 'Aprobada';
          adopcion.seguimientos = [];
          this.guardarAdopciones(adopciones);
        }
      }),
      catchError(err => {
        console.warn('Error backend al aprobar:', err);
        return of({ exito: false, mensaje: err.error?.mensaje || 'No se pudo aprobar la solicitud.' });
      })
    );
  }

  public registrarEntrega(adopcionId: number): Observable<any> {
    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=registrar_entrega`, {
      solicitud_id: adopcionId
    }, { withCredentials: true }).pipe(
      tap(res => {
        if (res?.exito !== true) return;
        const adopciones = this.adopcionesSubject.value;
        const adopcion = adopciones.find(a => a.id === adopcionId);
        if (adopcion) {
          adopcion.fecha_entrega = res.fecha_entrega;
          adopcion.fecha_adopcion = res.fecha_entrega;
          this.guardarAdopciones(adopciones);
        }
        this.cargarAdopcionesBackend();
      }),
      catchError(err => {
        console.warn('Error al registrar la entrega:', err);
        return of({ exito: false, mensaje: err.error?.mensaje || 'No se pudo registrar la entrega.' });
      })
    );
  }

  public rechazarSolicitud(adopcionId: number, motivo: string): Observable<any> {
    const payload = { solicitud_id: adopcionId, motivo: motivo };
    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=rechazar`, payload, { withCredentials: true }).pipe(
      tap(() => {
        const adopciones = this.adopcionesSubject.value;
        const adopcion = adopciones.find(a => a.id === adopcionId);
        if (adopcion) {
          adopcion.estado_general = 'Rechazada';
          adopcion.motivo_rechazo = motivo;
          this.guardarAdopciones(adopciones);
        }
      }),
      catchError(err => {
        console.warn('Error backend al rechazar:', err);
        return of({ exito: false, mensaje: err.error?.mensaje || 'No se pudo rechazar la solicitud.' });
      })
    );
  }
  
  public cambiarEstadoSolicitud(adopcionId: number, estado: Adopcion['estado_general']) {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (adopcion) {
      adopcion.estado_general = estado;
      this.guardarAdopciones(adopciones);
    }
  }

  public guardarReporteSeguimiento(adopcionId: number, seguimientoId: number, datosFormulario: any): Observable<any> {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (adopcion && adopcion.seguimientos) {
      const seguimiento = adopcion.seguimientos.find(s => s.id === seguimientoId);
      if (seguimiento) {
        const hoyStr = this.fechaLocalActual();
        seguimiento.fecha_realizacion = hoyStr;
        seguimiento.estado = 'Completado';
        seguimiento.estado_animal = datosFormulario.estado_animal;
        seguimiento.respuestas = datosFormulario.respuestas;
        seguimiento.comentarios = datosFormulario.comentarios;
        seguimiento.evidencia_imagen = datosFormulario.evidencia_imagen;
        seguimiento.tipo_ayuda = datosFormulario.tipo_ayuda;

        if (seguimiento.tipo === 90) {
          adopcion.estado_general = 'Seguimiento finalizado';
        }
        this.guardarAdopciones(adopciones);
      }
    }

    const payload = {
      adopcion_id: adopcionId,
      seguimiento_id: seguimientoId,
      ...datosFormulario
    };

    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=guardar_seguimiento`, payload, { withCredentials: true }).pipe(
      tap(() => {
        this.cargarAdopcionesBackend();
      }),
      catchError(err => {
        console.warn('Error guardando seguimiento en backend, usando almacenamiento local:', err);
        return of({ exito: false, mensaje: err.error?.mensaje || 'No se pudo guardar el seguimiento en el servidor.' });
      })
    );
  }
}
