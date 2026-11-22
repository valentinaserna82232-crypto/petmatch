import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { Adopcion, Seguimiento } from '../../services/seguimiento.service';
import { MascotasService } from '../../services/mascotas.service';
import { addIcons } from 'ionicons';
import { closeOutline, cameraOutline, alertCircleOutline } from 'ionicons/icons';

@Component({
  selector: 'app-seguimiento-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ esReportePosterior ? 'Reporte de Problema' : 'Seguimiento Día ' + seguimiento.tipo }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-outline" style="font-size: 1.5rem;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>
    
    <ion-content class="form-content">
      <div class="form-wrapper">
        <h2 style="font-weight: 800; font-size: 1.2rem; color: #101828; margin-top: 0;">Mascota: {{ adopcion.mascota.nombre }}</h2>
        
        <div class="field-group">
          <label>Estado general del animal</label>
          <select [(ngModel)]="formulario.estado_animal" class="pm-input">
            <option value="" disabled>Selecciona una opción</option>
            <option value="bien">🟢 Está bien</option>
            <option value="dificultad">🟡 Presenta alguna dificultad</option>
            <option value="ayuda">🔴 Necesita ayuda</option>
          </select>
        </div>

        <!-- Preguntas sólo si es un seguimiento formal -->
        <ng-container *ngIf="!esReportePosterior">
          <div class="field-group">
            <label>1. ¿El animal se ha adaptado a su nuevo hogar?</label>
            <select [(ngModel)]="formulario.respuestas.adaptado" class="pm-input">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>2. ¿Está comiendo y bebiendo normalmente?</label>
            <select [(ngModel)]="formulario.respuestas.comiendo" class="pm-input">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>3. ¿Convive adecuadamente con las personas u otros animales?</label>
            <select [(ngModel)]="formulario.respuestas.convive" class="pm-input">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>4. ¿Ha recibido atención veterinaria cuando ha sido necesaria?</label>
            <select [(ngModel)]="formulario.respuestas.veterinario" class="pm-input">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
          <div class="field-group">
            <label>5. ¿Desea continuar con la adopción?</label>
            <select [(ngModel)]="formulario.respuestas.continuar" class="pm-input">
              <option [ngValue]="true">Sí</option>
              <option [ngValue]="false">No</option>
            </select>
          </div>
        </ng-container>

        <!-- Dificultad o Ayuda Requerida -->
        <div *ngIf="formulario.estado_animal === 'dificultad' || formulario.estado_animal === 'ayuda'" class="help-section">
          <h3>¿Qué tipo de ayuda necesita?</h3>
          <select [(ngModel)]="formulario.tipo_ayuda" class="pm-input">
            <option value="Atención veterinaria">Atención veterinaria</option>
            <option value="Orientación sobre cuidados">Orientación sobre cuidados</option>
            <option value="Problemas de adaptación">Problemas de adaptación</option>
            <option value="Problemas de convivencia">Problemas de convivencia</option>
            <option value="Otro">Otro</option>
          </select>

          <div class="alert-info">
            <ion-icon name="alert-circle-outline"></ion-icon>
            <p>Hemos registrado tu necesidad de ayuda. Tras guardar este reporte, te mostraremos opciones de apoyo cercanas basadas en tu ubicación.</p>
          </div>
        </div>

        <div class="field-group">
          <label>Comentarios adicionales o actualizaciones</label>
          <textarea [(ngModel)]="formulario.comentarios" class="pm-input" rows="3" placeholder="Ej: Se la lleva muy bien con los niños..."></textarea>
        </div>

        <div class="field-group">
          <label>Evidencia (Fotografía)</label>
          <input type="file" accept="image/*" (change)="onFileSelected($event)" style="display:none" #fileInput>
          
          <div class="img-preview" *ngIf="formulario.evidencia_imagen">
            <img [src]="formulario.evidencia_imagen" />
            <button class="pm-btn-danger small mt-2" (click)="formulario.evidencia_imagen = ''">Quitar foto</button>
          </div>

          <button *ngIf="!formulario.evidencia_imagen" class="pm-btn-outline" (click)="fileInput.click()">
            <ion-icon name="camera-outline"></ion-icon>
            Tomar o subir foto
          </button>
        </div>

        <button class="pm-btn-primary" style="width:100%; margin-top:20px;" (click)="guardar()" [disabled]="!formulario.estado_animal || subiendo">
          {{ subiendo ? 'Subiendo...' : (esReportePosterior ? 'Enviar Reporte' : 'Guardar Seguimiento') }}
        </button>
      </div>
    </ion-content>
  `,
  styles: [`
    .form-content { --background: #FFFFFF; }
    .form-wrapper { padding: 20px; }
    .field-group { margin-bottom: 16px; }
    .field-group label { display: block; font-weight: 700; color: #344054; margin-bottom: 6px; font-size: 0.9rem; }
    .pm-input { width: 100%; padding: 12px; border: 1px solid #D0D5DD; border-radius: 8px; font-size: 1rem; color: #1D2939; background-color: #FFFFFF; outline: none; }
    select.pm-input { background-color: #FFFFFF; color: #1D2939; -webkit-appearance: menulist; appearance: menulist; }
    select.pm-input option { background-color: #FFFFFF; color: #1D2939; }
    .pm-input:focus { border-color: #00C2E8; box-shadow: 0 0 0 3px rgba(0, 194, 232, 0.1); }
    .pm-btn-primary { background: #00C2E8; color: white; border: none; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; }
    .pm-btn-outline { background: white; color: #344054; border: 1px solid #D0D5DD; padding: 12px; border-radius: 8px; font-weight: 600; display: flex; align-items: center; justify-content: center; gap: 8px; width: 100%; }
    .pm-btn-danger { background: #FEE4E2; color: #D92D20; border: none; padding: 8px 12px; border-radius: 6px; font-weight: 600; }
    .img-preview img { width: 100%; max-height: 200px; object-fit: cover; border-radius: 8px; }
    .help-section { background: #FFF4ED; border-left: 4px solid #DC6803; padding: 16px; border-radius: 0 8px 8px 0; margin: 20px 0; }
    .help-section h3 { margin: 0 0 10px 0; font-size: 1rem; color: #93370D; }
    .alert-info { display: flex; gap: 10px; margin-top: 12px; background: white; padding: 12px; border-radius: 8px; border: 1px solid #FDB022; color: #B45309; }
    .alert-info ion-icon { font-size: 1.5rem; flex-shrink: 0; }
    .alert-info p { margin: 0; font-size: 0.85rem; }
  `]
})
export class SeguimientoModalComponent {
  @Input() adopcion!: Adopcion;
  @Input() seguimiento!: Seguimiento;
  @Input() esReportePosterior: boolean = false;

  subiendo = false;

  formulario = {
    estado_animal: '',
    tipo_ayuda: 'Atención veterinaria',
    comentarios: '',
    evidencia_imagen: '',
    respuestas: {
      adaptado: true,
      comiendo: true,
      convive: true,
      veterinario: true,
      continuar: true
    }
  };

  constructor(
    private modalCtrl: ModalController,
    private mascotasService: MascotasService
  ) {
    addIcons({ closeOutline, cameraOutline, alertCircleOutline });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  onFileSelected(event: any) {
    const file = event.target.files[0];
    if (file) {
      this.subiendo = true;
      this.mascotasService.subirImagen(file).subscribe({
        next: (res) => {
          this.formulario.evidencia_imagen = res.url;
          this.subiendo = false;
        },
        error: () => {
          alert('Hubo un error al procesar la imagen.');
          this.subiendo = false;
        }
      });
    }
  }

  guardar() {
    if (!this.formulario.estado_animal) {
      alert('Por favor selecciona el estado general del animal.');
      return;
    }
    
    // Si requiere ayuda, podríamos navegar a una página de organizaciones o mostrar un alert con las opciones.
    if (this.formulario.estado_animal === 'dificultad' || this.formulario.estado_animal === 'ayuda') {
      alert(`Basado en tu solicitud de ayuda por "${this.formulario.tipo_ayuda}", te sugerimos visitar la sección de Veterinarias o Fundaciones en el menú principal.`);
    }

    if (this.esReportePosterior) {
       alert('Reporte posterior enviado con éxito. Un administrador lo revisará pronto.');
       this.modalCtrl.dismiss(this.formulario);
    } else {
       this.modalCtrl.dismiss(this.formulario);
    }
  }
}
