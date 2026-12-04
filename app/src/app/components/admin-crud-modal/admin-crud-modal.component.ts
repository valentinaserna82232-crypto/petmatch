import { Component, Input, OnInit, ElementRef, ViewChild, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { AlertController, ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, saveOutline, trashOutline, cloudUploadOutline, imageOutline, locationOutline } from 'ionicons/icons';
import { Mascota, MascotasService } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';

@Component({
  selector: 'app-admin-crud-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF; color: #1D2939;">
        <ion-title style="font-weight: 800; font-size: 1.2rem;">
          {{ mascotaExistente ? 'Modificar Mascota (CRUD)' : 'Registrar Mascota' }}
        </ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="form-content">
      <div class="form-container">
        
        <div class="form-group col-span-2">
          <label>Nombre de la Mascota *</label>
          <input type="text" [(ngModel)]="form.nombre" placeholder="Ej: Buddy, Max, Luna..." class="pm-input" />
        </div>

        <div class="form-group col-span-1">
          <label>Especie *</label>
          <select [(ngModel)]="form.especie" (change)="onEspecieChange()" class="pm-input">
            <option value="Perro">Perro</option>
            <option value="Gato">Gato</option>
            <option value="Ave">Ave</option>
            <option value="Pez">Pez</option>
            <option value="Otro">Otro (Especificar)</option>
          </select>
        </div>

        <div class="form-group col-span-1">
          <label>Sexo *</label>
          <select [(ngModel)]="form.genero" class="pm-input">
            <option value="Macho">Macho</option>
            <option value="Hembra">Hembra</option>
          </select>
        </div>

        <!-- Campo Específico si selecciona 'Otro' -->
        <div *ngIf="esOtroEspecie" class="form-group col-span-4 specify-box">
          <label>Especificar Tipo de Animal *</label>
          <input type="text" [(ngModel)]="especieEspecifica" placeholder="Ej: Conejo, Hámster, Tortuga, Caballo..." class="pm-input specify-input" />
        </div>

        <div class="form-group col-span-2">
          <label>Edad</label>
          <input type="text" [(ngModel)]="form.edad" placeholder="Ej: 2 años, 6 meses" class="pm-input" />
        </div>
        <div class="form-group col-span-2">
          <label>Peso</label>
          <input type="text" [(ngModel)]="form.peso" placeholder="Ej: 4Kg, 150g" class="pm-input" />
        </div>

        <div class="form-group col-span-2">
          <label>Raza o Detalles Cortos</label>
          <input type="text" [(ngModel)]="form.raza" placeholder="Ej: Mestizo, Cavapoo, Criollo..." class="pm-input" />
        </div>

        <div class="form-group col-span-2">
          <label>Estado de Vacunación</label>
          <input type="text" [(ngModel)]="form.vacunado" placeholder="Ej: Vacunación completa, En proceso" class="pm-input" />
        </div>

        <div class="form-group col-span-2">
          <label>Ubicación / Ciudad</label>
          <div style="display: flex; gap: 8px; position: relative;">
            <input type="text" [(ngModel)]="form.ubicacion" (ngModelChange)="buscarSugerenciasUbicacion($event)" placeholder="Ej: Rionegro, Medellín, Bogotá..." class="pm-input" style="flex: 1;" autocomplete="street-address" />
            <div *ngIf="sugerenciasUbicacion.length" style="position: absolute; z-index: 20; top: 44px; left: 0; right: 48px; max-height: 220px; overflow-y: auto; background: #fff; border: 1px solid #D0D5DD; border-radius: 10px; box-shadow: 0 10px 24px rgba(16,24,40,.12);">
              <button *ngFor="let sugerencia of sugerenciasUbicacion" type="button" (click)="seleccionarSugerenciaUbicacion(sugerencia)" style="width: 100%; text-align: left; border: 0; border-bottom: 1px solid #EEF2F6; background: #fff; padding: 10px 12px; color: #344054; cursor: pointer;">
                {{ sugerencia.display_name }}
              </button>
            </div>
            <button type="button" class="pm-btn-outline" (click)="abrirMapaUbicacion()" style="padding: 0 16px; border-radius: 12px; display: flex; align-items: center; justify-content: center; border: 1px solid #D0D5DD; background: #fff; cursor: pointer;" title="Seleccionar en el mapa">
              <ion-icon name="location-outline" style="font-size: 1.2rem; color: var(--color-primary);"></ion-icon>
            </button>
          </div>
          <small *ngIf="form.lat && form.lng" style="color: #667085; display: block; margin-top: 4px; font-family: monospace;">Lat: {{ form.lat | number:'1.4-4' }}, Lng: {{ form.lng | number:'1.4-4' }}</small>
        </div>
        
        <div class="form-group col-span-2">
          <label>Cuidador o Fundación Responsable</label>
          <input type="text" [(ngModel)]="form.responsable_nombre" placeholder="Nombre de contacto o fundación" class="pm-input" />
        </div>

        <!-- TIPO DE CASO (Sistema de Estados) -->
        <div class="form-group col-span-4">
          <label>📋 Tipo de Caso *</label>
          <select [(ngModel)]="form.tipo_caso" (ngModelChange)="onTipoCasoChange($event)" class="pm-input">
            <option value="adopcion_directa">🏠 Adopción Directa (Animal disponible para adoptar)</option>
            <option value="encontrado">🔍 Animal Encontrado (búsqueda de propietario, 30 días)</option>
            <option value="perdido">📢 Animal Perdido (Reportado por propietario)</option>
            <option value="presunto_abandono">⚠️ Presunto Abandono (En evaluación)</option>
            <option value="maltrato">⚠️ Presunto Maltrato Animal (En evaluación)</option>
          </select>
          <small class="tipo-hint" *ngIf="form.tipo_caso === 'encontrado'">
            ⏱ Se activará automáticamente el contador de 30 días de búsqueda de propietario.
          </small>
          <small class="tipo-hint" *ngIf="form.tipo_caso === 'presunto_abandono'">
            ⚠️ El caso quedará "En evaluación" hasta revisión administrativa.
          </small>
          <small class="tipo-hint" *ngIf="form.tipo_caso === 'maltrato'">
            ⚠️ Caso especial de presunto maltrato. Quedará "En evaluación" para revisión administrativa.
          </small>

          <!-- CANALES DE ORIENTACIÓN OFICIALES ANTE PRESUNTO MALTRATO -->
          <div *ngIf="form.tipo_caso === 'maltrato'" class="canales-atencion-box">
            <div class="canales-header">
              <ion-icon name="warning-outline"></ion-icon>
              <strong>Canales Oficiales de Orientación y Denuncia</strong>
            </div>
            <p class="canales-intro">Ante presunto maltrato animal, ten en cuenta los canales oficiales de atención:</p>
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
            <small class="canales-disclaimer">Nota de orientación: PetMatch no sustituye la denuncia ante las autoridades competentes.</small>
          </div>
        </div>

        <div class="form-group col-span-4">
          <label>Descripción de la Mascota *</label>
          <textarea [(ngModel)]="form.descripcion" rows="5" placeholder="Describe la personalidad, estado de salud y condiciones del animal..." class="pm-input"></textarea>
        </div>

        <!-- IMAGEN: subir desde dispositivo o pegar URL -->
        <div class="form-group col-span-4">
          <label>Imagen de la Mascota *</label>

          <!-- Previsualización -->
          <div *ngIf="imagenPreview" class="img-preview-box">
            <img [src]="imagenPreview" alt="Imagen seleccionada" class="img-preview" (error)="onImagenError()" />
            <button type="button" class="remove-img-btn" (click)="quitarImagen()">✕ Quitar foto</button>
          </div>
          <p *ngIf="errorImagen" class="image-error" role="alert">{{ errorImagen }}</p>

          <!-- Botón subir desde dispositivo -->
          <div class="upload-area" (click)="fileInput.click()">
            <ion-icon name="cloud-upload-outline"></ion-icon>
            <span>{{ subiendoImagen ? 'Subiendo imagen...' : 'Seleccionar imagen desde el ordenador / dispositivo' }}</span>
            <span class="upload-hint">JPG, PNG, WEBP o GIF</span>
          </div>
          <input #fileInput type="file" accept="image/*" style="display:none"
                 (change)="onArchivoSeleccionado($event)" />

          <!-- O pegar URL manualmente -->
          <div class="url-separator">— o ingresa una URL —</div>
          <input type="text" [(ngModel)]="form.imagen" placeholder="https://..." class="pm-input"
                 (ngModelChange)="onUrlChanged($event)" />
        </div>

        <div class="form-actions col-span-4">
          <button *ngIf="mascotaExistente" class="pm-btn-danger full-btn" (click)="eliminar()">
            <ion-icon name="trash-outline"></ion-icon>
            Eliminar Registro (Delete)
          </button>
          
          <button class="pm-btn-primary full-btn" [disabled]="subiendoImagen" (click)="guardar()">
            <ion-icon name="save-outline"></ion-icon>
            {{ mascotaExistente ? 'Guardar Cambios (Update)' : 'Publicar Mascota' }}
          </button>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .form-content {
      --background: #F4F9FD;
    }
    .form-container {
      padding: 24px 20px;
      display: grid;
      grid-template-columns: repeat(2, 1fr);
      gap: 16px;
    }
    .form-group {
      margin-bottom: 0;
    }
    .col-span-1 { grid-column: span 1; }
    .col-span-2, .col-span-3, .col-span-4 { grid-column: span 2; }

    @media (max-width: 500px) {
      .form-container {
        grid-template-columns: 1fr;
        padding: 16px 12px;
        gap: 12px;
      }
      .col-span-1, .col-span-2, .col-span-3, .col-span-4 {
        grid-column: span 1;
      }
    }

    .form-group label {
      display: block;
      font-size: 0.9rem;
      font-weight: 700;
      color: #344054;
      margin-bottom: 8px;
    }
    .specify-box {
      background: #E0F7FA;
      padding: 16px;
      border-radius: 14px;
    }
    .specify-input {
      border-color: #00C2E8 !important;
    }
    .pm-input {
      width: 100%;
      padding: 14px 16px;
      border-radius: 12px;
      border: 1px solid #D0D5DD;
      background: #FFFFFF;
      font-size: 1rem;
      color: #101828;
      outline: none;
    }
    .form-actions {
      display: flex;
      gap: 16px;
      justify-content: flex-end;
      align-items: center;
      margin-top: 10px;
    }
    .full-btn {
      padding: 16px 32px;
      font-size: 1.05rem;
    }
    .mt-2 {
      margin-top: 12px;
    }
    .upload-area {
      display: flex;
      flex-direction: column;
      align-items: center;
      justify-content: center;
      gap: 6px;
      border: 2px dashed #00C2E8;
      border-radius: 14px;
      padding: 24px 12px;
      cursor: pointer;
      background: #F0FAFE;
      margin: 8px 0 4px;
      transition: background 0.2s;
      ion-icon { font-size: 2.5rem; color: #00C2E8; }
      span { font-size: 1rem; color: #344054; font-weight: 600; text-align: center; }
      .upload-hint { font-size: 0.85rem; color: #98A2B3; font-weight: 400; }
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
      height: 250px;
      object-fit: cover;
      display: block;
    }
    .image-error {
      color: #b42318;
      font-size: 0.85rem;
      margin: 6px 0;
    }
    .remove-img-btn {
      position: absolute;
      top: 12px; right: 12px;
      background: rgba(0,0,0,0.65);
      color: #fff;
      border: none;
      border-radius: 8px;
      padding: 6px 14px;
      font-size: 0.85rem;
      cursor: pointer;
    }
    .url-separator {
      text-align: center;
      font-size: 0.85rem;
      color: #98A2B3;
      margin: 12px 0 6px;
    }
    .tipo-hint {
      display: block;
      margin-top: 8px;
      font-size: 0.85rem;
      color: #667085;
      font-style: italic;
    }
    .canales-atencion-box {
      background: #FEF3F2;
      border: 1px solid #FECDCA;
      border-radius: 14px;
      padding: 16px;
      margin-top: 12px;
    }
    .canales-header {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #B42318;
      font-size: 1rem;
      margin-bottom: 8px;
      ion-icon { font-size: 1.5rem; }
    }
    .canales-intro {
      font-size: 0.9rem;
      color: #7A271A;
      margin: 0 0 10px 0;
      line-height: 1.4;
    }
    .canales-list {
      display: flex;
      flex-direction: column;
      gap: 8px;
    }
    .canal-item {
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.9rem;
      color: #101828;
      background: #FFFFFF;
      padding: 8px 12px;
      border-radius: 8px;
      border: 1px solid #FEE4E2;
    }
    .canal-badge {
      font-weight: 700;
      font-size: 0.8rem;
      padding: 3px 8px;
      border-radius: 6px;
      white-space: nowrap;
    }
    .canal-badge.emg { background: #FEE4E2; color: #D92D20; }
    .canal-badge.fel { background: #FEF0C7; color: #B54708; }
    .canal-badge.mun { background: #E0F2FE; color: #026AA2; }
    .canales-disclaimer {
      display: block;
      margin-top: 12px;
      font-size: 0.8rem;
      color: #912018;
      font-style: italic;
    }

    /* RESPONSIVE GRID */
    @media (max-width: 992px) {
      .form-container {
        grid-template-columns: repeat(2, 1fr);
        padding: 30px;
      }
      .col-span-4, .col-span-3 { grid-column: span 2; }
    }
    @media (max-width: 768px) {
      .form-container {
        grid-template-columns: 1fr;
        padding: 20px;
        gap: 16px;
      }
      .col-span-1, .col-span-2, .col-span-3, .col-span-4 { grid-column: span 1; }
      .form-actions { flex-direction: column; }
      .form-actions button { width: 100%; }
    }
  `]
})
export class AdminCrudModalComponent implements OnInit {
  @Input() mascotaExistente?: Mascota;
  @ViewChild('fileInput') fileInputRef!: ElementRef<HTMLInputElement>;

  esOtroEspecie = false;
  especieEspecifica = '';
  imagenPreview: string | null = null;
  errorImagen: string | null = null;
  subiendoImagen = false;
  private versionSubidaImagen = 0;
  sugerenciasUbicacion: Array<{ display_name: string; lat: string; lon: string }> = [];
  private temporizadorUbicacion: ReturnType<typeof setTimeout> | undefined;

  form: any = {
    nombre: '',
    especie: 'Perro',
    raza: '',
    genero: 'Macho',
    edad: '1 año',
    peso: '4Kg',
    vacunado: 'Al día',
    descripcion: '',
    ubicacion: '',
    lat: undefined,
    lng: undefined,
    imagen: '',
    responsable_nombre: 'Fundación PetMatch',
    tipo_caso: 'adopcion_directa',
    estado: 'Disponible para adopción'
  };

  constructor(
    private modalCtrl: ModalController,
    private alertCtrl: AlertController,
    private mascotasService: MascotasService,
    public authService: AuthService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ closeCircleOutline, saveOutline, trashOutline, cloudUploadOutline, imageOutline, locationOutline });
  }

  ngOnInit() {
    if (this.mascotaExistente) {
      this.form = { ...this.mascotaExistente };
      this.imagenPreview = this.form.imagen || this.form.foto || null;
      if (['Perro', 'Gato', 'Ave', 'Pez', 'Dog', 'Cat', 'Bird', 'Fish'].includes(this.form.especie)) {
        this.esOtroEspecie = false;
      } else {
        this.esOtroEspecie = true;
        this.especieEspecifica = this.form.especie;
        this.form.especie = 'Otro';
      }
    }
  }

  onEspecieChange() {
    this.esOtroEspecie = this.form.especie === 'Otro';
  }

  onTipoCasoChange(tipo: string) {
    switch (tipo) {
      case 'encontrado':
        this.form.estado = 'Buscando propietario';
        break;
      case 'presunto_abandono':
        this.form.estado = 'En evaluación';
        break;
      case 'maltrato':
        this.form.estado = 'En evaluación';
        break;
      case 'perdido':
        this.form.estado = 'Buscando propietario';
        break;
      default:
        this.form.estado = 'Disponible para adopción';
    }
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  onArchivoSeleccionado(event: Event) {
    const input = event.target as HTMLInputElement;
    if (!input.files || input.files.length === 0) return;
    const file = input.files[0];
    input.value = '';

    const version = ++this.versionSubidaImagen;
    this.errorImagen = null;
    this.form.imagen = '';
    this.imagenPreview = null;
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
      next: res => {
        if (version !== this.versionSubidaImagen) return;
        this.subiendoImagen = false;
        if (res.exito && res.url) {
          this.form.imagen = res.url;
          this.imagenPreview = res.url;
          this.errorImagen = null;
        } else {
          this.form.imagen = '';
          this.imagenPreview = null;
          this.errorImagen = res.mensaje || 'No se pudo subir la imagen. Inténtalo de nuevo.';
        }
        this.cdr.detectChanges();
      },
      error: error => {
        if (version !== this.versionSubidaImagen) return;
        this.subiendoImagen = false;
        this.form.imagen = '';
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
    this.form.imagen = '';
    if (this.fileInputRef) this.fileInputRef.nativeElement.value = '';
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

  guardar() {
    if (this.subiendoImagen) {
      alert('Espera a que termine la carga de la imagen.');
      return;
    }
    if (!this.form.nombre.trim()) {
      alert('Por favor escribe el nombre de la mascota');
      return;
    }
    if (!this.form.imagen?.trim() || !this.imagenPreview) {
      alert('Selecciona y espera a que se cargue una imagen antes de publicar la mascota.');
      return;
    }

    let especieFinal = this.form.especie;
    if (this.form.especie === 'Otro') {
      if (!this.especieEspecifica.trim()) {
        alert('Por favor especifica qué tipo de animal es.');
        return;
      }
      especieFinal = this.especieEspecifica.trim();
    }

    const payload = {
      ...this.form,
      especie: especieFinal
    };

    if (this.mascotaExistente && this.mascotaExistente.id) {
      this.mascotasService.actualizarMascota(this.mascotaExistente.id, payload).subscribe((res: any) => {
        if (res && res.exito === false) {
          alert('Error al modificar: ' + res.mensaje);
        } else {
          alert('Mascota modificada con éxito');
          this.modalCtrl.dismiss({ reload: true });
        }
      });
    } else {
      // 1. Verificar si ya existe una mascota coincidente registrada (detección inteligente)
      this.mascotasService.verificarCoincidencia(payload).subscribe({
        next: async resCoinc => {
          if (resCoinc?.exito !== true) {
            alert('No fue posible comprobar si la mascota ya está registrada. Inténtalo nuevamente.');
            return;
          }

          if (resCoinc.coincidencia && resCoinc.mascota_existente) {
            const match = resCoinc.mascota_existente;
            const decision = await this.confirmarCoincidencia(match);

            if (decision === 'misma' && payload.tipo_caso === 'adopcion_directa') {
              alert('La mascota ya se encuentra registrada. No se creó una nueva publicación de adopción.');
              return;
            }

            if (decision === 'misma') {
              const updaterId = this.authService.usuarioActual?.id;
              this.mascotasService.actualizarUbicacionMascota({
                animal_id: match.id,
                nueva_ubicacion: payload.ubicacion || 'Ubicación actualizada',
                lat: payload.lat,
                lng: payload.lng,
                usuario_id: updaterId,
                observacion: `Ubicación actualizada por reporte de usuario: ${payload.descripcion || ''}`,
                imagen: payload.imagen,
                tipo_reporte: payload.tipo_caso
              }).subscribe((resUpd: any) => {
                if (resUpd && resUpd.exito) {
                  alert(resUpd.ubicacion_actualizada
                    ? `Se registró el nuevo reporte de ${match.nombre} y se actualizó su ubicación.`
                    : `Se registró el nuevo reporte de ${match.nombre}. La ubicación no cambió.`);
                  this.modalCtrl.dismiss({ reload: true });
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

          // Solo una mascota diferente confirmada puede crear un registro independiente.
          this.mascotasService.agregarMascota(payload).subscribe(res => {
            if (res?.exito !== true) {
              alert(res?.mensaje || 'No se pudo guardar la mascota en la base de datos. Inténtalo nuevamente.');
              return;
            }
            let msg = 'Mascota registrada con éxito en TablePlus / MySQL';
            if (payload.tipo_caso === 'maltrato') {
              msg = '¡Caso de presunto maltrato registrado con éxito! Pasa a evaluación administrativa.\n\nRecuerda los canales oficiales de orientación:\n• Línea 123 (Emergencias)\n• Línea 122 GELMA (Fiscalía General)\n• Inspección de Policía de Protección Animal';
            }
            alert(msg);
            this.modalCtrl.dismiss({ reload: true });
          });
        },
        error: () => alert('No fue posible comprobar si la mascota ya está registrada. Inténtalo nuevamente.')
      });
    }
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
    const escaparHtml = (value: string | undefined) => (value || 'No especificado').replace(/[&<>"']/g, char => ({
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    }[char] as string));
    const foto = match.imagen || match.foto || '';
    const fotoSegura = /^(https?:\/\/|\/|assets\/)/i.test(foto) ? escaparHtml(foto) : '';
    const detalles = [
      `<strong>${escaparHtml(match.nombre)}</strong>`,
      `${escaparHtml(match.especie)} · ${escaparHtml(match.raza)}`,
      `Sexo: ${escaparHtml(match.sexo || match.genero)}`,
      `Estado: ${escaparHtml(match.estado)}`,
      `Ubicación: ${escaparHtml(match.ubicacion)}`
    ].join('<br>');
    const fotoHtml = fotoSegura
      ? `<img src="${fotoSegura}" alt="Foto de la posible mascota coincidente" style="display:block;width:100%;max-height:180px;object-fit:cover;border-radius:12px;margin-bottom:12px;">`
      : '';
    const alert = await this.alertCtrl.create({
      header: 'Posible mascota registrada',
      message: `${fotoHtml}<div style="text-align:left">${detalles}</div><p>Encontramos esta mascota registrada en PetMatch. ¿Es la misma o se trata de otro animal?</p>`,
      buttons: [
        { text: 'Sí, es la misma mascota', role: 'misma' },
        { text: 'No, es otra mascota. Continuar publicando', role: 'diferente' }
      ]
    });
    await alert.present();
    const { role } = await alert.onDidDismiss();
    return role === 'misma' || role === 'diferente' ? role : undefined;
  }

  eliminar() {
    if (this.mascotaExistente && this.mascotaExistente.id) {
      if (confirm(`¿Estás seguro de eliminar a ${this.mascotaExistente.nombre}? esta acción no se puede deshacer.`)) {
        this.mascotasService.eliminarMascota(this.mascotaExistente.id).subscribe((res: any) => {
          if (res?.exito === true) {
            alert('Mascota eliminada');
            this.modalCtrl.dismiss({ reload: true });
          } else {
            alert('Error al eliminar: ' + (res?.mensaje || 'El servidor no confirmó la eliminación.'));
          }
        });
      }
    }
  }

  buscarSugerenciasUbicacion(texto: string) {
    this.form.ubicacion = texto;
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
    this.form.ubicacion = sugerencia.display_name;
    this.form.lat = Number(sugerencia.lat);
    this.form.lng = Number(sugerencia.lon);
    this.sugerenciasUbicacion = [];
    this.cdr.detectChanges();
  }

  async abrirMapaUbicacion() {
    const { MapaPage } = await import('../../mapa/mapa.page');
    const modal = await this.modalCtrl.create({
      component: MapaPage,
      componentProps: {
        modoSeleccion: true,
        startLat: this.form.lat,
        startLng: this.form.lng
      },
      cssClass: 'map-picker-modal'
    });

    await modal.present();
    const { data } = await modal.onDidDismiss();
    
    if (data && data.lat !== undefined && data.lng !== undefined) {
      this.form.lat = data.lat;
      this.form.lng = data.lng;
      
      // Intentar obtener dirección aproximada
      try {
        const response = await fetch(`https://nominatim.openstreetmap.org/reverse?format=json&lat=${this.form.lat}&lon=${this.form.lng}&zoom=16`);
        const json = await response.json();
        if (json && json.display_name) {
          const parts = json.display_name.split(',').slice(0, 3);
          this.form.ubicacion = parts.join(', ');
        } else {
          this.form.ubicacion = `Ubicación en el mapa (${this.form.lat!.toFixed(4)}, ${this.form.lng!.toFixed(4)})`;
        }
      } catch (e) {
        console.warn('No se pudo obtener dirección:', e);
        this.form.ubicacion = `Ubicación en el mapa (${this.form.lat!.toFixed(4)}, ${this.form.lng!.toFixed(4)})`;
      }
    }
  }
}
