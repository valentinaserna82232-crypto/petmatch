import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, checkmarkCircleOutline, closeCircleOutline, shieldOutline, homeOutline, timeOutline, alertCircleOutline } from 'ionicons/icons';
import { Mascota, MascotasService, EstadoAnimal } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-revision-caso-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; font-size: 1.1rem; color: #101828;">
          Revisión Administrativa de Caso
        </ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="review-content">
      <div class="review-wrapper">
        
        <!-- Ficha Resumen del Caso -->
        <div class="case-card">
          <div class="case-img-box">
            <img [src]="mascota.imagen" [alt]="mascota.nombre" />
          </div>
          <div class="case-info">
            <div class="case-badge" [ngClass]="badgeClass(mascota.estado)">
              {{ mascota.estado || 'En evaluación' }}
            </div>
            <h2>{{ mascota.nombre }}</h2>
            <p><strong>Tipo de caso:</strong> {{ formatTipoCaso(mascota.tipo_caso) }}</p>
            <p><strong>Ubicación:</strong> {{ mascota.ubicacion }}</p>
            <p><strong>Fecha de reporte:</strong> {{ mascota.fecha_reporte || 'Reciente' }}</p>
            <p><strong>Responsable/Reportante:</strong> {{ mascota.responsable_nombre || 'Comunidad PetMatch' }}</p>
          </div>
        </div>

        <!-- Alerta de tiempo activo -->
        <div *ngIf="mascota.dias_busqueda !== undefined" class="counter-box">
          <ion-icon name="time-outline"></ion-icon>
          <div>
            <strong>Tiempo activo del reporte:</strong>
            <p>Este animal lleva {{ mascota.dias_busqueda }} días reportado en el sistema.</p>
          </div>
        </div>

        <!-- Descripción / Evidencias -->
        <div class="details-section">
          <h3>Descripción y Antecedentes</h3>
          <p>{{ mascota.descripcion || 'Sin descripción adicional registrada.' }}</p>
        </div>

        <!-- Historial de Estados del Caso -->
        <div class="history-section" *ngIf="historial && historial.length > 0">
          <h3>Historial del Caso</h3>
          <div class="timeline">
            <div class="timeline-item" *ngFor="let h of historial">
              <div class="dot"></div>
              <div class="timeline-body">
                <div class="timeline-header">
                  <span class="status-name">{{ h.estado_nuevo }}</span>
                  <span class="time-stamp">{{ h.fecha_hora }}</span>
                </div>
                <p class="obs" *ngIf="h.motivo_observacion">{{ h.motivo_observacion }}</p>
                <small *ngIf="h.nombre_usuario">Por: {{ h.nombre_usuario }}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- Historial de Ubicaciones y Movimientos -->
        <div class="history-section" *ngIf="historialUbicaciones && historialUbicaciones.length > 0">
          <h3>📍 Historial de Ubicaciones y Movimientos</h3>
          <div class="timeline">
            <div class="timeline-item" *ngFor="let u of historialUbicaciones">
              <div class="dot" style="background: #0284c7;"></div>
              <div class="timeline-body">
                <div class="timeline-header">
                  <span class="status-name" style="color: #0284c7;">{{ u.ubicacion_nueva }}</span>
                  <span class="time-stamp">{{ u.fecha_hora }}</span>
                </div>
                <p class="obs" *ngIf="u.ubicacion_anterior"><small style="color: #64748B;">Ubicación anterior: {{ u.ubicacion_anterior }}</small></p>
                <p class="obs" *ngIf="u.observacion">{{ u.observacion }}</p>
                <small>Registrado por: {{ u.reportado_por || 'Miembro de la comunidad' }}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- Panel de Decisiones Administrativas Oficiales -->
        <div class="decision-panel">
          <h3>Resolución Administrativa</h3>
          <p class="decision-hint">Selecciona la acción oficial a ejecutar para este caso:</p>

          <div class="options-grid">
            
            <!-- Opción A -->
            <button 
              type="button" 
              class="opt-btn opt-a" 
              [class.selected]="opcionSeleccionada === 'Disponible para adopción'"
              (click)="seleccionarOpcion('Disponible para adopción')">
              <ion-icon name="checkmark-circle-outline"></ion-icon>
              <div>
                <strong>Opción A: Disponible para adopción</strong>
                <span>El caso fue revisado y autorizado para entrar al proceso de adopción responsable.</span>
              </div>
            </button>

            <!-- Opción B -->
            <button 
              type="button" 
              class="opt-btn opt-b" 
              [class.selected]="opcionSeleccionada === 'No disponible'"
              (click)="seleccionarOpcion('No disponible')">
              <ion-icon name="close-circle-outline"></ion-icon>
              <div>
                <strong>Opción B: No disponible</strong>
                <span>Temporalmente no puede entrar en adopción (salud, proceso legal, etc.).</span>
              </div>
            </button>

            <!-- Opción C -->
            <button 
              type="button" 
              class="opt-btn opt-c" 
              [class.selected]="opcionSeleccionada === 'Buscando propietario'"
              (click)="seleccionarOpcion('Buscando propietario')">
              <ion-icon name="shield-outline"></ion-icon>
              <div>
                <strong>Opción C: Mantener en atención/protección</strong>
                <span>Continuar el resguardo temporal mientras se investiga el caso.</span>
              </div>
            </button>

            <!-- Opción D -->
            <button 
              type="button" 
              class="opt-btn opt-d" 
              [class.selected]="opcionSeleccionada === 'Reunido con propietario'"
              (click)="seleccionarOpcion('Reunido con propietario')">
              <ion-icon name="home-outline"></ion-icon>
              <div>
                <strong>Opción D: Reunido con propietario</strong>
                <span>Se encontró y verificó fehacientemente al propietario legítimo.</span>
              </div>
            </button>
          </div>

          <!-- Campo de Observación Obligatoria / Justificación -->
          <div class="form-group" style="margin-top: 18px;">
            <label><strong>Motivo u Observación Administrativa *</strong></label>
            <textarea 
              [(ngModel)]="motivoObservacion" 
              rows="3" 
              class="pm-input dictamen-motivo"
              placeholder="Ingresa la justificación oficial del dictamen (ej: Animal sano vacunado y desparasitado; o Propietario verificado con carnet de vacunación y fotos)..."></textarea>
          </div>

          <!-- Botón de Confirmación -->
          <button 
            class="pm-btn-primary full-width" 
            [disabled]="!opcionSeleccionada || !motivoObservacion.trim() || procesando"
            (click)="guardarResolucion()">
            {{ procesando ? 'Registrando en historial...' : 'Confirmar Dictamen Administrativo' }}
          </button>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .review-content { --background: #F8F9FA; }
    .review-wrapper { padding: 18px; max-width: 720px; margin: 0 auto; }
    .case-card {
      background: white; border-radius: 16px; padding: 16px; display: flex; gap: 16px;
      box-shadow: 0 4px 14px rgba(0,0,0,0.06); margin-bottom: 16px;
    }
    .case-img-box {
      width: 110px; height: 110px; border-radius: 12px; overflow: hidden; flex-shrink: 0;
    }
    .case-img-box img { width: 100%; height: 100%; object-fit: cover; }
    .case-info { flex: 1; }
    .case-info h2 { margin: 4px 0 8px; font-size: 1.25rem; font-weight: 800; color: #101828; }
    .case-info p { margin: 3px 0; font-size: 0.85rem; color: #475467; }
    .case-badge {
      display: inline-block; padding: 4px 10px; border-radius: 20px; font-size: 0.75rem;
      font-weight: 800; text-transform: uppercase;
    }
    .badge-available { background: #E6FBF2; color: #027A48; }
    .badge-review { background: #F4EBFF; color: #6941C6; }
    .badge-searching { background: #FEF3F2; color: #B42318; }
    .badge-adopted { background: #F2F4F7; color: #344054; }
    .badge-eval { background: #FFF9EB; color: #B54708; }

    .counter-box {
      background: #EFF8FF; border-left: 4px solid #00C2E8; border-radius: 10px; padding: 14px;
      display: flex; gap: 12px; align-items: flex-start; margin-bottom: 16px;
    }
    .counter-box.completed {
      background: #FDF2FA; border-left-color: #C11574;
    }
    .counter-box ion-icon { font-size: 1.5rem; color: #0086C9; flex-shrink: 0; }
    .counter-box p { margin: 4px 0 0; font-size: 0.85rem; color: #344054; }

    .details-section, .history-section {
      background: white; border-radius: 16px; padding: 16px; margin-bottom: 16px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    }
    .details-section h3, .history-section h3, .decision-panel h3 {
      font-size: 1rem; font-weight: 800; color: #101828; margin: 0 0 10px;
    }
    .details-section p { color: #475467; font-size: 0.9rem; line-height: 1.5; margin: 0; }

    .timeline { position: relative; padding-left: 20px; border-left: 2px solid #EAECF0; margin-top: 10px; }
    .timeline-item { position: relative; margin-bottom: 14px; }
    .dot {
      position: absolute; left: -27px; top: 3px; width: 12px; height: 12px;
      border-radius: 50%; background: #00C2E8; border: 2px solid white;
    }
    .timeline-header { display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; color: #101828; }
    .time-stamp { font-size: 0.75rem; color: #98A2B3; font-weight: 500; }
    .timeline-body .obs { margin: 4px 0; font-size: 0.85rem; color: #475467; }
    .timeline-body small { color: #667085; font-size: 0.75rem; }

    .decision-panel {
      background: white; border-radius: 16px; padding: 18px; box-shadow: 0 4px 14px rgba(0,0,0,0.06);
    }
    .decision-hint { font-size: 0.85rem; color: #667085; margin: 0 0 14px; }
    .options-grid { display: flex; flex-direction: column; gap: 10px; }
    .opt-btn {
      display: flex; gap: 12px; align-items: flex-start; padding: 12px 14px; border-radius: 12px;
      border: 1.5px solid #EAECF0; background: #FFFFFF; text-align: left; cursor: pointer;
      transition: all 0.2s ease;
    }
    .opt-btn ion-icon { font-size: 1.4rem; flex-shrink: 0; margin-top: 2px; }
    .opt-btn strong { display: block; font-size: 0.95rem; margin-bottom: 2px; }
    .opt-btn span { font-size: 0.8rem; color: #667085; }

    .opt-a ion-icon { color: #027A48; }
    .opt-a.selected { border-color: #027A48; background: #ECFDF3; }
    .opt-b ion-icon { color: #D92D20; }
    .opt-b.selected { border-color: #D92D20; background: #FEF3F2; }
    .opt-c ion-icon { color: #0086C9; }
    .opt-c.selected { border-color: #0086C9; background: #F0F9FF; }
    .opt-d ion-icon { color: #7A5AF8; }
    .opt-d.selected { border-color: #7A5AF8; background: #F4F3FF; }

    .pm-input {
      width: 100%; border: 1.5px solid #D0D5DD; border-radius: 10px; padding: 10px 12px;
      font-size: 0.9rem; font-family: inherit; margin-top: 6px; box-sizing: border-box;
    }
    .dictamen-motivo { background: #FFFFFF; color: #111827; }
    .dictamen-motivo::placeholder { color: #667085; opacity: 1; }
    .full-width { width: 100%; margin-top: 16px; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; border: none; cursor: pointer; }
    .pm-btn-primary { background: #00C2E8; color: white; }
    .pm-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
  `]
})
export class RevisionCasoModalComponent implements OnInit {
  @Input() mascota!: Mascota;
  historial: any[] = [];
  historialUbicaciones: any[] = [];
  opcionSeleccionada: EstadoAnimal | null = null;
  motivoObservacion = '';
  procesando = false;

  constructor(
    private modalCtrl: ModalController,
    private mascotasService: MascotasService,
    private authService: AuthService
  ) {
    addIcons({ closeOutline, checkmarkCircleOutline, closeCircleOutline, shieldOutline, homeOutline, timeOutline, alertCircleOutline });
  }

  ngOnInit() {
    this.cargarDetalleCompleto();
  }

  cargarDetalleCompleto() {
    this.mascotasService.obtenerMascotaPorId(this.mascota.id).subscribe(data => {
      if (data) {
        this.mascota = data;
        this.historial = data.historial || [];
        this.historialUbicaciones = (data as any).historial_ubicaciones || [];
      }
    });
  }

  formatTipoCaso(tipo?: string): string {
    switch (tipo) {
      case 'encontrado': return 'Animal Encontrado (Búsqueda de propietario)';
      case 'perdido': return 'Animal Perdido (Reporte de Propietario)';
      case 'presunto_abandono': return 'Presunto Abandono (En Evaluación)';
      case 'maltrato':
      case 'presunto_maltrato': return 'Presunto Maltrato Animal (En Evaluación)';
      default: return 'Adopción Directa';
    }
  }

  badgeClass(estado?: string): string {
    switch (estado) {
      case 'Disponible para adopción': return 'badge-available';
      case 'Pendiente de revisión': return 'badge-review';
      case 'Buscando propietario': return 'badge-searching';
      case 'Adoptado': return 'badge-adopted';
      default: return 'badge-eval';
    }
  }

  seleccionarOpcion(opcion: EstadoAnimal) {
    this.opcionSeleccionada = opcion;
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  guardarResolucion() {
    if (!this.opcionSeleccionada || !this.motivoObservacion.trim()) {
      alert('Por favor selecciona una opción oficial e ingresa el motivo del dictamen.');
      return;
    }

    this.procesando = true;
    const adminId = this.authService.usuarioActual?.id;

    this.mascotasService.cambiarEstado(
      this.mascota.id, 
      this.opcionSeleccionada, 
      adminId, 
      this.motivoObservacion.trim()
    ).subscribe({
      next: (res) => {
        this.procesando = false;
        alert(`¡Dictamen registrado con éxito! El estado ha cambiado a: ${this.opcionSeleccionada}`);
        this.modalCtrl.dismiss({ actualizado: true, nuevoEstado: this.opcionSeleccionada });
      },
      error: () => {
        this.procesando = false;
        alert('Hubo un error al registrar el cambio de estado.');
      }
    });
  }
}
