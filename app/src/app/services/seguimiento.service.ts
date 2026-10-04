import { Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { BehaviorSubject, Observable, of } from 'rxjs';
import { catchError, tap } from 'rxjs/operators';
import { Mascota } from './mascotas.service';
import { Usuario } from './auth.service';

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
  edad: string;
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
  estado_general: 'Pendiente de revisión' | 'En revisión' | 'Aprobada' | 'Rechazada' | 'Cancelada' | 'Seguimiento finalizado';
  motivo_rechazo?: string;
  formulario?: FormularioAdopcion;
  seguimientos: Seguimiento[];
}

@Injectable({
  providedIn: 'root'
})
export class SeguimientoService {
  private getBaseUrl(): string {
    const host = window.location.hostname || 'localhost';
    return `http://${host}`;
  }
  private apiAdopcionesUrl = this.getBaseUrl() + '/petmatch/api/adopciones.php';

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
    this.http.get<Adopcion[]>(this.apiAdopcionesUrl).pipe(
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
      const match = locales.find(l => l.id === b.id || (l.mascota_id === b.mascota_id && l.usuario_id === b.usuario_id));
      if (match && match.seguimientos && match.seguimientos.length > 0) {
        return { ...b, seguimientos: match.seguimientos };
      }
      return b;
    });
  }

  public obtenerAdopcionesDeUsuario(usuario_id: number): Observable<Adopcion[]> {
    return this.http.get<Adopcion[]>(`${this.apiAdopcionesUrl}?usuario_id=${usuario_id}`).pipe(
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
    return this.http.get<Adopcion[]>(this.apiAdopcionesUrl).pipe(
      tap(data => {
        if (Array.isArray(data)) {
          const merged = this.combinarConSeguimientosLocales(data);
          this.guardarAdopciones(merged);
        }
      }),
      catchError(() => {
        return of(this.adopcionesSubject.value);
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

    return this.http.post<any>(this.apiAdopcionesUrl, payload).pipe(
      tap(res => {
        const adopciones = this.adopcionesSubject.value;
        const nuevaSolicitud: Adopcion = {
          id: res.solicitud_id || Date.now(),
          mascota_id: mascota.id,
          mascota: mascota,
          usuario_id: usuario.id!,
          usuario: usuario,
          fecha_solicitud: new Date().toISOString().split('T')[0],
          estado_general: 'Pendiente de revisión',
          formulario: formulario,
          seguimientos: []
        };
        adopciones.unshift(nuevaSolicitud);
        this.guardarAdopciones(adopciones);
      }),
      catchError(err => {
        console.warn('Fallo guardado en BD, guardando localmente:', err);
        const adopciones = this.adopcionesSubject.value;
        const nuevaSolicitud: Adopcion = {
          id: Date.now(),
          mascota_id: mascota.id,
          mascota: mascota,
          usuario_id: usuario.id!,
          usuario: usuario,
          fecha_solicitud: new Date().toISOString().split('T')[0],
          estado_general: 'Pendiente de revisión',
          formulario: formulario,
          seguimientos: []
        };
        adopciones.unshift(nuevaSolicitud);
        this.guardarAdopciones(adopciones);
        return of({ exito: true, mensaje: 'Solicitud registrada' });
      })
    );
  }

  public aprobarSolicitud(adopcionId: number): Observable<any> {
    const payload = { solicitud_id: adopcionId };
    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=aprobar`, payload).pipe(
      tap(() => {
        const adopciones = this.adopcionesSubject.value;
        const adopcion = adopciones.find(a => a.id === adopcionId);
        if (adopcion) {
          adopcion.estado_general = 'Aprobada';
          adopcion.fecha_adopcion = new Date().toISOString().split('T')[0];
          const fechaActual = new Date();
          adopcion.seguimientos = [7, 30, 60, 90].map((dias, index) => {
            const fechaProg = new Date(fechaActual);
            fechaProg.setDate(fechaProg.getDate() + dias);
            return {
              id: Date.now() + index,
              adopcion_id: adopcion.id,
              tipo: dias as 7|30|60|90,
              fecha_programada: fechaProg.toISOString().split('T')[0],
              estado: 'Pendiente'
            };
          });
          this.guardarAdopciones(adopciones);
        }
      }),
      catchError(err => {
        console.warn('Error backend al aprobar:', err);
        return of({ exito: true });
      })
    );
  }

  public rechazarSolicitud(adopcionId: number, motivo: string): Observable<any> {
    const payload = { solicitud_id: adopcionId, motivo: motivo };
    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=rechazar`, payload).pipe(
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
        return of({ exito: true });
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
        const hoyStr = new Date().toISOString().split('T')[0];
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

    return this.http.post<any>(`${this.apiAdopcionesUrl}?action=guardar_seguimiento`, payload).pipe(
      tap(() => {
        this.cargarAdopcionesBackend();
      }),
      catchError(err => {
        console.warn('Error guardando seguimiento en backend, usando almacenamiento local:', err);
        return of({ exito: true });
      })
    );
  }
}
