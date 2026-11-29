import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeOutline, locationOutline, saveOutline, cloudUploadOutline } from 'ionicons/icons';
import { MapaPage } from '../../mapa/mapa.page';
import { MascotasService } from '../../services/mascotas.service';
import { CATEGORIAS_AYUDA, CategoriaAyuda, LugarAyuda, RedAyudaService } from '../../services/red-ayuda.service';

interface LugarAyudaFormData extends Omit<LugarAyuda, 'id' | 'lat' | 'lng'> {
  lat: number | null;
  lng: number | null;
}

@Component({
  selector: 'app-lugar-ayuda-form-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>{{ lugar ? 'Editar establecimiento' : 'Registrar establecimiento' }}</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()" aria-label="Cerrar formulario">
            <ion-icon name="close-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="form-content">
      <form class="form-wrap" (ngSubmit)="guardar()">
        <label>Nombre del establecimiento *
          <input class="pm-input" [(ngModel)]="form.nombre" name="nombre" maxlength="160" required>
        </label>

        <label>Categoría *
          <select class="pm-input" [(ngModel)]="form.categoria" name="categoria" required>
            <option *ngFor="let categoria of categorias" [value]="categoria.id">{{ categoria.nombre }}</option>
          </select>
        </label>

        <label>Descripción de los servicios *
          <textarea class="pm-input" [(ngModel)]="form.descripcion" name="descripcion" rows="3" maxlength="3000" required></textarea>
        </label>

        <label>Dirección
          <input class="pm-input" [(ngModel)]="form.direccion" name="direccion" maxlength="255" placeholder="Déjala vacía si no está confirmada">
        </label>

        <label>Barrio o vereda
          <input class="pm-input" [(ngModel)]="form.barrio_vereda" name="barrio_vereda" maxlength="160">
        </label>

        <div class="form-row">
          <label>Municipio *
            <input class="pm-input" [(ngModel)]="form.municipio" name="municipio" maxlength="120" required>
          </label>
          <label>Departamento *
            <input class="pm-input" [(ngModel)]="form.departamento" name="departamento" maxlength="120" required>
          </label>
        </div>

        <div class="map-location-box">
          <div>
            <strong>Coordenadas exactas (opcional)</strong>
            <small>No ingreses coordenadas aproximadas. Déjalas vacías si no están verificadas.</small>
          </div>
          <button type="button" class="pm-btn-outline map-select" (click)="seleccionarEnMapa()">
            <ion-icon name="location-outline"></ion-icon> Seleccionar en mapa
          </button>
        </div>

        <div class="form-row">
          <label>Latitud
            <input class="pm-input" type="number" step="any" min="-90" max="90" [(ngModel)]="form.lat" name="lat">
          </label>
          <label>Longitud
            <input class="pm-input" type="number" step="any" min="-180" max="180" [(ngModel)]="form.lng" name="lng">
          </label>
        </div>
        <p *ngIf="form.lat !== null && form.lng !== null" class="coordinate-note">
          Coordenadas: {{ form.lat | number:'1.5-7' }}, {{ form.lng | number:'1.5-7' }}
        </p>

        <div class="form-row">
          <label>Teléfono
            <input class="pm-input" type="tel" [(ngModel)]="form.telefono" name="telefono" maxlength="40">
          </label>
          <label>WhatsApp
            <input class="pm-input" type="tel" [(ngModel)]="form.whatsapp" name="whatsapp" maxlength="20">
          </label>
        </div>
        <div class="form-row">
          <label>Correo electrónico
            <input class="pm-input" type="email" [(ngModel)]="form.correo" name="correo" maxlength="150">
          </label>
          <label>Tipo de atención
            <input class="pm-input" [(ngModel)]="form.tipo_atencion" name="tipo_atencion" maxlength="80">
          </label>
        </div>

        <label>Horarios de atención
          <input class="pm-input" [(ngModel)]="form.horarios" name="horarios" maxlength="255" placeholder="Si están confirmados">
        </label>

        <label>Servicios ofrecidos
          <textarea class="pm-input" [(ngModel)]="form.servicios" name="servicios" rows="3" maxlength="3000"></textarea>
        </label>

        <label>Sitio web o red social oficial
          <input class="pm-input" type="url" [(ngModel)]="form.sitio_web" name="sitio_web" maxlength="500" placeholder="https://...">
        </label>
        <label>Fuente de verificación
          <input class="pm-input" type="url" [(ngModel)]="form.fuente_verificacion" name="fuente_verificacion" maxlength="1000" placeholder="https://...">
        </label>

        <label>Imagen o logotipo
          <input class="pm-input file-input" type="file" accept="image/jpeg,image/png,image/webp,image/gif" (change)="subirImagen($event)">
        </label>
        <label>O URL de imagen
          <input class="pm-input" type="url" [(ngModel)]="form.imagen" name="imagen" maxlength="1000" placeholder="https://...">
        </label>
        <div *ngIf="form.imagen" class="image-preview">
          <img [src]="form.imagen" alt="Vista previa del establecimiento">
        </div>
        <small *ngIf="subiendoImagen">Subiendo imagen...</small>

        <div class="switch-row">
          <label><input type="checkbox" [(ngModel)]="form.disponible" name="disponible"> Atención disponible</label>
          <label><input type="checkbox" [(ngModel)]="form.activo" name="activo"> Visible en Red de Ayuda</label>
        </div>

        <p *ngIf="errorMensaje" class="error-message" role="alert">{{ errorMensaje }}</p>
        <button class="pm-btn-primary save-button" type="submit" [disabled]="guardando || subiendoImagen">
          <ion-icon name="save-outline"></ion-icon>
          {{ guardando ? 'Guardando...' : 'Guardar establecimiento' }}
        </button>
      </form>
    </ion-content>
  `,
  styles: [`
    .form-content { --background: var(--color-bg); }
    .form-wrap { max-width: 760px; margin: 0 auto; padding: 20px; display: grid; gap: 14px; color: var(--color-text-main); }
    .form-wrap > label, .form-row label { display: grid; gap: 6px; font-size: .88rem; font-weight: 700; }
    .pm-input { width: 100%; padding: 11px 12px; border: 1px solid var(--color-border); border-radius: var(--radius-md); background: var(--color-surface); color: var(--color-text-main); font: inherit; }
    textarea.pm-input { resize: vertical; }
    .form-row { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 12px; }
    .map-location-box { display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: 14px; border: 1px solid var(--color-border); border-radius: var(--radius-lg); background: var(--color-surface); }
    .map-location-box div { display: grid; gap: 4px; }
    .map-location-box small, .coordinate-note { color: var(--color-text-muted); }
    .map-select, .save-button { display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 11px 16px; border-radius: var(--radius-full); font-weight: 700; cursor: pointer; }
    .map-select { flex: 0 0 auto; background: var(--color-surface); border: 1px solid var(--color-border); color: var(--color-text-main); }
    .coordinate-note { margin: -8px 0 0; font-size: .8rem; }
    .image-preview { max-width: 220px; height: 130px; overflow: hidden; border-radius: var(--radius-lg); border: 1px solid var(--color-border); }
    .image-preview img { width: 100%; height: 100%; object-fit: cover; }
    .switch-row { display: flex; flex-wrap: wrap; gap: 18px; }
    .switch-row label { display: flex; align-items: center; gap: 8px; font-size: .86rem; }
    .error-message { margin: 0; color: var(--color-danger, #b42318); font-weight: 700; }
    .save-button { width: 100%; background: var(--color-primary); border: 0; color: white; }
    .save-button:disabled { opacity: .6; cursor: wait; }
    @media (max-width: 560px) { .form-row { grid-template-columns: 1fr; } .map-location-box { align-items: flex-start; flex-direction: column; } .map-select { width: 100%; } }
  `]
})
export class LugarAyudaFormModalComponent implements OnInit {
  @Input() lugar?: LugarAyuda;

  readonly categorias = CATEGORIAS_AYUDA;
  guardando = false;
  subiendoImagen = false;
  errorMensaje = '';
  form: LugarAyudaFormData = {
    nombre: '',
    categoria: 'fundacion',
    descripcion: '',
    direccion: '',
    barrio_vereda: '',
    municipio: '',
    departamento: '',
    telefono: '',
    whatsapp: '',
    correo: '',
    horarios: '',
    tipo_atencion: '',
    sitio_web: '',
    fuente_verificacion: '',
    lat: null,
    lng: null,
    imagen: '',
    servicios: '',
    disponible: true,
    activo: true
  };

  constructor(
    private modalCtrl: ModalController,
    private redAyudaService: RedAyudaService,
    private mascotasService: MascotasService
  ) {
    addIcons({ closeOutline, locationOutline, saveOutline, cloudUploadOutline });
  }

  ngOnInit() {
    if (this.lugar) {
      this.form = { ...this.lugar };
    }
  }

  async seleccionarEnMapa() {
    const modal = await this.modalCtrl.create({
      component: MapaPage,
      componentProps: {
        modoSeleccion: true,
        startLat: this.form.lat ?? undefined,
        startLng: this.form.lng ?? undefined
      },
      cssClass: 'modal-mapa-selector'
    });
    await modal.present();
    const { data } = await modal.onDidDismiss<{ lat?: number; lng?: number }>();
    if (data && Number.isFinite(data.lat) && Number.isFinite(data.lng)) {
      this.form.lat = Number(data.lat);
      this.form.lng = Number(data.lng);
      this.errorMensaje = '';
    }
  }

  subirImagen(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.errorMensaje = '';
    this.subiendoImagen = true;
    this.mascotasService.subirImagen(file).subscribe({
      next: response => {
        this.subiendoImagen = false;
        if (!response.exito || !response.url) {
          this.errorMensaje = response.mensaje || 'No se pudo subir la imagen.';
          return;
        }
        this.form.imagen = response.url;
      },
      error: () => {
        this.subiendoImagen = false;
        this.errorMensaje = 'No se pudo subir la imagen. Inténtalo nuevamente.';
      }
    });
  }

  guardar() {
    this.errorMensaje = '';
    const tieneLatitud = this.form.lat !== null;
    const tieneLongitud = this.form.lng !== null;
    if (tieneLatitud !== tieneLongitud ||
        (tieneLatitud && (!Number.isFinite(Number(this.form.lat)) || !Number.isFinite(Number(this.form.lng)) ||
        Number(this.form.lat) < -90 || Number(this.form.lat) > 90 ||
        Number(this.form.lng) < -180 || Number(this.form.lng) > 180))) {
      this.errorMensaje = 'Ingresa ambas coordenadas y verifica que estén dentro de un rango válido.';
      return;
    }
    if (this.form.correo && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(this.form.correo.trim())) {
      this.errorMensaje = 'Ingresa un correo electrónico válido.';
      return;
    }

    this.guardando = true;
    const datos = {
      ...this.form,
      categoria: this.form.categoria as CategoriaAyuda,
      lat: tieneLatitud ? Number(this.form.lat) : null,
      lng: tieneLongitud ? Number(this.form.lng) : null
    };
    const request = this.lugar
      ? this.redAyudaService.actualizar({ ...datos, id: this.lugar.id })
      : this.redAyudaService.crear(datos);

    request.subscribe({
      next: response => {
        this.guardando = false;
        if (!response.exito) {
          this.errorMensaje = response.mensaje || 'No se pudo guardar el establecimiento.';
          return;
        }
        this.modalCtrl.dismiss({ guardado: true });
      },
      error: error => {
        this.guardando = false;
        this.errorMensaje = error?.error?.mensaje || 'No se pudo guardar el establecimiento. Verifica tu conexión y permisos.';
      }
    });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }
}
