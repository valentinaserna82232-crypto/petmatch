import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBackOutline, ellipsisVerticalOutline, locationOutline, heart, heartOutline, chatbubbleEllipsesOutline, callOutline, heartSharp, timeOutline, alertCircleOutline, shieldCheckmarkSharp, warningOutline } from 'ionicons/icons';
import { MascotasService, Mascota } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';
import { SeguimientoService } from '../../services/seguimiento.service';
import { FormularioAdopcionComponent } from '../formulario-adopcion/formulario-adopcion.component';
import { RevisionCasoModalComponent } from '../revision-caso-modal/revision-caso-modal.component';

@Component({
  selector: 'app-mascota-modal',
  standalone: true,
  imports: [CommonModule, IonContent, IonIcon],
  template: `
    <ion-content class="pet-details-content">
      <!-- Image & Top Header Controls -->
      <div class="header-banner" [style.background-image]="'url(' + mascota.imagen + ')'">
        <div class="overlay"></div>
        <div class="top-nav">
          <button class="icon-circle-btn" (click)="cerrar()">
            <ion-icon name="chevron-back-outline"></ion-icon>
          </button>
          <div class="top-title">Detalles de la Mascota</div>
          <button class="icon-circle-btn">
            <ion-icon name="ellipsis-vertical-outline"></ion-icon>
          </button>
        </div>
      </div>

      <!-- Main Body Container -->
      <div class="details-body animate-slide-up">
        
        <!-- Estado Oficial Badge -->
        <div class="status-badge-row">
          <span class="status-pill" [ngClass]="badgeClass(mascota.estado)">
            {{ mascota.estado || 'Disponible para adopción' }}
          </span>
          <span class="case-type-tag" *ngIf="mascota.tipo_caso && mascota.tipo_caso !== 'adopcion_directa'">
            {{ formatTipoCaso(mascota.tipo_caso) }}
          </span>
        </div>

        <div class="name-row">
          <div>
            <h1 class="pet-name">{{ mascota.nombre }}</h1>
            <div class="distance-badge">
              <ion-icon name="location-outline"></ion-icon>
              <span>Ubicación: {{ mascota.ubicacion }}</span>
            </div>
          </div>
          <button class="heart-btn" (click)="toggleFav()">
            <ion-icon [name]="esFav ? 'heart' : 'heart-outline'"></ion-icon>
          </button>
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
            <strong>Caso reportado como presunto maltrato animal</strong>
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

        <!-- Specifications Grid Pills -->
        <div class="specs-grid">
          <div class="spec-card">
            <span class="spec-label">Género</span>
            <strong class="spec-val">{{ mascota.genero }}</strong>
          </div>
          <div class="spec-card">
            <span class="spec-label">Edad</span>
            <strong class="spec-val">{{ mascota.edad }}</strong>
          </div>
          <div class="spec-card">
            <span class="spec-label">Peso</span>
            <strong class="spec-val">{{ mascota.peso || '4kg' }}</strong>
          </div>
          <div class="spec-card">
            <span class="spec-label">Vacunación</span>
            <strong class="spec-val">{{ mascota.vacunado || 'Al día' }}</strong>
          </div>
        </div>

        <!-- Owner / Shelter Info Card -->
        <div class="owner-card">
          <img class="owner-avatar" src="https://images.unsplash.com/photo-1534528741775-53994a69daeb?auto=format&fit=crop&w=200&q=80" alt="Owner" />
          <div class="owner-info">
            <h3>{{ mascota.responsable_nombre || 'Fundación Responsable' }}</h3>
            <p>Cuidador Encargado / Fundación</p>
          </div>
          <div class="owner-actions">
            <button class="action-btn chat">
              <ion-icon name="chatbubble-ellipses-outline"></ion-icon>
            </button>
            <button class="action-btn call">
              <ion-icon name="call-outline"></ion-icon>
            </button>
          </div>
        </div>

        <!-- About Section -->
        <div class="about-section">
          <h2>Acerca de la Mascota</h2>
          <p>{{ mascota.descripcion }}</p>
        </div>

        <!-- HISTORIAL DEL CASO -->
        <div class="history-section" *ngIf="historial && historial.length > 0">
          <h2>Historial del Caso</h2>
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
      display: block;
      width: 100%;
      height: 100%;
    }
    .pet-details-content {
      --background: var(--color-bg);
      width: 100%;
      height: 100%;
    }
    .header-banner {
      height: 320px;
      background-size: cover;
      background-position: center;
      position: relative;
      border-bottom-left-radius: var(--radius-xl);
      border-bottom-right-radius: var(--radius-xl);
    }
    .overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,0.5) 0%, rgba(0,0,0,0) 60%);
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
      font-size: 1.15rem;
      font-weight: 800;
      text-shadow: 0 2px 4px rgba(0,0,0,0.3);
    }
    .icon-circle-btn {
      width: 44px;
      height: 44px;
      border-radius: var(--radius-full);
      background: rgba(255, 255, 255, 0.9);
      backdrop-filter: blur(8px);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.4rem;
      color: var(--color-text-main);
      cursor: pointer;
      box-shadow: var(--shadow-sm);
      transition: transform 300ms var(--ease-spring);
      &:active { transform: scale(0.92); }
    }
    .details-body {
      padding: var(--space-4);
      margin-top: -30px;
      background: var(--color-bg);
      border-top-left-radius: var(--radius-xl);
      border-top-right-radius: var(--radius-xl);
      box-shadow: 0 -10px 30px rgba(0,0,0,0.08);
      position: relative;
      z-index: 20;
    }
    .name-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: var(--space-4);
    }
    .pet-name {
      font-size: 1.8rem;
      font-weight: 800;
      color: var(--color-text-main);
      margin: 0 0 var(--space-1) 0;
      line-height: 1.2;
    }
    .distance-badge {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      color: var(--color-text-muted);
      font-size: 0.9rem;
      font-weight: 600;
    }
    .heart-btn {
      width: 50px;
      height: 50px;
      border-radius: var(--radius-full);
      background: var(--color-primary-subtle);
      color: var(--color-primary);
      border: none;
      font-size: 1.6rem;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      transition: transform 300ms var(--ease-spring);
      &:active { transform: scale(0.85); }
    }
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: var(--space-2);
      margin-bottom: var(--space-5);
    }
    .spec-card {
      background: var(--color-surface);
      border: 1px solid var(--color-border);
      border-radius: var(--radius-lg);
      padding: var(--space-3) var(--space-2);
      text-align: center;
      box-shadow: var(--shadow-sm);
    }
    .spec-label {
      display: block;
      font-size: 0.72rem;
      color: var(--color-text-light);
      margin-bottom: var(--space-1);
      font-weight: 600;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .spec-val {
      font-size: 0.85rem;
      font-weight: 800;
      color: var(--color-text-main);
    }
    .owner-card {
      display: flex;
      align-items: center;
      gap: var(--space-3);
      background: var(--color-surface);
      padding: var(--space-3);
      border-radius: var(--radius-lg);
      margin-bottom: var(--space-5);
      border: 1px solid var(--color-border);
      box-shadow: var(--shadow-sm);
    }
    .owner-avatar {
      width: 48px;
      height: 48px;
      border-radius: var(--radius-full);
      object-fit: cover;
    }
    .owner-info {
      flex: 1;
    }
    .owner-info h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 800;
      color: var(--color-text-main);
    }
    .owner-info p {
      margin: 2px 0 0 0;
      font-size: 0.8rem;
      color: var(--color-text-muted);
      font-weight: 600;
    }
    .owner-actions {
      display: flex;
      gap: var(--space-2);
    }
    .action-btn {
      width: 40px;
      height: 40px;
      border-radius: var(--radius-full);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.2rem;
      cursor: pointer;
      transition: transform 300ms var(--ease-spring);
      &:active { transform: scale(0.9); }
    }
    .action-btn.chat {
      background: var(--color-primary);
      color: white;
    }
    .action-btn.call {
      background: var(--color-primary-subtle);
      color: var(--color-primary);
    }
    .about-section h2 {
      font-size: 1.15rem;
      font-weight: 800;
      color: var(--color-text-main);
      margin-bottom: var(--space-2);
    }
    .about-section p {
      color: var(--color-text-muted);
      line-height: 1.6;
      font-size: 0.95rem;
    }
    .status-badge-row {
      display: flex; gap: var(--space-2); align-items: center; margin-bottom: var(--space-3); flex-wrap: wrap;
    }
    .status-pill {
      padding: 6px 14px; border-radius: var(--radius-full); font-size: 0.75rem; font-weight: 800; text-transform: uppercase;
      letter-spacing: 0.5px; border: 1px solid transparent;
    }
    .case-type-tag {
      padding: 6px 12px; border-radius: var(--radius-full); background: var(--color-surface); color: var(--color-text-main);
      border: 1px solid var(--color-border); font-size: 0.75rem; font-weight: 700;
    }
    .badge-available { background: #d1fae5; color: #065f46; border-color: #a7f3d0; }
    .badge-review { background: #f3e8ff; color: #6b21a8; border-color: #e9d5ff; }
    .badge-searching { background: #fee2e2; color: #991b1b; border-color: #fecaca; }
    .badge-adopted { background: var(--color-surface); color: var(--color-text-main); border-color: var(--color-border); }
    .badge-in-process { background: var(--color-primary-subtle); color: var(--color-primary-active); border-color: #bae6fd; }
    .badge-eval { background: #fef3c7; color: #92400e; border-color: #fde68a; }
    .badge-nodisp { background: #fee2e2; color: #991b1b; border-color: #fecaca; }

    .search-counter-card {
      background: var(--color-surface); border: 1px solid var(--color-border); border-radius: var(--radius-lg); padding: var(--space-3) var(--space-4);
      margin-bottom: var(--space-4); box-shadow: var(--shadow-sm);
    }
    .search-counter-card.review-required {
      background: #fdf2f8; border-color: #fbcfe8;
    }
    .counter-header {
      display: flex; align-items: center; gap: var(--space-2); color: var(--color-primary); font-size: 0.95rem; margin-bottom: var(--space-2);
    }
    .review-required .counter-header { color: #be185d; }
    .counter-details {
      display: flex; justify-content: space-between; gap: var(--space-2); flex-wrap: wrap;
    }
    .counter-stat { font-size: 0.85rem; color: var(--color-text-muted); }
    .counter-stat strong { display: block; font-size: 1.1rem; color: var(--color-text-main); margin-top: 2px; }
    .counter-alert { font-size: 0.85rem; color: #be185d; font-weight: 700; line-height: 1.4; }

    .alert-box {
      display: flex; gap: var(--space-3); align-items: flex-start; padding: var(--space-3); border-radius: var(--radius-lg); margin-bottom: var(--space-4); font-size: 0.85rem;
    }
    .eval-alert { background: #fef3c7; border: 1px solid #fde68a; color: #92400e; }
    .nodisp-alert { background: #fef2f2; border: 1px solid #fecaca; color: #991b1b; }
    .alert-box ion-icon { font-size: 1.4rem; flex-shrink: 0; }
    .alert-box p { margin: 2px 0 0; }

    .history-section {
      background: var(--color-surface); border-radius: var(--radius-lg); padding: var(--space-4); margin-top: var(--space-5);
      box-shadow: var(--shadow-sm); border: 1px solid var(--color-border);
    }
    .history-section h2 { font-size: 1.15rem; font-weight: 800; color: var(--color-text-main); margin: 0 0 var(--space-3); }
    .timeline { position: relative; padding-left: 20px; border-left: 2px solid var(--color-border); margin-left: 8px; }
    .timeline-row { position: relative; margin-bottom: var(--space-3); }
    .timeline-pin {
      position: absolute; left: -27px; top: 3px; width: 12px; height: 12px;
      border-radius: 50%; background: var(--color-primary); border: 2px solid var(--color-surface);
    }
    .timeline-top { display: flex; justify-content: space-between; font-size: 0.9rem; font-weight: 800; color: var(--color-text-main); }
    .history-date { font-size: 0.75rem; color: var(--color-text-muted); font-weight: 600; }
    .history-obs { margin: 4px 0 0; font-size: 0.85rem; color: var(--color-text-muted); }
    .history-user { font-size: 0.75rem; color: var(--color-text-light); display: block; margin-top: 4px; font-weight: 600; }

    .admin-review-btn {
      width: 100%; background: var(--pm-accent-purple); color: white; border: none; padding: 16px;
      border-radius: var(--radius-full); font-size: 0.95rem; font-weight: 800; display: flex;
      align-items: center; justify-content: center; gap: 8px; cursor: pointer; margin-bottom: var(--space-3);
      box-shadow: var(--shadow-md); transition: transform 300ms var(--ease-spring);
      &:active { transform: scale(0.98); }
    }
    .unadoptable-banner {
      background: var(--color-surface); border-radius: var(--radius-lg); padding: var(--space-3); text-align: center;
      display: flex; align-items: center; justify-content: center; gap: 8px; color: var(--color-text-muted);
      font-size: 0.9rem; font-weight: 700; border: 1px solid var(--color-border);
    }
    .bottom-action {
      margin-top: var(--space-5);
      padding-bottom: var(--space-5);
    }
    .adopt-btn {
      width: 100%;
      background: var(--color-primary);
      color: white;
      border: none;
      padding: 16px;
      border-radius: var(--radius-full);
      font-size: 1.1rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      box-shadow: var(--shadow-md);
      cursor: pointer;
      transition: transform 300ms var(--ease-spring), background-color var(--transition-fast);
      @media (hover: hover) {
        &:hover { background: var(--color-primary-hover); }
      }
      &:active { transform: scale(0.98); }
    }
  `]
})
export class MascotaModalComponent implements OnInit {
  @Input() mascota!: Mascota;
  historial: any[] = [];
  esFav = false;

  constructor(
    private modalCtrl: ModalController,
    public authService: AuthService,
    private seguimientoService: SeguimientoService,
    private mascotasService: MascotasService
  ) {
    addIcons({ 
      chevronBackOutline, 
      ellipsisVerticalOutline, 
      locationOutline, 
      heart, 
      heartOutline, 
      chatbubbleEllipsesOutline, 
      callOutline, 
      heartSharp, 
      timeOutline, 
      alertCircleOutline, 
      shieldCheckmarkSharp,
      warningOutline 
    });
  }

  ngOnInit() {
    this.cargarDetalleCompleto();
  }

  cargarDetalleCompleto() {
    if (!this.mascota?.id) return;
    this.mascotasService.obtenerMascotaPorId(this.mascota.id).subscribe(data => {
      if (data) {
        this.mascota = { ...this.mascota, ...data };
        this.historial = data.historial || [];
      }
    });
  }

  badgeClass(estado?: string): string {
    switch (estado) {
      case 'Disponible para adopción': return 'badge-available';
      case 'Pendiente de revisión': return 'badge-review';
      case 'Buscando propietario': return 'badge-searching';
      case 'En proceso de adopción': return 'badge-in-process';
      case 'Adoptado': return 'badge-adopted';
      case 'No disponible': return 'badge-nodisp';
      default: return 'badge-eval';
    }
  }

  formatTipoCaso(tipo?: string): string {
    switch (tipo) {
      case 'encontrado': return 'Caso: Animal Encontrado';
      case 'perdido': return 'Caso: Animal Perdido';
      case 'presunto_abandono': return 'Caso: Presunto Abandono';
      case 'maltrato':
      case 'presunto_maltrato': return 'Caso: Presunto Maltrato Animal';
      default: return '';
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

  toggleFav() {
    this.esFav = !this.esFav;
  }

  async abrirRevisionAdministrativa() {
    const modal = await this.modalCtrl.create({
      component: RevisionCasoModalComponent,
      componentProps: { mascota: this.mascota },
      cssClass: 'modal-revision'
    });
    modal.onDidDismiss().then((res) => {
      if (res.data?.actualizado) {
        this.cargarDetalleCompleto();
        this.mascotasService.cargarMascotas();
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
      cssClass: 'modal-registrar-mascota'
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

