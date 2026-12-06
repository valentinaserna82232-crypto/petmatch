import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { filter, take } from 'rxjs';
import { IonButton, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar, ModalController } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, callOutline, createOutline, locationOutline, mailOutline, pawOutline, searchOutline, timeOutline, trashOutline, eyeOutline, eyeOffOutline } from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { CATEGORIAS_AYUDA, CategoriaAyuda, LugarAyuda, RedAyudaService } from '../services/red-ayuda.service';
import { LugarAyudaDetalleModalComponent } from '../components/lugar-ayuda-detalle-modal/lugar-ayuda-detalle-modal.component';
import { LugarAyudaFormModalComponent } from '../components/lugar-ayuda-form-modal/lugar-ayuda-form-modal.component';

@Component({
  selector: 'app-red-ayuda',
  standalone: true,
  imports: [CommonModule, FormsModule, IonButton, IonContent, IonHeader, IonIcon, IonTitle, IonToolbar],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar class="help-toolbar">
        <ion-title>Red de Ayuda</ion-title>
        <ion-button *ngIf="esAdminVerificado" slot="end" fill="clear" (click)="abrirFormulario()">
          <ion-icon name="add-circle-outline" slot="start"></ion-icon>
          Agregar
        </ion-button>
      </ion-toolbar>
    </ion-header>

    <ion-content class="help-content">
      <main class="help-page">
        <header class="help-intro">
          <span class="eyebrow"><ion-icon name="paw-outline"></ion-icon> PetMatch</span>
          <h1>Red de Ayuda</h1>
          <p>Encuentra organizaciones, veterinarias y lugares donde pueden ayudarte a proteger y cuidar a los animales.</p>
        </header>

        <section class="search-panel" aria-label="Buscar y filtrar lugares">
          <label class="search-field">
            <ion-icon name="search-outline" aria-hidden="true"></ion-icon>
            <input [(ngModel)]="busqueda" name="busqueda" type="search" placeholder="Buscar por nombre, servicio o ubicación">
          </label>
          <label>
            <span>Categoría</span>
            <select [(ngModel)]="categoriaFiltro" name="categoria">
              <option value="todas">Todas las categorías</option>
              <option *ngFor="let categoria of categorias" [value]="categoria.id">{{ categoria.nombre }}</option>
            </select>
          </label>
          <label>
            <span>Municipio o zona</span>
            <select [(ngModel)]="municipioFiltro" name="municipio">
              <option value="todos">Todos los municipios</option>
              <option *ngFor="let municipio of municipios" [value]="municipio">{{ municipio }}</option>
            </select>
          </label>
          <label>
            <span>Tipo de atención</span>
            <select [(ngModel)]="tipoAtencionFiltro" name="tipoAtencion">
              <option value="todos">Todos los tipos</option>
              <option *ngFor="let tipo of tiposAtencion" [value]="tipo">{{ tipo }}</option>
            </select>
          </label>
          <label>
            <span>Atención</span>
            <select [(ngModel)]="disponibilidadFiltro" name="disponibilidad">
              <option value="todas">Todas</option>
              <option value="disponible">Disponible</option>
              <option value="no-disponible">No disponible temporalmente</option>
            </select>
          </label>
        </section>

        <div class="status-message loading" *ngIf="cargando" role="status">Cargando lugares de ayuda…</div>
        <div class="status-message error" *ngIf="errorMensaje" role="alert">
          {{ errorMensaje }}
          <button type="button" (click)="cargarLugares()">Reintentar</button>
        </div>

        <section class="place-grid" *ngIf="!cargando && lugaresFiltrados.length">
          <article class="place-card" *ngFor="let lugar of lugaresFiltrados">
            <div class="place-image" [style.--category-color]="colorCategoria(lugar.categoria)">
              <img *ngIf="lugar.imagen" [src]="lugar.imagen" [alt]="'Imagen de ' + lugar.nombre" loading="lazy">
              <ion-icon *ngIf="!lugar.imagen" name="paw-outline" aria-hidden="true"></ion-icon>
              <span class="category-chip">{{ nombreCategoria(lugar.categoria) }}</span>
            </div>
            <div class="place-info">
              <div class="place-title-row">
                <h2>{{ lugar.nombre }}</h2>
                <span class="availability" [class.unavailable]="!lugar.disponible">
                  {{ lugar.disponible ? 'Disponible' : 'No disponible' }}
                </span>
              </div>
              <p class="place-location">
                <ion-icon name="location-outline"></ion-icon>
                <span>
                  {{ lugar.direccion || 'Dirección exacta no disponible' }}<span *ngIf="lugar.barrio_vereda">, {{ lugar.barrio_vereda }}</span>,
                  {{ lugar.municipio }}, {{ lugar.departamento }}
                </span>
              </p>
              <p class="place-description">{{ lugar.descripcion }}</p>
              <p class="place-meta" *ngIf="lugar.tipo_atencion">
                <strong>Tipo de atención:</strong> {{ lugar.tipo_atencion }}
              </p>
              <p class="place-meta" *ngIf="lugar.horarios">
                <ion-icon name="time-outline"></ion-icon> {{ lugar.horarios }}
              </p>
              <p class="place-services" *ngIf="lugar.servicios"><strong>Servicios:</strong> {{ lugar.servicios }}</p>
              <p class="place-meta" *ngIf="lugar.telefono">
                <ion-icon name="call-outline"></ion-icon> {{ lugar.telefono }}
              </p>
              <p class="place-meta" *ngIf="lugar.correo">
                <ion-icon name="mail-outline"></ion-icon> {{ lugar.correo }}
              </p>
              <p class="place-meta" *ngIf="lugar.whatsapp">
                WhatsApp: {{ lugar.whatsapp }}
              </p>
              <span *ngIf="esAdminVerificado && !lugar.activo" class="hidden-badge">Oculto para visitantes</span>
              <div class="place-actions">
                <button *ngIf="tieneCoordenadas(lugar)" type="button" class="primary-action" (click)="verUbicacion(lugar)">
                  <ion-icon name="location-outline"></ion-icon> Ver en mapa
                </button>
                <a *ngIf="!tieneCoordenadas(lugar)" class="secondary-action" [href]="urlBusquedaMapa(lugar)" target="_blank" rel="noopener noreferrer">
                  Buscar ubicación
                </a>
                <button type="button" class="secondary-action" (click)="verDetalle(lugar)">Detalles</button>
                <a *ngIf="lugar.telefono" class="secondary-action contact-action" [href]="'tel:' + lugar.telefono">
                  Llamar
                </a>
                <a *ngIf="lugar.whatsapp" class="secondary-action contact-action" [href]="urlWhatsapp(lugar)" target="_blank" rel="noopener noreferrer">WhatsApp</a>
                <a *ngIf="!lugar.telefono && !lugar.whatsapp && lugar.correo" class="secondary-action contact-action" [href]="'mailto:' + lugar.correo">Contactar</a>
                <a *ngIf="lugar.sitio_web" class="secondary-action" [href]="lugar.sitio_web" target="_blank" rel="noopener noreferrer">Sitio oficial</a>
              </div>
              <div *ngIf="esAdminVerificado" class="admin-actions" aria-label="Administrar establecimiento">
                <button type="button" (click)="abrirFormulario(lugar)">
                  <ion-icon name="create-outline"></ion-icon> Editar
                </button>
                <button type="button" (click)="cambiarVisibilidad(lugar)">
                  <ion-icon [name]="lugar.activo ? 'eye-off-outline' : 'eye-outline'"></ion-icon>
                  {{ lugar.activo ? 'Ocultar' : 'Activar' }}
                </button>
                <button type="button" class="delete-action" (click)="eliminar(lugar)">
                  <ion-icon name="trash-outline"></ion-icon> Eliminar
                </button>
              </div>
            </div>
          </article>
        </section>

        <div class="status-message empty" *ngIf="!cargando && !errorMensaje && lugaresFiltrados.length === 0">
          No hay lugares de ayuda que coincidan con estos filtros.
        </div>
      </main>
    </ion-content>
  `,
  styleUrls: ['./red-ayuda.page.scss']
})
export class RedAyudaPage implements OnInit {
  readonly categorias = CATEGORIAS_AYUDA;
  lugares: LugarAyuda[] = [];
  busqueda = '';
  categoriaFiltro: CategoriaAyuda | 'todas' = 'todas';
  municipioFiltro = 'todos';
  tipoAtencionFiltro = 'todos';
  disponibilidadFiltro: 'todas' | 'disponible' | 'no-disponible' = 'todas';
  cargando = true;
  errorMensaje = '';

  constructor(
    public authService: AuthService,
    private redAyudaService: RedAyudaService,
    private modalCtrl: ModalController,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ addCircleOutline, callOutline, createOutline, locationOutline, mailOutline, pawOutline, searchOutline, timeOutline, trashOutline, eyeOutline, eyeOffOutline });
  }

  ngOnInit() {
    this.authService.sesionVerificada$
      .pipe(filter(verificada => verificada), take(1))
      .subscribe(() => this.cargarLugares());
  }

  get esAdminVerificado(): boolean {
    return this.authService.sesionVerificada && this.authService.esAdmin;
  }

  get lugaresFiltrados(): LugarAyuda[] {
    const consulta = this.busqueda.trim().toLocaleLowerCase();
    return this.lugares.filter(lugar => {
      if (this.categoriaFiltro !== 'todas' && lugar.categoria !== this.categoriaFiltro) return false;
      if (this.municipioFiltro !== 'todos' && lugar.municipio !== this.municipioFiltro) return false;
      if (this.tipoAtencionFiltro !== 'todos' && lugar.tipo_atencion !== this.tipoAtencionFiltro) return false;
      if (this.disponibilidadFiltro === 'disponible' && !lugar.disponible) return false;
      if (this.disponibilidadFiltro === 'no-disponible' && lugar.disponible) return false;
      if (!consulta) return true;
      return [
        lugar.nombre, lugar.direccion, lugar.barrio_vereda, lugar.municipio,
        lugar.departamento, lugar.descripcion, lugar.servicios, lugar.tipo_atencion
      ].some(valor => valor.toLocaleLowerCase().includes(consulta));
    });
  }

  get municipios(): string[] {
    return [...new Set(this.lugares.map(lugar => lugar.municipio).filter(Boolean))].sort((a, b) => a.localeCompare(b));
  }

  get tiposAtencion(): string[] {
    return [...new Set(this.lugares.map(lugar => lugar.tipo_atencion).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }

  tieneCoordenadas(lugar: LugarAyuda): boolean {
    return Number.isFinite(lugar.lat) && Number.isFinite(lugar.lng);
  }

  urlBusquedaMapa(lugar: LugarAyuda): string {
    const consulta = [lugar.nombre, lugar.direccion, lugar.barrio_vereda, lugar.municipio, lugar.departamento]
      .filter(Boolean)
      .join(', ');
    return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(consulta)}`;
  }

  urlWhatsapp(lugar: LugarAyuda): string {
    return `https://wa.me/${lugar.whatsapp.replace(/\D/g, '')}`;
  }

  cargarLugares() {
    this.cargando = true;
    this.errorMensaje = '';
    this.redAyudaService.listar(this.esAdminVerificado).subscribe({
      next: lugares => {
        this.lugares = lugares;
        this.cargando = false;
        this.cdr.detectChanges();
      },
      error: error => {
        this.cargando = false;
        this.errorMensaje = error?.error?.mensaje || 'No se pudieron cargar los lugares de ayuda. Intenta nuevamente.';
        this.cdr.detectChanges();
      }
    });
  }

  nombreCategoria(id: CategoriaAyuda): string {
    return this.categorias.find(categoria => categoria.id === id)?.nombre || 'Otros';
  }

  colorCategoria(id: CategoriaAyuda): string {
    return this.categorias.find(categoria => categoria.id === id)?.color || '#64748b';
  }

  async verDetalle(lugar: LugarAyuda) {
    const modal = await this.modalCtrl.create({
      component: LugarAyudaDetalleModalComponent,
      componentProps: { lugar },
      cssClass: 'modal-lugar-ayuda'
    });
    await modal.present();
  }

  verUbicacion(lugar: LugarAyuda) {
    this.router.navigate(['/tabs/mapa'], { queryParams: { lugarAyuda: lugar.id } });
  }

  async abrirFormulario(lugar?: LugarAyuda) {
    const modal = await this.modalCtrl.create({
      component: LugarAyudaFormModalComponent,
      componentProps: { lugar },
      cssClass: 'modal-lugar-ayuda-form'
    });
    await modal.present();
    const { data } = await modal.onDidDismiss<{ guardado?: boolean }>();
    if (data?.guardado) this.cargarLugares();
  }

  cambiarVisibilidad(lugar: LugarAyuda) {
    const nuevoEstado = !lugar.activo;
    this.redAyudaService.cambiarVisibilidad(lugar.id, nuevoEstado).subscribe({
      next: response => {
        if (!response.exito) {
          this.errorMensaje = response.mensaje || 'No se pudo actualizar la visibilidad.';
          this.cdr.detectChanges();
          return;
        }
        this.cargarLugares();
      },
      error: error => {
        this.errorMensaje = error?.error?.mensaje || 'No se pudo actualizar la visibilidad.';
        this.cdr.detectChanges();
      }
    });
  }

  eliminar(lugar: LugarAyuda) {
    if (!window.confirm(`¿Eliminar "${lugar.nombre}" de Red de Ayuda?`)) return;
    this.redAyudaService.eliminar(lugar.id).subscribe({
      next: response => {
        if (!response.exito) {
          this.errorMensaje = response.mensaje || 'No se pudo eliminar el establecimiento.';
          this.cdr.detectChanges();
          return;
        }
        this.cargarLugares();
      },
      error: error => {
        this.errorMensaje = error?.error?.mensaje || 'No se pudo eliminar el establecimiento.';
        this.cdr.detectChanges();
      }
    });
  }
}
