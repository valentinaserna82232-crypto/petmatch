import { Component, ElementRef, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, paperPlaneOutline, shieldCheckmarkOutline, warningOutline, cameraOutline, cloudUploadOutline } from 'ionicons/icons';
import { MascotasService } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-reporte-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; font-size: 1.1rem;">
          Reporte / Denuncia Anónima
        </ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="report-content">
      <div class="report-box">

        <!-- Selector de Tipo de Reporte -->
        <div class="type-selector">
          <button [class.active]="tipoReporte === 'encontrado'" (click)="tipoReporte = 'encontrado'">
            🐾 Encontrado
          </button>
          <button [class.active]="tipoReporte === 'perdido'" (click)="tipoReporte = 'perdido'">
            🔍 Perdido
          </button>
          <button [class.active]="tipoReporte === 'presunto_abandono'" (click)="tipoReporte = 'presunto_abandono'">
            📦 Presunto Abandono
          </button>
          <button [class.active]="tipoReporte === 'maltrato'" (click)="tipoReporte = 'maltrato'" class="danger-tab">
            <ion-icon name="warning-outline"></ion-icon> ⚠️ Presunto Maltrato Animal
          </button>
        </div>

        <!-- Banner Explicativo según Tipo de Caso -->
        <div class="anonymous-banner" [class.alert-danger]="tipoReporte === 'maltrato'">
          <ion-icon name="shield-checkmark-outline"></ion-icon>
          <div *ngIf="tipoReporte === 'encontrado'">
            <strong>Animal Encontrado (Búsqueda de Propietario)</strong>
            <p>Se activará el período oficial de 30 días para buscar y verificar a su propietario antes de evaluación para adopción.</p>
          </div>
          <div *ngIf="tipoReporte === 'perdido'">
            <strong>Reporte de Animal Perdido</strong>
            <p>Se publicará la alerta para que la comunidad ayude a localizar a tu mascota.</p>
          </div>
          <div *ngIf="tipoReporte === 'presunto_abandono'">
            <strong>Caso Reportado como Presunto Abandono</strong>
            <p>El caso entrará en evaluación administrativa directa por el equipo de protección animal.</p>
          </div>
          <div *ngIf="tipoReporte === 'maltrato'">
            <strong>⚠️ Presunto Maltrato Animal (100% Protegida)</strong>
            <p>Puedes enviar la evidencia de forma anónima y segura. Se mantendrá bajo estricta reserva.</p>
          </div>
        </div>

        <!-- Canales de Atención Oficiales ante Maltrato -->
        <div *ngIf="tipoReporte === 'maltrato'" class="canales-atencion-box">
          <div class="canales-header">
            <ion-icon name="warning-outline"></ion-icon>
            <strong>Canales Oficiales de Orientación y Denuncia</strong>
          </div>
          <p class="canales-intro">PetMatch te orienta sobre las líneas y entidades correspondientes:</p>
          <div class="canales-list">
            <div class="canal-item">
              <span class="canal-badge emg">🚨 Emergencia:</span>
              <span>Línea <strong>123</strong> (Policía Nacional)</span>
            </div>
            <div class="canal-item">
              <span class="canal-badge fel">⚖️ Delito / Caso Grave:</span>
              <span>Fiscalía General — Línea <strong>122 (GELMA)</strong></span>
            </div>
            <div class="canal-item">
              <span class="canal-badge mun">🐾 Protección Animal:</span>
              <span><strong>Inspección de Policía de Protección Animal</strong></span>
            </div>
          </div>
          <small class="canales-disclaimer">Nota de orientación: PetMatch no sustituye la denuncia formal ante las autoridades competentes.</small>
        </div>

        <div class="form-group">
          <label>Identificación / Nombre del Caso *</label>
          <input type="text" [(ngModel)]="nombre_animal" placeholder="Ej: Perro desnutrido en terraza, Gato atrapado..." class="pm-input" />
        </div>

        <div class="form-group">
          <label>Especie *</label>
          <select [(ngModel)]="especie" (change)="onEspecieChange()" class="pm-input">
            <option value="Perro">Perro</option>
            <option value="Gato">Gato</option>
            <option value="Ave">Ave</option>
            <option value="Pez">Pez</option>
            <option value="Otro">Otro (Especificar)</option>
          </select>
        </div>

        <!-- Campo Específico si selecciona 'Otro' -->
        <div *ngIf="esOtroEspecie" class="form-group specify-box">
          <label>Especificar Tipo de Animal *</label>
          <input type="text" [(ngModel)]="especieEspecifica" placeholder="Ej: Conejo, Hámster, Tortuga, Caballo..." class="pm-input specify-input" />
        </div>

        <div class="form-group">
          <label>Ubicación Exacta *</label>
          <input type="text" [(ngModel)]="ubicacion" placeholder="Ej: Carrera 15 con Calle 85, Barrio Chapinero..." class="pm-input" />
        </div>

        <!-- FOTO DE EVIDENCIA -->
        <div class="form-group">
          <label class="required-photo-label">
            <ion-icon name="camera-outline"></ion-icon> Foto de Evidencia *
          </label>

          <!-- Previsualización -->
          <div *ngIf="imagenPreview" class="img-preview-box">
            <img [src]="imagenPreview" alt="Vista previa" class="img-preview" />
            <button type="button" class="remove-img-btn" (click)="quitarImagen()">✕ Quitar</button>
          </div>

          <!-- Botón subir desde dispositivo -->
          <div class="upload-area" (click)="fileInput.click()">
            <ion-icon name="cloud-upload-outline"></ion-icon>
            <span>{{ subiendoImagen ? 'Subiendo imagen...' : 'Seleccionar imagen desde el ordenador / dispositivo' }}</span>
            <span class="upload-hint">JPG, PNG, WEBP o GIF</span>
          </div>
          <input #fileInput type="file" accept="image/*" style="display:none"
                 (change)="onArchivoSeleccionado($event)" />

          <!-- O pegar URL -->
          <div class="url-separator">— o pega una URL —</div>
          <input type="text" [(ngModel)]="imagen_evidencia" placeholder="https://..." class="pm-input photo-input"
                 (ngModelChange)="onUrlChanged($event)" />
          <span class="photo-hint">Se requiere adjuntar imagen de prueba para validar la denuncia o avistamiento.</span>
        </div>

        <div class="form-group">
          <label>Detalles y Descripción de la Situación *</label>
          <textarea [(ngModel)]="descripcion" rows="4" placeholder="Describe los hechos, condición de salud del animal o señas de peligro..." class="pm-input"></textarea>
        </div>

        <div class="checkbox-group">
          <label class="custom-checkbox">
            <input type="checkbox" [(ngModel)]="esAnonimo" />
            <span>Enviar de forma anónima (Proteger la identidad del denunciante)</span>
          </label>
        </div>

        <button class="pm-btn-primary full-width" [class.danger-btn]="tipoReporte === 'maltrato'" (click)="enviarReporte()">
          <ion-icon name="paper-plane-outline"></ion-icon>
          {{ tipoReporte === 'maltrato' ? 'Enviar Denuncia Anónima de Maltrato' : 'Enviar Reporte de Avistamiento' }}
        </button>

      </div>
    </ion-content>
  `,
  styles: [`
    .report-content {
      --background: #F4F9FD;
    }
    .report-box {
      padding: 20px;
    }
    .type-selector {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: 10px;
      background: #E0F7FA;
      padding: 6px;
      border-radius: 16px;
      margin-bottom: 16px;
    }
    .type-selector button {
      border: none;
      background: transparent;
      padding: 10px;
      border-radius: 12px;
      font-weight: 700;
      color: #00C2E8;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      font-size: 0.85rem;
    }
    .type-selector button.active {
      background: #FFFFFF;
      color: #101828;
      box-shadow: 0 4px 12px rgba(0, 194, 232, 0.15);
    }
    .type-selector button.danger-tab.active {
      background: #FEF3F2;
      color: #F04438;
      box-shadow: 0 4px 12px rgba(240, 68, 56, 0.15);
    }
    .anonymous-banner {
      display: flex;
      gap: 10px;
      align-items: center;
      background: #E0F7FA;
      color: #00838F;
      padding: 12px;
      border-radius: 14px;
      margin-bottom: 16px;
      font-size: 0.8rem;
      ion-icon {
        font-size: 1.5rem;
      }
      strong {
        display: block;
        font-size: 0.85rem;
      }
      p {
        margin: 2px 0 0 0;
        opacity: 0.85;
      }

      &.alert-danger {
        background: #FEF3F2;
        color: #B42318;
      }
    }
    .canales-atencion-box {
      background: #FEF3F2;
      border: 1px solid #FECDCA;
      border-radius: 14px;
      padding: 14px;
      margin-bottom: 16px;
    }
    .canales-header {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #B42318;
      font-size: 0.9rem;
      margin-bottom: 6px;
      ion-icon { font-size: 1.3rem; }
    }
    .canales-intro {
      font-size: 0.8rem;
      color: #7A271A;
      margin: 0 0 8px 0;
      line-height: 1.3;
    }
    .canales-list {
      display: flex;
      flex-direction: column;
      gap: 6px;
    }
    .canal-item {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.82rem;
      color: #101828;
      background: #FFFFFF;
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid #FEE4E2;
    }
    .canal-badge {
      font-weight: 700;
      font-size: 0.75rem;
      padding: 2px 6px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .canal-badge.emg { background: #FEE4E2; color: #D92D20; }
    .canal-badge.fel { background: #FEF0C7; color: #B54708; }
    .canal-badge.mun { background: #E0F2FE; color: #026AA2; }
    .canales-disclaimer {
      display: block;
      margin-top: 8px;
      font-size: 0.72rem;
      color: #912018;
      font-style: italic;
    }
    .specify-box {
      background: #E0F7FA;
      padding: 12px;
      border-radius: 14px;
    }
    .specify-input {
      border-color: #00C2E8 !important;
    }
    .form-group {
      margin-bottom: 16px;
    }
    .form-group label {
      display: block;
      font-size: 0.85rem;
      font-weight: 700;
      color: #344054;
      margin-bottom: 6px;
    }
    .required-photo-label {
      color: #00C2E8 !important;
      display: flex !important;
      align-items: center;
      gap: 6px;
    }
    .photo-input {
      border-color: #00C2E8 !important;
    }
    .photo-hint {
      font-size: 0.75rem;
      color: #667085;
      margin-top: 4px;
      display: block;
    }
    .pm-input {
      width: 100%;
      padding: 12px 16px;
      border-radius: 12px;
      border: 1px solid #D0D5DD;
      background: #FFFFFF;
      font-size: 0.95rem;
      outline: none;
    }
    .checkbox-group {
      margin-bottom: 20px;
    }
    .custom-checkbox {
      display: flex;
      align-items: center;
      gap: 8px;
      font-size: 0.82rem;
      font-weight: 600;
      color: #344054;
      cursor: pointer;
    }
    .full-width {
      width: 100%;
      margin-top: 10px;
    }
    .danger-btn {
      background: linear-gradient(135deg, #F04438 0%, #FDA29B 100%) !important;
      box-shadow: 0 8px 20px rgba(240, 68, 56, 0.3) !important;
    }
    .upload-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 2px dashed #00C2E8;
      border-radius: 14px;
      padding: 18px 12px;
      cursor: pointer;
      background: #F0FAFE;
      margin: 8px 0 4px;
      transition: background 0.2s;
      ion-icon { font-size: 2rem; color: #00C2E8; }
      span { font-size: 0.85rem; color: #344054; font-weight: 600; text-align: center; }
      .upload-hint { font-size: 0.75rem; color: #98A2B3; font-weight: 400; }
      &:hover { background: #DFF6FD; }
    }
    .img-preview-box {
      position: relative;
      margin-bottom: 10px;
      border-radius: 14px;
      overflow: hidden;
      border: 2px solid #E0F7FA;
    }
    .img-preview {
      width: 100%;
      height: 160px;
      object-fit: cover;
      display: block;
    }
    .remove-img-btn {
      position: absolute;
      top: 8px; right: 8px;
      background: rgba(0,0,0,0.55);
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 4px 10px;
      font-size: 0.78rem;
      cursor: pointer;
    }
    .url-separator {
      text-align: center;
      font-size: 0.75rem;
      color: #98A2B3;
      margin: 8px 0 4px;
    }
  `]
})
export class ReporteModalComponent {
  tipoReporte: 'encontrado' | 'perdido' | 'presunto_abandono' | 'maltrato' = 'encontrado';
  nombre_animal = '';
  especie = 'Perro';
  esOtroEspecie = false;
  especieEspecifica = '';
  ubicacion = '';
  imagen_evidencia = 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=800&q=80';
  imagenPreview: string | null = 'https://images.unsplash.com/photo-1548767797-d8c844163c4c?auto=format&fit=crop&w=800&q=80';
  subiendoImagen = false;
  descripcion = '';
  esAnonimo = false;

  constructor(
    private modalCtrl: ModalController,
    private mascotasService: MascotasService,
    private authService: AuthService
  ) {
    addIcons({ closeCircleOutline, paperPlaneOutline, shieldCheckmarkOutline, warningOutline, cameraOutline, cloudUploadOutline });
  }

  onArchivoSeleccionado(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];

    const reader = new FileReader();
    reader.onload = (e) => {
      this.imagenPreview = e.target?.result as string;
      this.imagen_evidencia = this.imagenPreview;
    };
    reader.readAsDataURL(file);

    this.subiendoImagen = true;
    this.mascotasService.subirImagen(file).subscribe({
      next: (res) => {
        this.subiendoImagen = false;
        if (res.exito && res.url) {
          this.imagen_evidencia = res.url;
          this.imagenPreview = res.url;
        }
      },
      error: () => {
        this.subiendoImagen = false;
      }
    });
  }

  onUrlChanged(url: string) {
    if (url && url.startsWith('http')) {
      this.imagenPreview = url;
    }
  }

  quitarImagen() {
    this.imagenPreview = null;
    this.imagen_evidencia = '';
  }

  onEspecieChange() {
    this.esOtroEspecie = this.especie === 'Otro';
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  enviarReporte() {
    if (!this.nombre_animal.trim() || !this.ubicacion.trim() || !this.descripcion.trim() || !this.imagen_evidencia.trim()) {
      alert('Por favor completa todos los campos, incluyendo la foto de evidencia.');
      return;
    }

    let especieFinal = this.especie;
    if (this.especie === 'Otro') {
      if (!this.especieEspecifica.trim()) {
        alert('Por favor especifica qué tipo de animal es.');
        return;
      }
      especieFinal = this.especieEspecifica.trim();
    }

    const reportante = this.esAnonimo 
      ? 'Anónimo (Reporte Protegido)' 
      : (this.authService.usuarioActual?.nombre || 'Usuario Registrado');

    let prefijo = '[ENCONTRADO]';
    if (this.tipoReporte === 'perdido') prefijo = '[PERDIDO]';
    else if (this.tipoReporte === 'presunto_abandono') prefijo = '[PRESUNTO ABANDONO]';
    else if (this.tipoReporte === 'maltrato') prefijo = '[DENUNCIA MALTRATO]';

    const tituloCompleto = `${prefijo} ${this.nombre_animal.trim()}`;

    this.mascotasService.crearAvistamiento({
      nombre_animal: tituloCompleto,
      especie: especieFinal,
      ubicacion: this.ubicacion,
      descripcion: this.descripcion,
      imagen_evidencia: this.imagen_evidencia,
      nombre_usuario: reportante,
      usuario_id: this.esAnonimo ? undefined : (this.authService.usuarioActual?.id || undefined),
      es_anonimo: this.esAnonimo,
      tipo_reporte: this.tipoReporte
    }).subscribe(() => {
      let mensajeExito = '¡Reporte registrado exitosamente!';
      if (this.tipoReporte === 'encontrado') {
        mensajeExito = '¡Animal registrado como encontrado! Ha iniciado el período oficial de 30 días para buscar a su propietario.';
      } else if (this.tipoReporte === 'presunto_abandono') {
        mensajeExito = '¡Caso registrado como presunto abandono! Pasa a evaluación administrativa por el equipo de protección animal.';
      } else if (this.tipoReporte === 'perdido') {
        mensajeExito = '¡Alerta de mascota perdida registrada! La comunidad ya puede ver el reporte para ayudarte.';
      } else if (this.tipoReporte === 'maltrato') {
        mensajeExito = '¡Reporte de presunto maltrato registrado con éxito! Pasa a evaluación administrativa.\n\nRecuerda los canales oficiales de orientación:\n• Línea 123 (Emergencias)\n• Línea 122 GELMA (Fiscalía General)\n• Inspección de Policía de Protección Animal';
      }

      alert(mensajeExito);
      this.modalCtrl.dismiss();
    });
  }
}
