import { Component, Input, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBackOutline, ellipsisVerticalOutline, locationOutline, heart, heartOutline, chatbubbleEllipsesOutline, callOutline, heartSharp, timeOutline, alertCircleOutline, shieldCheckmarkSharp } from 'ionicons/icons';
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
      <div class="details-body">
        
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

        <!-- CONTADOR DE 30 DÍAS PARA ANIMALES ENCONTRADOS -->
        <div *ngIf="mascota.tipo_caso === 'encontrado' || mascota.estado === 'Buscando propietario' || mascota.estado === 'Pendiente de revisión'" 
             class="search-counter-card" 
             [class.review-required]="(mascota.dias_busqueda || 0) >= 30 || mascota.estado === 'Pendiente de revisión'">
          <div class="counter-header">
            <ion-icon name="time-outline"></ion-icon>
            <strong>Proceso Oficial de Búsqueda de Propietario</strong>
          </div>
          <div class="counter-details" *ngIf="(mascota.dias_busqueda || 0) < 30 && mascota.estado !== 'Pendiente de revisión'">
            <div class="counter-stat">
              <span>Tiempo de búsqueda:</span>
              <strong>{{ mascota.dias_busqueda || 0 }} días</strong>
            </div>
            <div class="counter-stat">
              <span>Días restantes para revisión:</span>
              <strong>{{ mascota.dias_restantes !== undefined ? mascota.dias_restantes : (30 - (mascota.dias_busqueda || 0)) }} días</strong>
            </div>
          </div>
          <div class="counter-alert" *ngIf="(mascota.dias_busqueda || 0) >= 30 || mascota.estado === 'Pendiente de revisión'">
            <span>⚠️ El período de búsqueda (30 días) ha finalizado. El caso requiere revisión administrativa para definir su estado.</span>
          </div>
        </div>

        <!-- ALERTA SI ES CASO DE PRESUNTO ABANDONO -->
        <div *ngIf="mascota.tipo_caso === 'presunto_abandono' || mascota.estado === 'En evaluación'" class="alert-box eval-alert">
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
    .pet-details-content {
      --background: #F4F9FD;
    }
    .header-banner {
      height: 320px;
      background-size: cover;
      background-position: center;
      position: relative;
      border-bottom-left-radius: 36px;
      border-bottom-right-radius: 36px;
    }
    .overlay {
      position: absolute;
      inset: 0;
      background: linear-gradient(180deg, rgba(0,0,0,0.4) 0%, rgba(0,0,0,0) 60%);
    }
    .top-nav {
      position: relative;
      z-index: 10;
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 20px;
      color: white;
    }
    .top-title {
      font-size: 1.1rem;
      font-weight: 700;
    }
    .icon-circle-btn {
      width: 42px;
      height: 42px;
      border-radius: 50%;
      background: rgba(255, 255, 255, 0.85);
      backdrop-filter: blur(8px);
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.3rem;
      color: #1D2939;
      cursor: pointer;
      box-shadow: 0 4px 12px rgba(0,0,0,0.1);
    }
    .details-body {
      padding: 24px;
      margin-top: -24px;
      background: #FFFFFF;
      border-top-left-radius: 32px;
      border-top-right-radius: 32px;
      box-shadow: 0 -10px 30px rgba(0, 194, 232, 0.05);
      position: relative;
      z-index: 20;
    }
    .name-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 20px;
    }
    .pet-name {
      font-size: 1.8rem;
      font-weight: 800;
      color: #101828;
      margin: 0 0 6px 0;
    }
    .distance-badge {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      color: #667085;
      font-size: 0.9rem;
      font-weight: 600;
    }
    .heart-btn {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      background: #E0F7FA;
      color: #00C2E8;
      border: none;
      font-size: 1.5rem;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
    }
    .specs-grid {
      display: grid;
      grid-template-columns: repeat(4, 1fr);
      gap: 10px;
      margin-bottom: 24px;
    }
    .spec-card {
      background: #F8FAFC;
      border: 1px solid #EAECF0;
      border-radius: 16px;
      padding: 12px 6px;
      text-align: center;
    }
    .spec-label {
      display: block;
      font-size: 0.72rem;
      color: #98A2B3;
      margin-bottom: 4px;
    }
    .spec-val {
      font-size: 0.85rem;
      font-weight: 800;
      color: #1D2939;
    }
    .owner-card {
      display: flex;
      align-items: center;
      gap: 14px;
      background: #F4F9FD;
      padding: 14px 18px;
      border-radius: 20px;
      margin-bottom: 24px;
    }
    .owner-avatar {
      width: 48px;
      height: 48px;
      border-radius: 50%;
      object-fit: cover;
    }
    .owner-info {
      flex: 1;
    }
    .owner-info h3 {
      margin: 0;
      font-size: 1rem;
      font-weight: 700;
      color: #101828;
    }
    .owner-info p {
      margin: 2px 0 0 0;
      font-size: 0.8rem;
      color: #667085;
    }
    .owner-actions {
      display: flex;
      gap: 8px;
    }
    .action-btn {
      width: 38px;
      height: 38px;
      border-radius: 50%;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.1rem;
      cursor: pointer;
    }
    .action-btn.chat {
      background: #00C2E8;
      color: white;
    }
    .action-btn.call {
      background: #E0F7FA;
      color: #00C2E8;
    }
    .about-section h2 {
      font-size: 1.1rem;
      font-weight: 700;
      color: #101828;
      margin-bottom: 8px;
    }
    .about-section p {
      color: #475467;
      line-height: 1.6;
      font-size: 0.95rem;
    }
    .status-badge-row {
      display: flex; gap: 8px; align-items: center; margin-bottom: 12px; flex-wrap: wrap;
    }
    .status-pill {
      padding: 6px 14px; border-radius: 20px; font-size: 0.8rem; font-weight: 800; text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .case-type-tag {
      padding: 4px 10px; border-radius: 12px; background: #EAECF0; color: #344054;
      font-size: 0.75rem; font-weight: 700;
    }
    .badge-available { background: #E6FBF2; color: #027A48; border: 1px solid #A6F4C5; }
    .badge-review { background: #F4EBFF; color: #6941C6; border: 1px solid #D6BBFB; }
    .badge-searching { background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA; }
    .badge-adopted { background: #F2F4F7; color: #344054; border: 1px solid #D0D5DD; }
    .badge-in-process { background: #EFF8FF; color: #175CD3; border: 1px solid #B2DDFF; }
    .badge-eval { background: #FFF9EB; color: #B54708; border: 1px solid #FEDF89; }
    .badge-nodisp { background: #FEF3F2; color: #B42318; border: 1px solid #FECDCA; }

    .search-counter-card {
      background: #F0F9FF; border: 1.5px solid #B2DDFF; border-radius: 16px; padding: 14px 16px;
      margin-bottom: 18px;
    }
    .search-counter-card.review-required {
      background: #FDF2FA; border-color: #F6CEEC;
    }
    .counter-header {
      display: flex; align-items: center; gap: 8px; color: #0086C9; font-size: 0.9rem; margin-bottom: 8px;
    }
    .review-required .counter-header { color: #C11574; }
    .counter-details {
      display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap;
    }
    .counter-stat { font-size: 0.85rem; color: #344054; }
    .counter-stat strong { display: block; font-size: 1.05rem; color: #101828; margin-top: 2px; }
    .counter-alert { font-size: 0.85rem; color: #C11574; font-weight: 700; line-height: 1.4; }

    .alert-box {
      display: flex; gap: 10px; align-items: flex-start; padding: 12px 14px; border-radius: 14px; margin-bottom: 16px; font-size: 0.85rem;
    }
    .eval-alert { background: #FFF9EB; border-left: 4px solid #F79009; color: #7A2E0E; }
    .nodisp-alert { background: #FEF3F2; border-left: 4px solid #F04438; color: #912018; }
    .alert-box ion-icon { font-size: 1.4rem; flex-shrink: 0; }
    .alert-box p { margin: 2px 0 0; }

    .history-section {
      background: white; border-radius: 18px; padding: 18px; margin-top: 20px;
      box-shadow: 0 2px 8px rgba(0,0,0,0.04);
    }
    .history-section h2 { font-size: 1.05rem; font-weight: 800; color: #101828; margin: 0 0 14px; }
    .timeline { position: relative; padding-left: 18px; border-left: 2px solid #EAECF0; }
    .timeline-row { position: relative; margin-bottom: 14px; }
    .timeline-pin {
      position: absolute; left: -24px; top: 3px; width: 10px; height: 10px;
      border-radius: 50%; background: #00C2E8; border: 2px solid white;
    }
    .timeline-top { display: flex; justify-content: space-between; font-size: 0.85rem; font-weight: 700; color: #101828; }
    .history-date { font-size: 0.72rem; color: #98A2B3; font-weight: 500; }
    .history-obs { margin: 3px 0 0; font-size: 0.8rem; color: #475467; }
    .history-user { font-size: 0.72rem; color: #667085; }

    .admin-review-btn {
      width: 100%; background: #1D2939; color: white; border: none; padding: 14px;
      border-radius: 99px; font-size: 0.95rem; font-weight: 800; display: flex;
      align-items: center; justify-content: center; gap: 8px; cursor: pointer; margin-bottom: 12px;
      box-shadow: 0 4px 12px rgba(29, 41, 57, 0.2);
    }
    .unadoptable-banner {
      background: #F2F4F7; border-radius: 16px; padding: 14px 16px; text-align: center;
      display: flex; align-items: center; justify-content: center; gap: 8px; color: #475467;
      font-size: 0.9rem; font-weight: 600;
    }
    .bottom-action {
      margin-top: 24px;
    }
    .adopt-btn {
      width: 100%;
      background: linear-gradient(135deg, #00C2E8 0%, #38D9ED 100%);
      color: white;
      border: none;
      padding: 16px;
      border-radius: 99px;
      font-size: 1.1rem;
      font-weight: 800;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 10px;
      box-shadow: 0 10px 25px rgba(0, 194, 232, 0.35);
      cursor: pointer;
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
      shieldCheckmarkSharp 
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
      componentProps: { mascota: this.mascota }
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
      componentProps: { mascota: this.mascota }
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

