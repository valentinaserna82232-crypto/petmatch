import { Component, Input, OnInit, HostListener, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonContent, IonIcon, IonSpinner } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  chevronBackOutline, 
  closeOutline,
  ellipsisVerticalOutline, 
  locationOutline, 
  heart, 
  heartOutline, 
  chatbubbleEllipsesOutline, 
  callOutline, 
  logoWhatsapp,
  heartSharp, 
  timeOutline, 
  alertCircleOutline, 
  shieldCheckmarkSharp, 
  warningOutline,
  calendarOutline,
  pawOutline,
  personOutline
} from 'ionicons/icons';
import { MascotasService, Mascota } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';
import { SeguimientoService } from '../../services/seguimiento.service';
import { FormularioAdopcionComponent } from '../formulario-adopcion/formulario-adopcion.component';
import { RevisionCasoModalComponent } from '../revision-caso-modal/revision-caso-modal.component';

@Component({
  selector: 'app-mascota-modal',
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon, IonSpinner],
  template: `
    <ion-content class="pet-details-content">
      <!-- Indicador de Carga mientras se consultan datos reales del backend -->
      <div *ngIf="cargando" class="loading-bar">
        <ion-spinner name="crescent"></ion-spinner>
        <span>Sincronizando información de la mascota...</span>
      </div>

      <!-- Image & Top Header Controls -->
      <div class="header-banner" [style.background-image]="'url(' + getFotoMascota() + ')'">
        <div class="overlay"></div>
        <div class="top-nav">
          <button class="icon-circle-btn close-btn" (click)="cerrar()" aria-label="Cerrar modal" title="Cerrar (Esc)">
            <ion-icon name="close-outline"></ion-icon>
          </button>
          <div class="top-title">Detalles de la Mascota</div>
          <button class="icon-circle-btn fav-nav-btn" (click)="toggleFav()" [attr.aria-label]="esFav ? 'Quitar de favoritos' : 'Agregar a favoritos'">
            <ion-icon [name]="esFav ? 'heart' : 'heart-outline'" [style.color]="esFav ? '#e11d48' : 'inherit'"></ion-icon>
          </button>
        </div>
      </div>

      <!-- Main Body Container -->
      <div class="details-body animate-slide-up">
        
        <!-- Estado Oficial y Tipo de Publicación Badges -->
        <div class="status-badge-row">
          <span class="status-pill" [ngClass]="badgeClass(estadoVisible())">
            {{ estadoVisible() }}
          </span>
          <span class="case-type-tag" *ngIf="mascota.tipo_caso">
            {{ formatTipoCaso(mascota.tipo_caso) }}
          </span>
        </div>

        <!-- Nombre e Identificador -->
        <div class="name-row">
          <div>
            <h1 class="pet-name">{{ mascota.nombre }}</h1>
            <div class="id-tag">ID #{{ mascota.id }} &bull; {{ mascota.especie }}</div>
          </div>
        </div>

        <!-- Ubicación y Fecha de Publicación -->
        <div class="meta-info-card">
          <div class="meta-item">
            <ion-icon name="location-outline"></ion-icon>
            <div>
              <span class="meta-label">Ubicación</span>
              <strong class="meta-val">{{ mascota.ubicacion || 'No especificada' }}</strong>
            </div>
          </div>
          <div class="meta-item" *ngIf="mascota.fecha_reporte || mascota.fecha_registro">
            <ion-icon name="calendar-outline"></ion-icon>
            <div>
              <span class="meta-label">Fecha y hora del reporte</span>
              <strong class="meta-val">{{ formatearFechaReporte(mascota.fecha_reporte || mascota.fecha_registro) }}</strong>
            </div>
          </div>
        </div>

        <!-- TIEMPO ACTIVO PARA REPORTES -->
        <div *ngIf="mascota.tipo_caso === 'encontrado' || mascota.tipo_caso === 'perdido' || mascota.estado === 'Buscando propietario'" 
             class="search-counter-card">
          <div class="counter-header">
            <ion-icon name="time-outline"></ion-icon>
            <strong>Reporte Activo</strong>
          </div>
          <div class="counter-details">
            <div class="counter-stat">
              <span>Tiempo desde que se reportó:</span>
              <strong>{{ mascota.dias_busqueda || 0 }} días</strong>
            </div>
          </div>
        </div>

        <!-- ALERTA SI ES CASO DE PRESUNTO MALTRATO -->
        <div *ngIf="mascota.tipo_caso === 'maltrato' || mascota.tipo_caso === 'presunto_maltrato'" class="alert-box eval-alert" style="background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA;">
          <ion-icon name="warning-outline"></ion-icon>
          <div>
            <strong>Caso reportado como posible maltrato animal</strong>
            <p>Se encuentra en evaluación oficial por el equipo de protección animal.</p>
          </div>
        </div>

        <!-- ALERTA SI ES CASO DE PRESUNTO ABANDONO -->
        <div *ngIf="mascota.tipo_caso === 'presunto_abandono' || (mascota.estado === 'En evaluación' && mascota.tipo_caso !== 'maltrato' && mascota.tipo_caso !== 'presunto_maltrato')" class="alert-box eval-alert">
          <ion-icon name="alert-circle-outline"></ion-icon>
          <div>
            <strong>Caso reportado como presunto abandono</strong>
            <p>Se encuentra en evaluación por el equipo de protección animal.</p>
          </div>
        </div>

        <!-- ALERTA SI NO ESTÁ DISPONIBLE -->
        <div *ngIf="mascota.estado === 'No disponible'" class="alert-box nodisp-alert">
          <ion-icon name="alert-circle-outline"></ion-icon>
          <div>
            <strong>Animal temporalmente no disponible para adopción</strong>
            <p *ngIf="mascota.motivo_no_disponible">Motivo: {{ mascota.motivo_no_disponible }}</p>
          </div>
        </div>

        <!-- Especificaciones Físicas (Solo campos que realmente existen en el registro) -->
        <div class="specs-grid" *ngIf="tieneEspecificaciones()">
          <div class="spec-card" *ngIf="mascota.especie">
            <span class="spec-label">Especie</span>
            <strong class="spec-val">{{ mascota.especie }}</strong>
          </div>
          <div class="spec-card" *ngIf="mascota.raza && mascota.raza.trim() !== ''">
            <span class="spec-label">Raza</span>
            <strong class="spec-val">{{ mascota.raza }}</strong>
          </div>
          <div class="spec-card" *ngIf="mascota.genero">
            <span class="spec-label">Sexo</span>
            <strong class="spec-val">{{ mascota.genero }}</strong>
          </div>
          <div class="spec-card" *ngIf="mascota.edad">
            <span class="spec-label">Edad</span>
            <strong class="spec-val">{{ mascota.edad }}</strong>
          </div>
          <div class="spec-card" *ngIf="mascota.peso">
            <span class="spec-label">Peso</span>
            <strong class="spec-val">{{ mascota.peso }}</strong>
          </div>
          <div class="spec-card" *ngIf="mascota.vacunado">
            <span class="spec-label">Vacunación</span>
            <strong class="spec-val">{{ mascota.vacunado }}</strong>
          </div>
        </div>

        <!-- Responsable / Publicador -->
        <div class="owner-card" *ngIf="mascota.responsable_nombre">
          <div class="owner-avatar-circle">
            <ion-icon name="person-outline"></ion-icon>
          </div>
          <div class="owner-info">
            <h3>{{ mascota.responsable_nombre }}</h3>
            <p *ngIf="mascota.responsable_contacto">Contacto: {{ mascota.responsable_contacto }}</p>
            <p *ngIf="!mascota.responsable_contacto">Usuario de la comunidad</p>
          </div>
          <div class="owner-actions" *ngIf="mascota.responsable_contacto">
            <a class="action-btn call" [href]="getWhatsAppUrl()" target="_blank" rel="noopener noreferrer" title="Contactar por WhatsApp">
              <ion-icon name="logo-whatsapp"></ion-icon>
            </a>
          </div>
        </div>

        <!-- About Section -->
        <div class="about-section">
          <h2>Descripción y Características</h2>
          <p class="description-text">{{ mascota.descripcion || 'Sin descripción o características adicionales registradas para este animal.' }}</p>
        </div>

        <!-- HISTORIAL DEL CASO -->
        <div class="history-section" *ngIf="historial && historial.length > 0">
          <h2>Historial de Estados del Caso</h2>
          <div class="timeline">
            <div class="timeline-row" *ngFor="let h of historial">
              <div class="timeline-pin"></div>
              <div class="timeline-content">
                <div class="timeline-top">
                  <span class="history-state">{{ h.estado_nuevo }}</span>
                  <span class="history-date">{{ h.fecha_hora }}</span>
                </div>
                <p class="history-obs" *ngIf="h.motivo_observacion">{{ h.motivo_observacion }}</p>
                <small class="history-user" *ngIf="h.nombre_usuario">Registrado por: {{ h.nombre_usuario }}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- HISTORIAL DE UBICACIONES Y MOVIMIENTOS -->
        <div class="history-section" *ngIf="historialUbicaciones && historialUbicaciones.length > 0">
          <h2>📍 Historial de Ubicaciones y Movimientos</h2>
          <div class="timeline">
            <div class="timeline-row" *ngFor="let u of historialUbicaciones">
              <div class="timeline-pin location-pin"></div>
              <div class="timeline-content">
                <div class="timeline-top">
                  <span class="history-state location-state">{{ u.ubicacion_nueva }}</span>
                  <span class="history-date">{{ u.fecha_hora }}</span>
                </div>
                <p class="history-obs" *ngIf="u.ubicacion_anterior"><small style="color: #64748B;">Ubicación anterior: {{ u.ubicacion_anterior }}</small></p>
                <p class="history-obs" *ngIf="u.observacion">{{ u.observacion }}</p>
                <small class="history-user">Registrado por: {{ u.reportado_por || 'Miembro de la comunidad' }}</small>
              </div>
            </div>
          </div>
        </div>

        <!-- BOTONES DE ACCIÓN -->
        <div class="bottom-action">
          
          <!-- Botón de Revisión Administrativa (Exclusivo Administrador) -->
          <button *ngIf="authService.esAdmin" class="admin-review-btn" (click)="abrirRevisionAdministrativa()">
            <ion-icon name="shield-checkmark-sharp"></ion-icon>
            Revisión Administrativa / Cambiar Estado
          </button>

          <!-- Botón Solicitar Adopción (Dependiente de Estado) -->
          <button 
            *ngIf="puedeAdoptar()"
            class="adopt-btn" 
            (click)="solicitarAdopcion()">
            <ion-icon name="heart-sharp"></ion-icon>
            Solicitar Adopción
          </button>

          <!-- Mensaje Informativo si no está disponible para adopción -->
          <div *ngIf="!puedeAdoptar()" class="unadoptable-banner">
            <ion-icon name="alert-circle-outline"></ion-icon>
            <span>{{ mensajeEstadoNoAdoptable() }}</span>
          </div>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    :host {
      display: flex;
      flex-direction: column;
      width: 100%;
      height: 100%;
      overflow: hidden;
    }
    .pet-details-content {
      --background: var(--color-bg);
      width: 100%;
      height: 100%;
      flex: 1;
      position: relative;
    }
    .loading-bar {
      position: absolute;
      top: 0;
      left: 0;
      right: 0;
      z-index: 50;
      background: rgba(0, 169, 199, 0.95);
      color: white;
      padding: 6px 16px;
      display: flex;
      align-items: center;
      gap: 10px;
      font-size: 0.8rem;
      font-weight: 600;
      ion-spinner {
        width: 16px;
        height: 16px;
        --color: white;
      }
    }
    .header-banner {
      height: 280px;
      background-size: cover;
      background-position: center;
      position: relative;
      background-color: #E2E8F0;
      border-bottom-left-radius: var(--radius-xl);
      border-bottom-right-radius: var(--radius-xl);
    }
    .overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,0.55) 0%, rgba(0,0,0,0.1) 60%, rgba(0,0,0,0.6) 100%);
      border-bottom-left-radius: var(--radius-xl);
      border-bottom-right-radius: var(--radius-xl);
    }
    .top-nav {
      position: relative;
      z-index: 10;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: var(--space-4);
      color: white;
    }
    .top-title {
      font-size: 1.05rem;
      font-weight: 800;
      text-shadow: 0 2px 4px rgba(0,0,0,0.4);
    }
    .icon-circle-btn {
      width: 40px;
      height: 40px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.95);
      backdrop-filter: blur(8px);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.3rem;
      color: var(--color-text-main);
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.15);
      transition: transform 200ms ease, background-color 200ms ease;
      &:active { transform: scale(0.92); }
      &:hover { background: #FFFFFF; }
    }
    .details-body {
      padding: var(--space-4);
      margin-top: -24px;
      background: var(--color-bg);
      border-top-left-radius: var(--radius-xl);
      border-top-right-radius: var(--radius-xl);
      box-shadow: 0 -10px 30px rgba(0,0,0,0.08);
      position: relative;
      z-index: 20;
    }
    .status-badge-row {
      display: flex;
      align-items: center;
      gap: 8px;
      flex-wrap: wrap;
      margin-bottom: var(--space-3);
    }
    .status-pill {
      font-size: 0.8rem;
      font-weight: 800;
      padding: 5px 12px;
      border-radius: var(--radius-full);
      text-transform: capitalize;
    }
    .badge-available { background: #ECFDF3; color: #027A48; border: 1px solid #A6F4C5; }
    .badge-review { background: #FFFAEB; color: #B54708; border: 1px solid #FEDF89; }
    .badge-searching { background: #EFF8FF; color: #175CD3; border: 1px solid #B2DDFF; }
    .badge-in-process { background: #FDF2FA; color: #C11574; border: 1px solid #FCCEEE; }
    .badge-adopted { background: #ECFDF3; color: #027A48; border: 1px solid #A6F4C5; }
    .badge-nodisp { background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA; }
    .badge-eval { background: #F4F3FF; color: #5925DC; border: 1px solid #D9D6FE; }

    .case-type-tag {
      font-size: 0.78rem;
      font-weight: 700;
      padding: 4px 10px;
      border-radius: var(--radius-full);
      background: #F2F4F7;
      color: #344054;
      border: 1px solid #D0D5DD;
    }

    .name-row {
      margin-bottom: var(--space-3);
    }
    .pet-name {
      font-size: 1.6rem;
      font-weight: 800;
      color: var(--color-text-main);
      margin: 0;
      line-height: 1.2;
    }
    .id-tag {
      font-size: 0.82rem;
      color: var(--color-text-muted);
      font-weight: 600;
      margin-top: 4px;
    }

    .meta-info-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 10px 14px;
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-bottom: var(--space-4);
      box-shadow: var(--shadow-sm);
    }
    .meta-item {
      display: flex;
      align-items: center;
      gap: 10px;
      ion-icon {
        font-size: 1.25rem;
        color: var(--color-primary);
        flex-shrink: 0;
      }
    }
    .meta-label {
      display: block;
      font-size: 0.72rem;
      color: var(--color-text-muted);
      text-transform: uppercase;
      letter-spacing: 0.5px;
      font-weight: 700;
    }
    .meta-val {
      font-size: 0.9rem;
      color: var(--color-text-main);
      font-weight: 700;
    }

    .specs-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(110px, 1fr));
      gap: 8px;
      margin-bottom: var(--space-4);
    }
    .spec-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: 10px;
      text-align: center;
      box-shadow: var(--shadow-sm);
    }
    .spec-label {
      font-size: 0.72rem;
      color: var(--color-text-muted);
      display: block;
      margin-bottom: 2px;
      font-weight: 600;
    }
    .spec-val {
      font-size: 0.95rem;
      font-weight: 800;
      color: var(--color-text-main);
    }

    .owner-card {
      display: flex;
      align-items: center;
      gap: 12px;
      padding: 12px 14px;
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      margin-bottom: var(--space-4);
      box-shadow: var(--shadow-sm);
    }
    .owner-avatar-circle {
      width: 44px;
      height: 44px;
      border-radius: 50%;
      background: #E0F2FE;
      color: #0284C7;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.3rem;
      flex-shrink: 0;
    }
    .owner-info {
      flex: 1;
      h3 {
        margin: 0;
        font-size: 0.95rem;
        font-weight: 800;
        color: var(--color-text-main);
      }
      p {
        margin: 2px 0 0;
        font-size: 0.78rem;
        color: var(--color-text-muted);
      }
    }
    .owner-actions {
      display: flex;
      gap: 8px;
    }
    .action-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      background: #ECFDF5;
      color: #059669;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      text-decoration: none;
      box-shadow: var(--shadow-sm);
      transition: transform 200ms ease;
      &:active { transform: scale(0.92); }
    }

    .about-section {
      margin-bottom: var(--space-4);
      h2 {
        font-size: 1.05rem;
        font-weight: 800;
        color: var(--color-text-main);
        margin: 0 0 8px;
      }
      .description-text {
        font-size: 0.9rem;
        line-height: 1.5;
        color: var(--color-text-muted);
        margin: 0;
        white-space: pre-line;
      }
    }

    .search-counter-card {
      background: #EFF8FF;
      border: 1px solid #B2DDFF;
      border-radius: var(--radius-lg);
      padding: 10px 14px;
      margin-bottom: var(--space-4);
    }
    .counter-header {
      display: flex;
      align-items: center;
      gap: 8px;
      color: #175CD3;
      font-size: 0.9rem;
      margin-bottom: 4px;
    }
    .counter-details {
      font-size: 0.85rem;
      color: #344054;
      strong { font-size: 1.05rem; color: #175CD3; margin-left: 4px; }
    }

    .alert-box {
      display: flex;
      gap: 12px;
      align-items: flex-start;
      padding: 12px;
      border-radius: var(--radius-lg);
      margin-bottom: var(--space-4);
      font-size: 0.85rem;
      ion-icon { font-size: 1.4rem; flex-shrink: 0; }
      p { margin: 3px 0 0; }
    }
    .eval-alert { background: #FEF0C7; border: 1px solid #FEDF89; color: #B54708; }
    .nodisp-alert { background: #FEF3F2; border: 1px solid #FECDCA; color: #B42318; }

    .history-section {
      background: var(--color-surface);
      border-radius: var(--radius-lg);
      padding: var(--space-4);
      margin-top: var(--space-4);
      box-shadow: var(--shadow-sm);
      border: 1px solid var(--color-border);
      h2 {
        font-size: 1.05rem;
        font-weight: 800;
        color: var(--color-text-main);
        margin: 0 0 var(--space-3);
      }
    }
    .timeline {
      position: relative;
      padding-left: 20px;
      border-left: 2px solid var(--color-border);
      margin-left: 8px;
    }
    .timeline-row { position: relative; margin-bottom: var(--space-3); }
    .timeline-pin {
      position: absolute;
      left: -27px;
      top: 3px;
      width: 12px;
      height: 12px;
      border-radius: 50%;
      background: var(--color-primary);
      border: 2px solid var(--color-surface);
    }
    .timeline-top {
      display: flex;
      justify-content: space-between;
      font-size: 0.88rem;
      font-weight: 800;
      color: var(--color-text-main);
    }
    .history-date { font-size: 0.75rem; color: var(--color-text-muted); font-weight: 600; }
    .history-obs { margin: 4px 0 0; font-size: 0.85rem; color: var(--color-text-muted); }
    .history-user { font-size: 0.75rem; color: var(--color-text-light); display: block; margin-top: 4px; font-weight: 600; }

    .bottom-action {
      margin-top: var(--space-4);
      padding-bottom: var(--space-4);
    }
    .admin-review-btn {
      width: 100%;
      background: #7F56D9;
      color: white;
      border: none;
      padding: 14px;
      border-radius: var(--radius-full);
      font-size: 0.95rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      cursor: pointer;
      margin-bottom: var(--space-3);
      box-shadow: 0 4px 12px rgba(127, 86, 217, 0.25);
      transition: transform 200ms ease;
      &:active { transform: scale(0.98); }
    }
    .adopt-btn {
      width: 100%;
      background: var(--color-primary);
      color: white;
      border: none;
      padding: 15px;
      border-radius: var(--radius-full);
      font-size: 1.05rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      box-shadow: var(--shadow-md);
      cursor: pointer;
      transition: transform 200ms ease, background-color var(--transition-fast);
      &:active { transform: scale(0.98); }
    }
    .unadoptable-banner {
      background: var(--color-surface);
      border-radius: var(--radius-lg);
      padding: 12px;
      text-align: center;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 8px;
      color: var(--color-text-muted);
      font-size: 0.88rem;
      font-weight: 700;
      border: 1px solid var(--color-border);
      ion-icon { font-size: 1.2rem; flex-shrink: 0; }
    }
  `]
})
export class MascotaModalComponent implements OnInit {
  @Input() mascota!: Mascota;
  historial: any[] = [];
  historialUbicaciones: any[] = [];
  esFav = false;
  cargando = false;

  // Permitir cerrar modal con la tecla Escape
  @HostListener('window:keydown.escape')
  onEscapeKey() {
    this.cerrar();
  }

  constructor(
    private modalCtrl: ModalController,
    public authService: AuthService,
    private seguimientoService: SeguimientoService,
    private mascotasService: MascotasService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ 
      chevronBackOutline, 
      closeOutline,
      ellipsisVerticalOutline, 
      locationOutline, 
      heart, 
      heartOutline, 
      chatbubbleEllipsesOutline, 
      callOutline, 
      logoWhatsapp,
      heartSharp, 
      timeOutline, 
      alertCircleOutline, 
      shieldCheckmarkSharp,
      warningOutline,
      calendarOutline,
      pawOutline,
      personOutline
    });
  }

  ngOnInit() {
    this.esFav = this.mascotasService.esFavorita(this.mascota.id, this.authService.usuarioActual?.id);
    this.cargarDetalleCompleto();
  }

  getFotoMascota(): string {
    if (this.mascota?.imagen && this.mascota.imagen.trim() !== '') {
      return this.mascota.imagen;
    }
    return 'assets/shapes.svg';
  }

  formatearFechaReporte(fecha?: string): string {
    return fecha ? fecha.replace('T', ' ').slice(0, 19) : 'Reciente';
  }

  tieneEspecificaciones(): boolean {
    return !!(
      this.mascota.especie || 
      (this.mascota.raza && this.mascota.raza.trim() !== '') || 
      this.mascota.genero || 
      this.mascota.edad || 
      this.mascota.peso || 
      this.mascota.vacunado
    );
  }

  cargarDetalleCompleto() {
    if (!this.mascota?.id) return;
    this.cargando = true;
    this.mascotasService.obtenerMascotaPorId(this.mascota.id).subscribe({
      next: (data: any) => {
        this.cargando = false;
        if (data && data.id) {
          this.mascota = { ...this.mascota, ...data };
          this.historial = data.historial || [];
          this.historialUbicaciones = data.historial_ubicaciones || [];
        }
        this.cdr.detectChanges();
      },
      error: (err) => {
        console.warn('Error al consultar detalle de mascota:', err);
        this.cargando = false;
        this.cdr.detectChanges();
      }
    });
  }

  badgeClass(estado?: string): string {
    switch (estado) {
      case 'Disponible para adopción': return 'badge-available';
      case 'Pendiente de revisión': return 'badge-review';
      case 'Buscando propietario': return 'badge-searching';
      case 'Encontrado': return 'badge-searching';
      case 'En proceso de adopción': return 'badge-in-process';
      case 'Adoptado': return 'badge-adopted';
      case 'Reunido con propietario': return 'badge-adopted';
      case 'No disponible': return 'badge-nodisp';
      default: return 'badge-eval';
    }
  }

  estadoVisible(): string {
    return this.mascota.tipo_caso === 'encontrado'
      ? 'Encontrado'
      : (this.mascota.estado || 'Disponible para adopción');
  }

  formatTipoCaso(tipo?: string): string {
    switch (tipo) {
      case 'encontrado': return '🔎 Animal Encontrado';
      case 'perdido': return '🐾 Animal Perdido';
      case 'presunto_abandono': return '🏠 Presunto Abandono';
      case 'maltrato':
      case 'presunto_maltrato': return '🚨 Posible Maltrato';
      case 'adopcion_directa': return '🏠 Adopción';
      default: return tipo || '';
    }
  }

  puedeAdoptar(): boolean {
    const estado = this.mascota.estado || 'Disponible para adopción';
    return estado === 'Disponible para adopción';
  }

  mensajeEstadoNoAdoptable(): string {
    switch (this.mascota.estado) {
      case 'Buscando propietario':
        return 'En período de búsqueda de su propietario legítimo.';
      case 'Pendiente de revisión':
        return 'En período de revisión administrativa previa.';
      case 'En proceso de adopción':
        return 'Actualmente tiene una solicitud de adopción en proceso.';
      case 'Adoptado':
        return '¡Esta mascota ya fue adoptada felizmente! 🎉';
      case 'Reunido con propietario':
        return '¡Esta mascota ya se reunió con su familia! 🏠';
      case 'No disponible':
        return this.mascota.motivo_no_disponible 
          ? `No disponible temporalmente: ${this.mascota.motivo_no_disponible}` 
          : 'Temporalmente no disponible para adopción.';
      case 'En evaluación':
        return 'Caso en evaluación por el equipo de protección animal.';
      default:
        return 'No disponible para adopción en este momento.';
    }
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  getWhatsAppUrl(): string {
    let phone = (this.mascota.responsable_contacto || '').replace(/[\s\-\(\)\.]/g, '');
    // Eliminar prefijo + si existe para normalizar
    if (phone.startsWith('+')) {
      phone = phone.substring(1);
    }
    // Si es número colombiano (10 dígitos empezando por 3), agregar prefijo 57
    if (/^3\d{9}$/.test(phone)) {
      phone = '57' + phone;
    }
    const nombre = this.mascota.nombre || 'la mascota';
    const tipoCaso = this.formatTipoCaso(this.mascota.tipo_caso);
    const mensaje = `Hola, estoy consultando el reporte de ${nombre}${tipoCaso ? ' (' + tipoCaso + ')' : ''} en PetMatch. Quisiera obtener más información. ¿Podrías ayudarme, por favor?`;
    return `https://wa.me/${phone}?text=${encodeURIComponent(mensaje)}`;
  }

  toggleFav() {
    this.esFav = this.mascotasService.alternarFavorito(this.mascota.id, this.authService.usuarioActual?.id);
  }

  async abrirRevisionAdministrativa() {
    const modal = await this.modalCtrl.create({
      component: RevisionCasoModalComponent,
      componentProps: { mascota: this.mascota },
      cssClass: 'modal-revision',
      backdropDismiss: true,
      keyboardClose: true
    });
    modal.onDidDismiss().then((res) => {
      if (res.data?.actualizado) {
        this.cargarDetalleCompleto();
        this.mascotasService.cargarMascotas();
        this.mascotasService.cargarEstadisticas().subscribe();
      }
    });
    await modal.present();
  }

  async solicitarAdopcion() {
    if (!this.authService.estaAutenticado || !this.authService.usuarioActual) {
      alert('Debes iniciar sesión para solicitar la adopción de una mascota.');
      return;
    }
    
    // Verificar si ya tiene solicitud activa
    if (this.seguimientoService.tieneSolicitudActiva(this.mascota.id, this.authService.usuarioActual.id!)) {
      alert('Ya tienes una solicitud de adopción activa para este animal.');
      return;
    }
    
    // Abrir Formulario modal
    const formModal = await this.modalCtrl.create({
      component: FormularioAdopcionComponent,
      componentProps: { mascota: this.mascota },
      cssClass: 'modal-registrar-mascota',
      backdropDismiss: true,
      keyboardClose: true
    });
    
    formModal.onDidDismiss().then((res) => {
      if (res.data?.enviada) {
         // Cambiar estado a 'En proceso de adopción'
         this.mascotasService.cambiarEstado(
           this.mascota.id, 
           'En proceso de adopción', 
           this.authService.usuarioActual?.id,
           'Solicitud formal de adopción radicada por el usuario'
         ).subscribe(() => {
           this.cargarDetalleCompleto();
           this.modalCtrl.dismiss({ enviada: true });
         });
      }
    });
    
    await formModal.present();
  }
}
