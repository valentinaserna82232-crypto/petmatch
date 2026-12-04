import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { Adopcion, SeguimientoService } from '../../services/seguimiento.service';
import { addIcons } from 'ionicons';
import { closeOutline, documentTextOutline, imageOutline } from 'ionicons/icons';

@Component({
  selector: 'app-admin-solicitud-modal',
  standalone: true,
  imports: [CommonModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ adopcion.estado_general === 'Pendiente de revisión' || adopcion.estado_general === 'En revisión' ? 'Revisión de Solicitud' : 'Detalles de Adopción' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-outline" style="font-size: 1.5rem;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="form-content">
      <div class="form-wrapper">
        <div class="animal-info">
          <h3>Solicitud para: {{ adopcion.mascota.nombre }}</h3>
          <p>Fecha: {{ adopcion.fecha_solicitud }} | Solicitante: {{ adopcion.formulario?.nombres }}</p>
        </div>

        <div class="info-section">
          <h4>1. Solicitante</h4>
          <p><strong>Nombres:</strong> {{ adopcion.formulario?.nombres }}</p>
          <p><strong>Documento:</strong> {{ adopcion.formulario?.documento }}</p>
          <p><strong>Teléfono:</strong> {{ adopcion.formulario?.telefono }}</p>
          <p><strong>Correo:</strong> {{ adopcion.formulario?.correo }}</p>
          <p><strong>Dirección:</strong> {{ adopcion.formulario?.direccion }} ({{ adopcion.formulario?.ciudad }})</p>
          <p *ngIf="adopcion.formulario?.fecha_nacimiento"><strong>Fecha de nacimiento:</strong> {{ adopcion.formulario.fecha_nacimiento }}</p>
          <p *ngIf="!adopcion.formulario?.fecha_nacimiento && adopcion.formulario?.edad"><strong>Edad (solicitud anterior):</strong> {{ adopcion.formulario.edad }}</p>
        </div>

        <div class="info-section">
          <h4>2. Hogar</h4>
          <p><strong>Vive con:</strong> {{ adopcion.formulario?.vive_con }}</p>
          <p><strong>Vivienda:</strong> {{ adopcion.formulario?.tipo_vivienda }}</p>
          <p><strong>Permiten animales:</strong> {{ adopcion.formulario?.permite_animales }}</p>
          <p><strong>Acuerdo familiar:</strong> {{ adopcion.formulario?.todos_de_acuerdo ? 'Sí' : 'No' }}</p>
          <p><strong>Otros animales:</strong> {{ adopcion.formulario?.otros_animales ? 'Sí (' + adopcion.formulario.otros_animales_detalle + ')' : 'No' }}</p>
        </div>

        <div class="info-section">
          <h4>3. Experiencia</h4>
          <p><strong>Ha tenido animales:</strong> {{ adopcion.formulario?.tuvo_animales ? 'Sí' : 'No' }}</p>
          <p><strong>Experiencia:</strong> {{ adopcion.formulario?.experiencia ? 'Sí' : 'No' }}</p>
          <p><strong>Tiempo diario:</strong> {{ adopcion.formulario?.tiempo_diario }}</p>
          <p><strong>Responsable principal:</strong> {{ adopcion.formulario?.responsable_principal }}</p>
          <p><strong>En caso de viaje:</strong> {{ adopcion.formulario?.ausencia_viaje }}</p>
        </div>

        <div class="info-section">
          <h4>4. Condiciones</h4>
          <p><strong>Lugar principal:</strong> {{ adopcion.formulario?.donde_vivira }}</p>
          <p><strong>Acceso a agua/comida:</strong> {{ adopcion.formulario?.acceso_agua_comida ? 'Sí' : 'No' }}</p>
          <p><strong>Solvencia económica:</strong> {{ adopcion.formulario?.disponibilidad_economica ? 'Sí' : 'No' }}</p>
          <p><strong>Llevar al veterinario:</strong> {{ adopcion.formulario?.llevar_veterinario ? 'Sí' : 'No' }}</p>
        </div>

        <div class="info-section">
          <h4>5. Motivos</h4>
          <p><strong>Por qué adoptar:</strong> {{ adopcion.formulario?.motivo_adoptar }}</p>
          <p><strong>Por qué este animal:</strong> {{ adopcion.formulario?.motivo_elegir_este }}</p>
        </div>

        <div class="info-section" *ngIf="adopcion.formulario?.doc_identidad || adopcion.formulario?.foto_vivienda">
          <h4>Documentos Adjuntos</h4>
          <div class="doc-links">
            <a *ngIf="adopcion.formulario.doc_identidad" [href]="adopcion.formulario.doc_identidad" target="_blank" class="pm-btn-outline small">
              <ion-icon name="document-text-outline"></ion-icon> Ver Documento
            </a>
            <a *ngIf="adopcion.formulario.foto_vivienda" [href]="adopcion.formulario.foto_vivienda" target="_blank" class="pm-btn-outline small">
              <ion-icon name="image-outline"></ion-icon> Ver Casa
            </a>
          </div>
        </div>

        <div class="actions" *ngIf="adopcion.estado_general === 'Pendiente de revisión' || adopcion.estado_general === 'En revisión'">
          <button class="pm-btn-danger" (click)="rechazar()">Rechazar</button>
          <button class="pm-btn-primary success" (click)="aprobar()">Aprobar Solicitud</button>
        </div>

        <div class="info-section tracking-section" *ngIf="adopcion.estado_general === 'Aprobada' || adopcion.estado_general === 'Seguimiento finalizado'">
          <h4 style="color: #12B76A; border-bottom-color: #12B76A;">Estado del Seguimiento</h4>
          <p *ngIf="adopcion.fecha_entrega"><strong>Entrega confirmada:</strong> {{ adopcion.fecha_entrega | date:'dd/MM/yyyy':'UTC' }}</p>
          <button *ngIf="adopcion.estado_general === 'Aprobada' && !adopcion.fecha_entrega" class="pm-btn-primary success" (click)="registrarEntrega()">
            Confirmar entrega e iniciar seguimiento
          </button>
          <p *ngIf="adopcion.estado_general === 'Seguimiento finalizado'"><strong>Proceso finalizado:</strong> Historial completo.</p>
          <div class="seguimiento-list" *ngIf="adopcion.seguimientos && adopcion.seguimientos.length > 0">
            <div *ngFor="let s of adopcion.seguimientos" class="seguimiento-item" [ngClass]="s.estado.toLowerCase()">
              <div class="seg-header">
                <strong>Día {{ s.tipo }}</strong> - 
                <span class="seg-status" *ngIf="s.estado === 'Completado'">Completado el {{ s.fecha_realizacion | date:'dd/MM/yyyy':'UTC' }}</span>
                <span class="seg-status" *ngIf="s.estado === 'Pendiente' && esSeguimientoDisponible(s)">Disponible (Pendiente por el adoptante)</span>
                <span class="seg-status" *ngIf="s.estado === 'Pendiente' && !esSeguimientoDisponible(s)">No disponible (Se habilita el {{ s.fecha_programada | date:'dd/MM/yyyy':'UTC' }})</span>
              </div>
              <div class="seg-details" *ngIf="s.estado === 'Completado' && s.estado_animal">
                <p><strong>Estado reportado:</strong> {{ s.estado_animal }}</p>
                <p *ngIf="s.comentarios"><strong>Comentarios:</strong> {{ s.comentarios }}</p>
              </div>
            </div>
          </div>
          <p *ngIf="!adopcion.seguimientos || adopcion.seguimientos.length === 0">
            {{ adopcion.fecha_entrega ? 'No hay datos de seguimiento registrados.' : 'Confirma la entrega para programar los seguimientos.' }}
          </p>
        </div>
      </div>
    </ion-content>
  `,
  styles: [`
    .form-content { --background: #F9FAFB; }
    .form-wrapper { padding: 20px; display: grid; grid-template-columns: repeat(2, 1fr); gap: 16px; }
    .animal-info { grid-column: 1 / -1; background: white; padding: 16px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1); }
    .animal-info h3 { margin: 0 0 5px 0; color: #101828; font-weight: 800; font-size: 1.1rem; }
    .animal-info p { margin: 0; color: #475467; font-size: 0.9rem; }
    .info-section { background: white; padding: 16px; border-radius: 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.05); }
    .info-section h4 { margin: 0 0 10px 0; color: #344054; border-bottom: 1px solid #EAECF0; padding-bottom: 6px; font-weight: 700; }
    .info-section p { margin: 6px 0; font-size: 0.9rem; color: #1D2939; }
    .info-section p strong { color: #667085; }
    .doc-links { display: flex; gap: 10px; margin-top: 10px; grid-column: 1 / -1; }
    .tracking-section { grid-column: 1 / -1; background: #f0fdf4; border: 1px solid #bbf7d0; }
    .seguimiento-list { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }
    .seguimiento-item { padding: 10px; border-radius: 8px; border: 1px solid #e5e7eb; background: white; }
    .seguimiento-item.completado { border-left: 4px solid #10b981; }
    .seguimiento-item.pendiente { border-left: 4px solid #f59e0b; }
    .seg-header { font-size: 0.95rem; margin-bottom: 4px; }
    .seg-status { color: #4b5563; font-size: 0.85rem; }
    .seg-details { background: #f9fafb; padding: 8px; border-radius: 6px; margin-top: 6px; font-size: 0.85rem; }
    .actions { grid-column: 1 / -1; display: flex; gap: 12px; margin-top: 24px; padding-bottom: 30px; }
    .pm-btn-primary { flex: 1; padding: 14px; border: none; border-radius: 8px; font-weight: 700; color: white; cursor: pointer; }
    .pm-btn-primary.success { background: #12B76A; }
    .pm-btn-danger { flex: 1; padding: 14px; border: none; border-radius: 8px; font-weight: 700; color: white; background: #D92D20; cursor: pointer; }
    .pm-btn-outline.small { text-decoration: none; padding: 8px 12px; font-size: 0.85rem; background: white; border: 1px solid #D0D5DD; color: #344054; border-radius: 8px; display: inline-flex; align-items: center; gap: 6px; }
    
    @media (max-width: 768px) {
      .form-wrapper { grid-template-columns: 1fr; }
    }
  `]
})
export class AdminSolicitudModalComponent {
  @Input() adopcion!: Adopcion;

  constructor(
    private modalCtrl: ModalController,
    private seguimientoService: SeguimientoService
  ) {
    addIcons({ closeOutline, documentTextOutline, imageOutline });
  }

  esSeguimientoDisponible(seguimiento: any): boolean {
    if (seguimiento.estado === 'Completado') return false;
    const hoy = new Date();
    const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    return hoyStr >= seguimiento.fecha_programada;
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  aprobar() {
    if (confirm('¿Seguro que deseas aprobar esta solicitud? El seguimiento comenzará cuando se registre la entrega de la mascota.')) {
      this.seguimientoService.aprobarSolicitud(this.adopcion.id).subscribe({
        next: (res: any) => {
          if (res?.exito === false) {
            alert(res.mensaje || 'No se pudo aprobar la solicitud.');
            return;
          }
          alert(res?.mensaje || 'Solicitud aprobada. Registra la entrega cuando la mascota haya sido entregada.');
          this.modalCtrl.dismiss({ accion: 'aprobada' });
        }
      });
    }
  }

  registrarEntrega() {
    if (!confirm('Confirma que la mascota ya fue entregada al adoptante. Esta fecha iniciará los seguimientos de 7, 30, 60 y 90 días.')) return;
    this.seguimientoService.registrarEntrega(this.adopcion.id).subscribe((res: any) => {
      if (res?.exito !== true) {
        alert(res?.mensaje || 'No se pudo registrar la entrega.');
        return;
      }
      alert(res.mensaje || 'Entrega registrada y seguimientos programados.');
      this.modalCtrl.dismiss({ accion: 'entrega_registrada' });
    });
  }

  rechazar() {
    const motivo = prompt('Por favor, indica el motivo del rechazo:');
    if (motivo !== null) {
      this.seguimientoService.rechazarSolicitud(this.adopcion.id, motivo).subscribe({
        next: (res: any) => {
          alert(res?.mensaje || 'Solicitud rechazada. Animal restablecido a Disponible para adopción.');
          this.modalCtrl.dismiss({ accion: 'rechazada' });
        },
        error: () => {
          alert('Solicitud rechazada.');
          this.modalCtrl.dismiss({ accion: 'rechazada' });
        }
      });
    }
  }
}
