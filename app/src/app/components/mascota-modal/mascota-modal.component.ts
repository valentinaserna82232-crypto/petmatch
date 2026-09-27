import { Component, Input } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { chevronBackOutline, ellipsisVerticalOutline, locationOutline, heart, heartOutline, chatbubbleEllipsesOutline, callOutline, heartSharp } from 'ionicons/icons';
import { MascotasService, Mascota } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';
import { SeguimientoService } from '../../services/seguimiento.service';
import { FormularioAdopcionComponent } from '../formulario-adopcion/formulario-adopcion.component';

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

        <!-- Floating Adopt Button -->
        <div class="bottom-action">
          <button class="adopt-btn" (click)="solicitarAdopcion()">
            <ion-icon name="heart-sharp"></ion-icon>
            Solicitar Adopción
          </button>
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
    .bottom-action {
      margin-top: 28px;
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
export class MascotaModalComponent {
  @Input() mascota!: Mascota;
  esFav = false;

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService,
    private seguimientoService: SeguimientoService
  ) {
    addIcons({ chevronBackOutline, ellipsisVerticalOutline, locationOutline, heart, heartOutline, chatbubbleEllipsesOutline, callOutline, heartSharp });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  toggleFav() {
    this.esFav = !this.esFav;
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
         this.modalCtrl.dismiss();
      }
    });
    
    await formModal.present();
  }
}
