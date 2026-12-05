import { ChangeDetectorRef, Component, ElementRef, inject, ViewChild } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController, ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, paperPlaneOutline, shieldCheckmarkOutline, warningOutline, cameraOutline, cloudUploadOutline, locationOutline } from 'ionicons/icons';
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
      <div class="report-box animate-slide-up">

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
            <option *ngFor="let especieRegistrada of especiesRegistradas" [value]="especieRegistrada">{{ especieRegistrada }}</option>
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
          <div style="display: flex; gap: 8px; position: relative;">
            <input type="text" [(ngModel)]="ubicacion" (ngModelChange)="buscarSugerenciasUbicacion($event)" placeholder="Ej: Carrera 15 con Calle 85, Barrio Chapinero..." class="pm-input" style="flex: 1;" autocomplete="street-address" />
            <div *ngIf="sugerenciasUbicacion.length" style="position: absolute; z-index: 20; top: 44px; left: 0; right: 48px; max-height: 220px; overflow-y: auto; background: #fff; border: 1px solid var(--color-border); border-radius: 10px; box-shadow: 0 10px 24px rgba(16,24,40,.12);">
              <button *ngFor="let sugerencia of sugerenciasUbicacion" type="button" (click)="seleccionarSugerenciaUbicacion(sugerencia)" style="width: 100%; text-align: left; border: 0; border-bottom: 1px solid #EEF2F6; background: #fff; padding: 10px 12px; color: #344054; cursor: pointer;">
                {{ sugerencia.display_name }}
              </button>
            </div>
            <button type="button" class="pm-btn-outline" (click)="abrirMapaUbicacion()" style="padding: 0 16px; border-radius: 12px; display: flex; align-items: center; justify-content: center; border: 1px solid var(--color-border); background: var(--color-surface); cursor: pointer;" title="Seleccionar en el mapa">
              <ion-icon name="location-outline" style="font-size: 1.2rem; color: var(--color-primary);"></ion-icon>
            </button>
          </div>
          <small *ngIf="lat && lng" style="color: var(--color-text-muted); display: block; margin-top: 4px; font-family: monospace;">Lat: {{ lat | number:'1.4-4' }}, Lng: {{ lng | number:'1.4-4' }}</small>
        </div>

        <div class="form-group">
          <label>Fecha en que ocurrió el hecho *</label>
          <input type="date" [(ngModel)]="fechaOcurrencia" [max]="fechaMaxima" class="pm-input" />
        </div>

        <!-- FOTO DE EVIDENCIA -->
        <div class="form-group">
          <label class="required-photo-label">
            <ion-icon name="camera-outline"></ion-icon> Foto de Evidencia *
          </label>

          <!-- Previsualización -->
          <div *ngIf="imagenPreview" class="img-preview-box">
            <img [src]="imagenPreview" alt="Imagen seleccionada" class="img-preview" (error)="onImagenError()" />
            <button type="button" class="remove-img-btn" (click)="quitarImagen()">✕ Quitar</button>
          </div>
          <p *ngIf="errorImagen" class="photo-hint photo-error" role="alert">{{ errorImagen }}</p>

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

        <button class="pm-btn-primary full-width" [class.danger-btn]="tipoReporte === 'maltrato'"
          [disabled]="subiendoImagen" (click)="enviarReporte()">
          <ion-icon name="paper-plane-outline"></ion-icon>
          {{ tipoReporte === 'maltrato' ? 'Enviar Denuncia Anónima de Maltrato' : 'Enviar Reporte de Avistamiento' }}
        </button>

      </div>
    </ion-content>
  `,
  styles: [`
    .report-content {
      --background: var(--color-bg);
    }
    .report-box {
      padding: var(--space-4);
    }
    .type-selector {
      display: grid;
      grid-template-columns: 1fr 1fr;
      gap: var(--space-2);
      background: var(--color-surface);
      padding: 6px;
      border-radius: var(--radius-lg);
      margin-bottom: var(--space-4);
      border: 1px solid var(--color-border);
    }
    .type-selector button {
      border: none;
      background: transparent;
      padding: 10px;
      border-radius: var(--radius-md);
      font-weight: 700;
      color: var(--color-text-muted);
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      cursor: pointer;
      font-size: 0.85rem;
      transition: transform 300ms var(--ease-spring), background-color var(--transition-fast), color var(--transition-fast), box-shadow var(--transition-fast);
    }
    .type-selector button:active {
      transform: scale(0.95);
    }
    .type-selector button.active {
      background: var(--color-primary-subtle);
      color: var(--color-primary-active);
      box-shadow: var(--shadow-sm);
    }
    .type-selector button.danger-tab.active {
      background: #fef2f2;
      color: var(--color-danger);
      box-shadow: var(--shadow-sm);
    }
    .anonymous-banner {
      display: flex;
      gap: var(--space-3);
      align-items: center;
      background: var(--color-primary-subtle);
      color: var(--color-primary-active);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      margin-bottom: var(--space-4);
      font-size: 0.85rem;
      border: 1px solid #bae6fd;
      ion-icon {
        font-size: 1.8rem;
      }
      strong {
        display: block;
        font-size: 0.9rem;
        font-weight: 800;
        margin-bottom: 2px;
      }
      p {
        margin: 0;
        opacity: 0.9;
      }
      &.alert-danger {
        background: #fef2f2;
        color: var(--color-danger);
        border-color: #fecaca;
      }
    }
    .canales-atencion-box {
      background: #fef2f2;
      border: 1px solid #fecaca;
      border-radius: var(--radius-md);
      padding: var(--space-3);
      margin-bottom: var(--space-4);
    }
    .canales-header {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      color: var(--color-danger);
      font-size: 0.95rem;
      margin-bottom: 6px;
      font-weight: 800;
      ion-icon { font-size: 1.4rem; }
    }
    .canales-intro {
      font-size: 0.85rem;
      color: #7f1d1d;
      margin: 0 0 var(--space-2) 0;
      line-height: 1.4;
    }
    .canales-list {
      display: flex;
      flex-direction: column;
      gap: var(--space-2);
    }
    .canal-item {
      display: flex;
      align-items: center;
      gap: var(--space-2);
      font-size: 0.85rem;
      color: var(--color-text-main);
      background: var(--color-surface);
      padding: 8px 12px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      box-shadow: var(--shadow-sm);
    }
    .canal-badge {
      font-weight: 800;
      font-size: 0.75rem;
      padding: 4px 8px;
      border-radius: var(--radius-sm);
      white-space: nowrap;
    }
    .canal-badge.emg { background: #fee2e2; color: #b91c1c; }
    .canal-badge.fel { background: #fef3c7; color: #b45309; }
    .canal-badge.mun { background: #e0f2fe; color: #0369a1; }
    .canales-disclaimer {
      display: block;
      margin-top: var(--space-3);
      font-size: 0.75rem;
      color: #991b1b;
      font-style: italic;
    }
    .specify-box {
      background: var(--color-primary-subtle);
      padding: var(--space-3);
      border-radius: var(--radius-md);
      border: 1px solid #bae6fd;
    }
    .specify-input {
      border-color: var(--color-primary) !important;
    }
    .form-group {
      margin-bottom: var(--space-4);
    }
    .form-group label {
      display: block;
      font-size: 0.9rem;
      font-weight: 700;
      color: var(--color-text-main);
      margin-bottom: var(--space-2);
    }
    .required-photo-label {
      color: var(--color-primary) !important;
      display: flex !important;
      align-items: center;
      gap: 6px;
    }
    .photo-input {
      border-color: var(--color-primary) !important;
    }
    .photo-hint {
      font-size: 0.8rem;
      color: var(--color-text-muted);
      margin-top: 6px;
      display: block;
    }
    .photo-error {
      color: var(--color-danger, #b42318);
    }
    .pm-input {
      width: 100%;
      padding: 14px 16px;
      border-radius: var(--radius-md);
      border: 1px solid var(--color-border);
      background: var(--color-surface);
      font-size: 0.95rem;
      outline: none;
      color: var(--color-text-main);
      transition: border-color var(--transition-fast), box-shadow var(--transition-fast);
      &:focus {
        border-color: var(--color-primary);
        box-shadow: 0 0 0 3px var(--color-primary-subtle);
      }
    }
    .checkbox-group {
      margin-bottom: var(--space-5);
    }
    .custom-checkbox {
      display: flex;
      align-items: flex-start;
      gap: var(--space-2);
      font-size: 0.9rem;
      font-weight: 600;
      color: var(--color-text-main);
      cursor: pointer;
      line-height: 1.4;
      input {
        margin-top: 2px;
      }
    }
    .full-width {
      width: 100%;
    }
    .danger-btn {
      background: var(--color-danger) !important;
      color: white !important;
    }
    .upload-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 2px dashed var(--color-primary);
      border-radius: var(--radius-md);
      padding: 24px 16px;
      cursor: pointer;
      background: var(--color-primary-subtle);
      margin: 8px 0;
      transition: background var(--transition-fast);
      ion-icon { font-size: 2.2rem; color: var(--color-primary); }
      span { font-size: 0.9rem; color: var(--color-text-main); font-weight: 700; text-align: center; }
      .upload-hint { font-size: 0.8rem; color: var(--color-text-muted); font-weight: 500; }
      @media (hover: hover) {
        &:hover { background: #bae6fd; }
      }
    }
    .img-preview-box {
      position: relative;
      margin-bottom: var(--space-3);
      border-radius: var(--radius-md);
      overflow: hidden;
      border: 2px solid var(--color-border);
      box-shadow: var(--shadow-sm);
    }
    .img-preview {
      width: 100%;
      height: 200px;
      object-fit: cover;
      display: block;
    }
    .remove-img-btn {
      position: absolute;
      top: 8px; right: 8px;
      background: rgba(0,0,0,0.6);
      color: white;
      border: none;
      border-radius: var(--radius-sm);
      padding: 6px 12px;
      font-size: 0.8rem;
      font-weight: 700;
      cursor: pointer;
      backdrop-filter: blur(4px);
      transition: transform 300ms var(--ease-spring);
    }
    .remove-img-btn:active { transform: scale(0.92); }
    .url-separator {
      text-align: center;
      font-size: 0.85rem;
      font-weight: 600;
      color: var(--color-text-muted);
      margin: var(--space-3) 0;
    }
  `]
})
export class ReporteModalComponent {
  private cdr = inject(ChangeDetectorRef);
  tipoReporte: 'encontrado' | 'perdido' | 'presunto_abandono' | 'maltrato' = 'encontrado';
  nombre_animal = '';
  especie = 'Perro';
  especiesRegistradas = ['Caballo', 'Iguana'];
  esOtroEspecie = false;
  especieEspecifica = '';
  ubicacion = '';
  lat: number | undefined;
  lng: number | undefined;
  sugerenciasUbicacion: Array<{ display_name: string; lat: string; lon: string }> = [];
  private temporizadorUbicacion: ReturnType<typeof setTimeout> | undefined;
  imagen_evidencia = '';
  imagenPreview: string | null = null;
  errorImagen: string | null = null;
  subiendoImagen = false;
  private versionSubidaImagen = 0;
  descripcion = '';
  esAnonimo = false;
  fechaOcurrencia = '';
  fechaMaxima = '';

  constructor(
    private modalCtrl: ModalController,
    private alertCtrl: AlertController,
    private mascotasService: MascotasService,
    private authService: AuthService
  ) {
    addIcons({ closeCircleOutline, paperPlaneOutline, shieldCheckmarkOutline, warningOutline, cameraOutline, cloudUploadOutline, locationOutline });
    this.fechaOcurrencia = this.fechaLocal(new Date());
    this.fechaMaxima = this.fechaOcurrencia;
    this.esAnonimo = !this.authService.usuarioActual;
    this.mascotasService.obtenerEspeciesRegistradas().subscribe({
      next: especies => {
        const opciones = new Map<string, string>();
        [...this.especiesRegistradas, ...especies].forEach(especie => {
          const nombre = especie.trim();
          const clave = nombre.toLocaleLowerCase();
          if (!opciones.has(clave)) opciones.set(clave, nombre);
        });
        this.especiesRegistradas = Array.from(opciones.values()).sort((a, b) => a.localeCompare(b, 'es'));
        this.cdr.detectChanges();
      }
    });
  }

  private fechaLocal(fecha: Date): string {
    const mes = String(fecha.getMonth() + 1).padStart(2, '0');
    const dia = String(fecha.getDate()).padStart(2, '0');
    return `${fecha.getFullYear()}-${mes}-${dia}`;
  }

  onArchivoSeleccionado(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    input.value = '';

    const version = ++this.versionSubidaImagen;
    this.errorImagen = null;
    this.imagenPreview = null;
    this.imagen_evidencia = '';
    this.subiendoImagen = true;
    const reader = new FileReader();
    reader.onload = (e) => {
      const resultado = e.target?.result;
      if (version === this.versionSubidaImagen && this.subiendoImagen && typeof resultado === 'string') {
        this.imagenPreview = resultado;
        this.cdr.detectChanges();
      }
    };
    reader.onerror = () => {
      if (version === this.versionSubidaImagen) {
        this.errorImagen = 'No se pudo leer el archivo seleccionado.';
        this.cdr.detectChanges();
      }
    };
    reader.readAsDataURL(file);

    this.mascotasService.subirImagen(file).subscribe({
      next: (res) => {
        if (version !== this.versionSubidaImagen) return;
        this.subiendoImagen = false;
        if (res.exito && res.url) {
          this.imagen_evidencia = res.url;
          this.imagenPreview = res.url;
          this.errorImagen = null;
        } else {
          this.imagen_evidencia = '';
          this.imagenPreview = null;
          this.errorImagen = res.mensaje || 'No se pudo subir la imagen. Inténtalo de nuevo.';
        }
        this.cdr.detectChanges();
      },
      error: (error) => {
        if (version !== this.versionSubidaImagen) return;
        this.subiendoImagen = false;
        this.imagen_evidencia = '';
        this.imagenPreview = null;
        this.errorImagen = error?.error?.mensaje || 'No se pudo subir la imagen. Inténtalo de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  onUrlChanged(url: string) {
    this.versionSubidaImagen++;
    this.subiendoImagen = false;
    this.errorImagen = null;
    const urlLimpia = url.trim();
    this.imagenPreview = this.esUrlHttpValida(urlLimpia) ? urlLimpia : null;
  }

  quitarImagen() {
    this.versionSubidaImagen++;
    this.subiendoImagen = false;
    this.errorImagen = null;
    this.imagenPreview = null;
    this.imagen_evidencia = '';
  }

  onImagenError() {
    this.imagenPreview = null;
    this.errorImagen = 'No se pudo mostrar la imagen. Selecciónala nuevamente o revisa la URL.';
    this.cdr.detectChanges();
  }

  private esUrlHttpValida(url: string): boolean {
    try {
      const parsed = new URL(url);
      return (parsed.protocol === 'http:' || parsed.protocol === 'https:') && !!parsed.hostname;
    } catch {
      return false;
    }
  }

  onEspecieChange() {
    this.esOtroEspecie = this.especie === 'Otro';
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  enviarReporte() {
    if (this.subiendoImagen) {
      alert('Espera a que termine la carga de la imagen.');
      return;
    }
    if (!this.nombre_animal.trim() || !this.ubicacion.trim() || !this.descripcion.trim()
      || !this.imagen_evidencia.trim() || !this.imagenPreview) {
      alert('Por favor completa todos los campos, incluyendo la foto de evidencia.');
      return;
    }
    if (!this.fechaOcurrencia || this.fechaOcurrencia > this.fechaMaxima) {
      alert('Selecciona una fecha válida que no sea futura.');
      return;
    }

    const usuarioActual = this.authService.usuarioActual;
    if (!this.esAnonimo && !usuarioActual) {
      alert('Inicia sesión para que tu nombre aparezca en el reporte, o selecciona la opción anónima.');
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

    let prefijo = '[ENCONTRADO]';
    if (this.tipoReporte === 'perdido') prefijo = '[PERDIDO]';
    else if (this.tipoReporte === 'presunto_abandono') prefijo = '[PRESUNTO ABANDONO]';
    else if (this.tipoReporte === 'maltrato') prefijo = '[DENUNCIA MALTRATO]';

    const tituloCompleto = `${prefijo} ${this.nombre_animal.trim()}`;

    const datosParaVerificar = {
      nombre: this.nombre_animal.trim(),
      especie: especieFinal,
      ubicacion: this.ubicacion,
      descripcion: this.descripcion,
      imagen: this.imagen_evidencia,
      foto: this.imagen_evidencia
    };

    // 1. Comprobar si existen reportes anteriores de esa misma mascota
    this.mascotasService.verificarCoincidencia(datosParaVerificar).subscribe({
      next: async resCoinc => {
        if (resCoinc?.exito !== true) {
          alert('No fue posible comprobar si la mascota ya está registrada. Inténtalo nuevamente.');
          return;
        }

        if (resCoinc.coincidencia && resCoinc.mascota_existente) {
          const match = resCoinc.mascota_existente;
          const decision = await this.confirmarCoincidencia(match);

          if (decision === 'misma') {
            const updaterId = this.esAnonimo ? null : (this.authService.usuarioActual?.id || null);
            this.mascotasService.actualizarUbicacionMascota({
              animal_id: match.id,
              nueva_ubicacion: this.ubicacion,
              lat: this.lat,
              lng: this.lng,
              usuario_id: updaterId,
              observacion: `Avistamiento/Actualización: ${this.descripcion}`,
              tipo_reporte: this.tipoReporte,
              es_anonimo: this.esAnonimo,
              imagen: this.imagen_evidencia,
              fecha_avistamiento: this.fechaOcurrencia
            }).subscribe((resUpd: any) => {
              if (resUpd && resUpd.exito) {
                alert(resUpd.ubicacion_actualizada
                  ? `Se registró el nuevo reporte de ${match.nombre} y se actualizó su ubicación.`
                  : `Se registró el nuevo reporte de ${match.nombre}. La ubicación no cambió.`);
                this.modalCtrl.dismiss({ reload: true, tipoReporte: this.tipoReporte });
              } else {
                alert('Error al actualizar la ubicación: ' + (resUpd?.mensaje || 'Error desconocido'));
              }
            });
            return;
          }

          if (decision !== 'diferente') {
            return;
          }
        }

        // 2. Si no hay coincidencia o se indicó que es diferente: crear nuevo reporte
        this.mascotasService.crearAvistamiento({
          nombre_animal: tituloCompleto,
          especie: especieFinal,
          ubicacion: this.ubicacion,
          lat: this.lat,
          lng: this.lng,
          descripcion: this.descripcion,
          imagen_evidencia: this.imagen_evidencia,
          usuario_id: this.esAnonimo ? undefined : usuarioActual?.id,
          es_anonimo: this.esAnonimo,
          tipo_reporte: this.tipoReporte,
          fecha_avistamiento: this.fechaOcurrencia
        }).subscribe(res => {
          if (res?.exito !== true) {
            alert(res?.mensaje || res?.error || 'No se pudo guardar el reporte en la base de datos. Inténtalo nuevamente.');
            return;
          }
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
          this.modalCtrl.dismiss({ reload: true, tipoReporte: this.tipoReporte });
        });
      },
      error: () => alert('No fue posible comprobar si la mascota ya está registrada. Inténtalo nuevamente.')
    });
  }

  private async confirmarCoincidencia(match: {
    nombre?: string;
    especie?: string;
    raza?: string;
    sexo?: string;
    genero?: string;
    estado?: string;
    ubicacion?: string;
    imagen?: string;
    foto?: string;
  }): Promise<'misma' | 'diferente' | undefined> {
    const detalles = [
      match.nombre || 'Nombre no especificado',
      `${match.especie || 'Especie no especificada'} · ${match.raza || 'Raza no especificada'}`,
      `Sexo: ${match.sexo || match.genero || 'No especificado'}`,
      `Estado: ${match.estado || 'No especificado'}`,
      `Ubicación: ${match.ubicacion || 'No especificada'}`
    ].join('\n');
    const alert = await this.alertCtrl.create({
      header: 'Posible mascota registrada',
      message: `${detalles}\n\nEncontramos esta mascota registrada en PetMatch. ¿Confirmas que se trata del mismo animal?`,
      buttons: [
        { text: 'Sí, es la misma mascota', role: 'misma' },
        { text: 'No, es otra mascota', role: 'diferente' }
      ]
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'misma' || role === 'diferente' ? role : undefined;
  }

  buscarSugerenciasUbicacion(texto: string) {
    this.ubicacion = texto;
    this.sugerenciasUbicacion = [];
    if (this.temporizadorUbicacion) clearTimeout(this.temporizadorUbicacion);

    const consulta = texto.trim();
    if (consulta.length < 3) return;

    this.temporizadorUbicacion = setTimeout(async () => {
      try {
        const url = `https://nominatim.openstreetmap.org/search?format=json&addressdetails=1&accept-language=es&countrycodes=co&limit=5&q=${encodeURIComponent(consulta)}`;
        const response = await fetch(url);
        const resultados = await response.json();
        this.sugerenciasUbicacion = Array.isArray(resultados) ? resultados : [];
        this.cdr.detectChanges();
      } catch {
        this.sugerenciasUbicacion = [];
      }
    }, 400);
  }

  seleccionarSugerenciaUbicacion(sugerencia: { display_name: string; lat: string; lon: string }) {
    this.ubicacion = sugerencia.display_name;
    this.lat = Number(sugerencia.lat);
    this.lng = Number(sugerencia.lon);
    this.sugerenciasUbicacion = [];
    this.cdr.detectChanges();
  }

  async abrirMapaUbicacion() {
    const { MapaPage } = await import('../../mapa/mapa.page');
    const modal = await this.modalCtrl.create({
      component: MapaPage,
      componentProps: {
        modoSeleccion: true,
        startLat: this.lat,
        startLng: this.lng
      },
      cssClass: 'map-picker-modal'
    });

    await modal.present();
    const { data } = await modal.onDidDismiss();
    
    if (data && data.lat !== undefined && data.lng !== undefined) {
      this.lat = data.lat;
      this.lng = data.lng;
      this.ubicacion = `Ubicación en el mapa (${this.lat!.toFixed(4)}, ${this.lng!.toFixed(4)})`;
      this.cdr.detectChanges();
      
      // Intentar obtener dirección aproximada
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${this.lat}&lon=${this.lng}&zoom=16`);
        const json = await response.json();
        if (json && json.display_name) {
          // Extraemos partes más relevantes (barrio, municipio)
          const parts = json.display_name.split(',').slice(0, 3);
          this.ubicacion = parts.join(', ');
        } else {
          this.ubicacion = `Ubicación en el mapa (${this.lat!.toFixed(4)}, ${this.lng!.toFixed(4)})`;
        }
      } catch (e) {
        console.warn('No se pudo obtener dirección:', e);
        this.ubicacion = `Ubicación en el mapa (${this.lat!.toFixed(4)}, ${this.lng!.toFixed(4)})`;
      }
      this.cdr.detectChanges();
    }
  }
}
