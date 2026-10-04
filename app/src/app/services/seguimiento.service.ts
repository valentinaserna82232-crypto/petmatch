import { Injectable } from '@angular/core';
import { BehaviorSubject, Observable, of } from 'rxjs';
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
  // 1. Info solicitante (datos tomados del usuario u obviados si existen)
  nombres: string;
  documento: string;
  telefono: string;
  correo: string;
  direccion: string;
  ciudad: string;
  edad: string;
  // 2. Info del hogar
  vive_con: string;
  tipo_vivienda: string;
  permite_animales: string;
  todos_de_acuerdo: boolean;
  otros_animales: boolean;
  otros_animales_detalle?: string;
  // 3. Experiencia
  tuvo_animales: boolean;
  experiencia: boolean;
  tiempo_diario: string;
  responsable_principal: string;
  ausencia_viaje: string;
  // 4. Condiciones
  donde_vivira: string;
  acceso_agua_comida: boolean;
  disponibilidad_economica: boolean;
  llevar_veterinario: boolean;
  // 5. Motivo
  motivo_adoptar: string;
  motivo_elegir_este: string;
  // 6. Compromiso
  acepta_compromiso: boolean;
  acepta_seguimiento: boolean;
  // Evidencias (opcionales)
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
  fecha_adopcion?: string; // Cuando se aprueba
  estado_general: 'Pendiente de revisión' | 'En revisión' | 'Aprobada' | 'Rechazada' | 'Cancelada' | 'Seguimiento finalizado';
  motivo_rechazo?: string;
  formulario?: FormularioAdopcion;
  seguimientos: Seguimiento[];
}

@Injectable({
  providedIn: 'root'
})
export class SeguimientoService {
  private adopcionesSubject = new BehaviorSubject<Adopcion[]>([]);
  public adopciones$ = this.adopcionesSubject.asObservable();

  constructor() {
    this.cargarAdopcionesLocales();
  }

  private cargarAdopcionesLocales() {
    const saved = localStorage.getItem('petmatch_adopciones');
    if (saved) {
      this.adopcionesSubject.next(JSON.parse(saved));
    }
  }

  private guardarAdopciones(adopciones: Adopcion[]) {
    localStorage.setItem('petmatch_adopciones', JSON.stringify(adopciones));
    this.adopcionesSubject.next(adopciones);
  }

  public obtenerAdopcionesDeUsuario(usuario_id: number): Observable<Adopcion[]> {
    const todas = this.adopcionesSubject.value;
    return of(todas.filter(a => a.usuario_id === usuario_id));
  }

  public obtenerTodasLasAdopciones(): Observable<Adopcion[]> {
    return of(this.adopcionesSubject.value);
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

  public enviarSolicitudAdopcion(mascota: Mascota, usuario: Usuario, formulario: FormularioAdopcion): Adopcion {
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
    
    adopciones.push(nuevaSolicitud);
    this.guardarAdopciones(adopciones);
    return nuevaSolicitud;
  }

  public aprobarSolicitud(adopcionId: number) {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (!adopcion) return;

    adopcion.estado_general = 'Aprobada';
    adopcion.fecha_adopcion = new Date().toISOString().split('T')[0];

    // Iniciar cronograma de seguimientos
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

  public rechazarSolicitud(adopcionId: number, motivo: string) {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (!adopcion) return;

    adopcion.estado_general = 'Rechazada';
    adopcion.motivo_rechazo = motivo;
    this.guardarAdopciones(adopciones);
  }
  
  public cambiarEstadoSolicitud(adopcionId: number, estado: Adopcion['estado_general']) {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (adopcion) {
      adopcion.estado_general = estado;
      this.guardarAdopciones(adopciones);
    }
  }

  public guardarReporteSeguimiento(adopcionId: number, seguimientoId: number, datosFormulario: any) {
    const adopciones = this.adopcionesSubject.value;
    const adopcion = adopciones.find(a => a.id === adopcionId);
    if (!adopcion) return false;

    const seguimiento = adopcion.seguimientos.find(s => s.id === seguimientoId);
    if (!seguimiento) return false;

    // Validación en el backend: rechazar si se intenta enviar antes de tiempo
    const hoyStr = new Date().toISOString().split('T')[0];
    if (hoyStr < seguimiento.fecha_programada) {
      console.error('Intento de guardar seguimiento antes de la fecha programada.');
      return false; // Rechazar guardado
    }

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
    return true;
  }
}
