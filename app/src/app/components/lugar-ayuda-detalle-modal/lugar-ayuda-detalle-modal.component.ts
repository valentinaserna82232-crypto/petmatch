import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { IonContent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { callOutline, closeOutline, locationOutline, mailOutline, navigateOutline, timeOutline } from 'ionicons/icons';
import { CATEGORIAS_AYUDA, LugarAyuda } from '../../services/red-ayuda.service';

@Component({
  selector: 'app-lugar-ayuda-detalle-modal',
  standalone: true,
  imports: [CommonModule, IonContent, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar>
        <ion-title>Detalle del lugar</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()" aria-label="Cerrar detalles">
            <ion-icon name="close-outline"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="detail-content">
      <article class="detail-card">
        <div class="detail-image" [style.border-color]="colorCategoria">
          <img *ngIf="lugar.imagen" [src]="lugar.imagen" [alt]="'Imagen de ' + lugar.nombre">
          <ion-icon *ngIf="!lugar.imagen" name="location-outline" aria-hidden="true"></ion-icon>
        </div>
        <span class="category-chip" [style.--category-color]="colorCategoria">{{ nombreCategoria }}</span>
        <h1>{{ lugar.nombre }}</h1>
        <p class="description">{{ lugar.descripcion }}</p>
        <div class="detail-row">
          <ion-icon name="location-outline"></ion-icon>
          <span>
            {{ lugar.direccion || 'Dirección exacta no disponible' }}<span *ngIf="lugar.barrio_vereda">, {{ lugar.barrio_vereda }}</span>,
            {{ lugar.municipio }}, {{ lugar.departamento }}
          </span>
        </div>
        <div class="detail-row" *ngIf="lugar.tipo_atencion">
          <ion-icon name="time-outline"></ion-icon>
          <span>{{ lugar.tipo_atencion }}</span>
        </div>
        <div class="detail-row" *ngIf="lugar.telefono">
          <ion-icon name="call-outline"></ion-icon>
          <a [href]="'tel:' + lugar.telefono">{{ lugar.telefono }}</a>
        </div>
        <div class="detail-row" *ngIf="lugar.correo">
          <ion-icon name="mail-outline"></ion-icon>
          <a [href]="'mailto:' + lugar.correo">{{ lugar.correo }}</a>
        </div>
        <div class="detail-row" *ngIf="lugar.whatsapp">
          <ion-icon name="call-outline"></ion-icon>
          <a [href]="urlWhatsapp" target="_blank" rel="noopener noreferrer">WhatsApp: {{ lugar.whatsapp }}</a>
        </div>
        <div class="detail-row" *ngIf="lugar.horarios">
          <ion-icon name="time-outline"></ion-icon>
          <span>{{ lugar.horarios }}</span>
        </div>
        <div class="detail-row" *ngIf="lugar.sitio_web">
          <ion-icon name="location-outline"></ion-icon>
          <a [href]="lugar.sitio_web" target="_blank" rel="noopener noreferrer">Sitio oficial o redes sociales</a>
        </div>
        <div class="detail-row" *ngIf="lugar.fuente_verificacion">
          <ion-icon name="location-outline"></ion-icon>
          <a [href]="lugar.fuente_verificacion" target="_blank" rel="noopener noreferrer">Fuente de verificación</a>
        </div>
        <section *ngIf="lugar.servicios">
          <h2>Servicios ofrecidos</h2>
          <p>{{ lugar.servicios }}</p>
        </section>
        <span class="availability" [class.unavailable]="!lugar.disponible">
          {{ lugar.disponible ? 'Atención disponible' : 'Atención no disponible temporalmente' }}
        </span>
        <div class="actions">
          <a *ngIf="lugar.telefono || lugar.correo" class="pm-btn-primary" [href]="lugar.telefono ? 'tel:' + lugar.telefono : 'mailto:' + lugar.correo">
            <ion-icon [name]="lugar.telefono ? 'call-outline' : 'mail-outline'"></ion-icon>
            Contactar
          </a>
          <a *ngIf="lugar.whatsapp" class="pm-btn-outline" [href]="urlWhatsapp" target="_blank" rel="noopener noreferrer">
            <ion-icon name="call-outline"></ion-icon>
            WhatsApp
          </a>
          <a class="pm-btn-outline" [href]="urlIndicaciones" target="_blank" rel="noopener noreferrer">
            <ion-icon name="navigate-outline"></ion-icon>
            {{ tieneCoordenadas ? 'Abrir indicaciones' : 'Buscar ubicación' }}
          </a>
        </div>
      </article>
    </ion-content>
  `,
  styles: [`
    .detail-content { --background: var(--color-bg); }
    .detail-card { max-width: 720px; margin: 0 auto; padding: 24px; color: var(--color-text-main); }
    .detail-image { height: 190px; border: 3px solid; border-radius: var(--radius-xl); overflow: hidden; display: grid; place-items: center; background: var(--color-surface); }
    .detail-image img { width: 100%; height: 100%; object-fit: cover; }
    .detail-image ion-icon { font-size: 3rem; color: var(--color-primary); }
    .category-chip { display: inline-flex; margin-top: 16px; padding: 6px 12px; border-radius: var(--radius-full); color: var(--category-color); background: color-mix(in srgb, var(--category-color) 12%, white); font-size: .8rem; font-weight: 800; }
    h1 { margin: 10px 0; font-size: 1.5rem; }
    .description { color: var(--color-text-muted); line-height: 1.55; }
    .detail-row { display: flex; align-items: flex-start; gap: 10px; margin: 12px 0; line-height: 1.45; }
    .detail-row ion-icon { flex: 0 0 auto; color: var(--color-primary); font-size: 1.1rem; }
    .detail-row a { color: var(--color-primary); }
    h2 { font-size: 1rem; margin-bottom: 4px; }
    section p { color: var(--color-text-muted); white-space: pre-line; }
    .availability { display: inline-block; margin: 8px 0; color: #067647; font-weight: 700; }
    .availability.unavailable { color: #b54708; }
    .actions { display: flex; gap: 10px; flex-wrap: wrap; margin-top: 18px; }
    .actions a { flex: 1; min-width: 150px; display: inline-flex; align-items: center; justify-content: center; gap: 8px; padding: 12px; border-radius: var(--radius-full); text-decoration: none; font-weight: 700; }
    .pm-btn-primary { background: var(--color-primary); color: white; }
    .pm-btn-outline { border: 1px solid var(--color-border); color: var(--color-text-main); background: var(--color-surface); }
    @media (max-width: 520px) { .detail-card { padding: 18px; } .detail-image { height: 150px; } }
  `]
})
export class LugarAyudaDetalleModalComponent {
  @Input() lugar!: LugarAyuda;

  constructor(private modalCtrl: ModalController) {
    addIcons({ callOutline, closeOutline, locationOutline, mailOutline, navigateOutline, timeOutline });
  }

  get nombreCategoria(): string {
    return CATEGORIAS_AYUDA.find(categoria => categoria.id === this.lugar?.categoria)?.nombre || 'Lugar de ayuda';
  }

  get colorCategoria(): string {
    return CATEGORIAS_AYUDA.find(categoria => categoria.id === this.lugar?.categoria)?.color || '#64748b';
  }

  get urlIndicaciones(): string {
    if (this.tieneCoordenadas) {
      return `https://www.google.com/maps/dir/?api=1&destination=${this.lugar.lat},${this.lugar.lng}`;
    }
    const consulta = [
      this.lugar.nombre,
      this.lugar.direccion,
      this.lugar.barrio_vereda,
      this.lugar.municipio,
      this.lugar.departamento
    ].filter(Boolean).join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
  }

  get tieneCoordenadas(): boolean {
    return Number.isFinite(this.lugar?.lat) && Number.isFinite(this.lugar?.lng);
  }

  get urlWhatsapp(): string {
    return `https://wa.me/${this.lugar.whatsapp.replace(/\D/g, '')}`;
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }
}
