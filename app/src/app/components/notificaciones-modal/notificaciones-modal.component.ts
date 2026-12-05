import { Component, OnDestroy, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { Subscription } from 'rxjs';
import { addIcons } from 'ionicons';
import { closeOutline, notificationsOutline, locationOutline, timeOutline, checkmarkDoneOutline, pawOutline, shieldCheckmarkOutline, trashOutline } from 'ionicons/icons';
import { MascotasService, Notificacion } from '../../services/mascotas.service';
import { AuthService } from '../../services/auth.service';
import { MascotaModalComponent } from '../mascota-modal/mascota-modal.component';

@Component({
  selector: 'app-notificaciones-modal',
  standalone: true,
  imports: [CommonModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF; color: var(--color-text-main);">
        <ion-title style="font-weight: 800; font-size: 1.15rem; display: flex; align-items: center; gap: 8px;">
          <ion-icon name="notifications-outline" style="color: var(--color-primary); font-size: 1.3rem;"></ion-icon>
          Notificaciones
          <span *ngIf="noLeidas > 0" class="badge-unread">{{ noLeidas }}</span>
        </ion-title>
        <ion-buttons slot="end">
          <button *ngIf="notificaciones.length > 0 && noLeidas > 0" class="mark-all-btn" (click)="marcarTodasLeidas()" title="Marcar todas como leídas">
            <ion-icon name="checkmark-done-outline"></ion-icon>
            <span>Leídas</span>
          </button>
          <ion-button (click)="cerrar()">
            <ion-icon name="close-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="notif-content">
      <div class="notif-wrapper">

        <!-- Lista vacía -->
        <div *ngIf="!cargando && !errorCarga && notificaciones.length === 0" class="empty-notif">
          <div class="empty-icon-circle">
            <ion-icon name="notifications-outline"></ion-icon>
          </div>
          <h3>No tienes notificaciones</h3>
          <p>Cuando haya novedades sobre tus mascotas registradas o reportes, te avisaremos aquí.</p>
        </div>

        <div *ngIf="cargando" class="empty-notif" role="status">
          <p>Cargando notificaciones...</p>
        </div>
        <div *ngIf="errorCarga" class="notif-error" role="alert">
          <p>{{ errorCarga }}</p>
          <button type="button" class="pm-btn-outline btn-sm" (click)="cargarNotificaciones()">Intentar nuevamente</button>
        </div>

        <!-- Lista de notificaciones -->
        <div *ngIf="notificaciones.length > 0" class="notif-list">
          <div *ngFor="let n of notificaciones" class="notif-card" [class.unread]="!n.leida">
            
            <div class="notif-header">
              <div class="notif-type-pill">
                <ion-icon [name]="n.tipo === 'ubicacion_actualizada' ? 'location-outline' : 'notifications-outline'"></ion-icon>
                <span>{{ n.titulo || 'Novedad sobre tu mascota' }}</span>
              </div>
              <span class="notif-time">{{ n.fecha_hora | date:'dd/MM/yyyy, h:mm a' }}</span>
            </div>

            <div class="notif-body">
              <p class="notif-message">{{ n.mensaje }}</p>

              <!-- Tarjeta de Detalles de Ubicación -->
              <div class="location-details-box" *ngIf="n.ubicacion_nueva">
                <div class="loc-detail-row">
                  <ion-icon name="location-outline" class="loc-icon"></ion-icon>
                  <div>
                    <span class="detail-label">Nueva ubicación reportada:</span>
                    <strong class="detail-val">{{ n.ubicacion_nueva }}</strong>
                  </div>
                </div>

                <div class="loc-detail-row" *ngIf="n.datos_extra?.ubicacion_anterior">
                  <span class="detail-label-sub">Ubicación anterior:</span>
                  <span class="detail-val-sub">{{ n.datos_extra.ubicacion_anterior }}</span>
                </div>

                <div class="loc-detail-row" *ngIf="n.datos_extra?.observacion">
                  <span class="detail-label-sub">Detalles adicionales:</span>
                  <p class="detail-obs">"{{ n.datos_extra.observacion }}"</p>
                </div>

                <div class="privacy-note">
                  <ion-icon name="shield-checkmark-outline"></ion-icon>
                  <span>Actualizado por un miembro verificado de la comunidad PetMatch (Identidad protegida)</span>
                </div>
              </div>

              <!-- Acciones de la Notificación -->
              <div class="notif-actions">
                <button *ngIf="n.animal_id" class="pm-btn-primary btn-sm" (click)="verDetallesMascota(n)">
                  <ion-icon name="paw-outline"></ion-icon>
                  Ver Mascota / Reporte
                </button>

                <button *ngIf="!n.leida" class="pm-btn-outline btn-sm" (click)="marcarLeida(n)">
                  <ion-icon name="checkmark-done-outline"></ion-icon>
                  Marcar como leída
                </button>

                <button class="icon-trash-btn" (click)="eliminar(n)" title="Eliminar notificación">
                  <ion-icon name="trash-outline"></ion-icon>
                </button>
              </div>

            </div>

          </div>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .notif-content {
      --background: #F8FAFC;
    }
    .notif-wrapper {
      padding: 16px 20px 40px;
      max-width: 640px;
      margin: 0 auto;
    }
    .badge-unread {
      background: var(--color-danger);
      color: #fff;
      font-size: 0.75rem;
      font-weight: 800;
      padding: 2px 8px;
      border-radius: 12px;
      margin-left: 6px;
    }
    .mark-all-btn {
      background: #F1F5F9;
      border: 1px solid #CBD5E1;
      color: var(--color-text-main);
      padding: 6px 12px;
      border-radius: 8px;
      font-size: 0.8rem;
      font-weight: 700;
      display: flex;
      align-items: center;
      gap: 4px;
      cursor: pointer;
      margin-right: 6px;
      transition: all 0.2s ease;
      &:hover { background: #E2E8F0; }
    }
    .empty-notif {
      text-align: center;
      padding: 60px 20px;
      background: #FFFFFF;
      border-radius: 16px;
      border: 1px dashed #CBD5E1;
      margin-top: 20px;
    }
    .empty-icon-circle {
      width: 72px;
      height: 72px;
      background: #E0F2FE;
      color: var(--color-primary);
      border-radius: 50%;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 2rem;
      margin: 0 auto 16px;
    }
    .empty-notif h3 {
      font-weight: 800;
      color: var(--color-text-main);
      margin-bottom: 8px;
    }
    .empty-notif p {
      color: var(--color-text-muted);
      font-size: 0.9rem;
      line-height: 1.5;
      max-width: 380px;
      margin: 0 auto;
    }
    .notif-error {
      margin: 20px 0;
      padding: 14px 16px;
      border: 1px solid #fda29b;
      border-radius: 12px;
      background: #fff1f0;
      color: #b42318;
      text-align: center;
    }
    .notif-list {
      display: flex;
      flex-direction: column;
      gap: 16px;
    }
    .notif-card {
      background: #FFFFFF;
      border-radius: 16px;
      border: 1px solid #E2E8F0;
      box-shadow: 0 2px 8px rgba(0, 0, 0, 0.04);
      padding: 16px 18px;
      transition: all 0.2s ease;
      &.unread {
        border-color: var(--color-primary);
        background: #F0F9FF;
        box-shadow: 0 4px 12px rgba(0, 194, 232, 0.12);
      }
    }
    .notif-header {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin-bottom: 10px;
      flex-wrap: wrap;
      gap: 8px;
    }
    .notif-type-pill {
      display: inline-flex;
      align-items: center;
      gap: 6px;
      background: #E0F2FE;
      color: #0369A1;
      font-weight: 800;
      font-size: 0.82rem;
      padding: 4px 10px;
      border-radius: 20px;
    }
    .notif-time {
      font-size: 0.8rem;
      color: #64748B;
      font-weight: 600;
    }
    .notif-message {
      color: var(--color-text-main);
      font-size: 0.95rem;
      line-height: 1.5;
      margin: 0 0 12px 0;
      font-weight: 600;
    }
    .location-details-box {
      background: #FFFFFF;
      border: 1px solid #CBD5E1;
      border-radius: 12px;
      padding: 12px 14px;
      margin-bottom: 14px;
    }
    .loc-detail-row {
      display: flex;
      align-items: flex-start;
      gap: 8px;
      margin-bottom: 6px;
    }
    .loc-icon {
      color: var(--color-primary);
      font-size: 1.25rem;
      margin-top: 2px;
    }
    .detail-label {
      display: block;
      font-size: 0.75rem;
      color: #64748B;
      text-transform: uppercase;
      font-weight: 700;
      letter-spacing: 0.5px;
    }
    .detail-val {
      display: block;
      color: #0F172A;
      font-size: 1rem;
      font-weight: 800;
    }
    .detail-label-sub {
      font-size: 0.8rem;
      color: #64748B;
      font-weight: 600;
    }
    .detail-val-sub {
      font-size: 0.85rem;
      color: #334155;
    }
    .detail-obs {
      font-size: 0.85rem;
      color: #475569;
      font-style: italic;
      margin: 0;
    }
    .privacy-note {
      display: flex;
      align-items: center;
      gap: 6px;
      font-size: 0.75rem;
      color: #059669;
      background: #ECFDF5;
      padding: 6px 10px;
      border-radius: 8px;
      margin-top: 8px;
      font-weight: 600;
      ion-icon { font-size: 0.95rem; }
    }
    .notif-actions {
      display: flex;
      align-items: center;
      gap: 10px;
      flex-wrap: wrap;
    }
    .btn-sm {
      padding: 8px 14px;
      font-size: 0.85rem;
      border-radius: 10px;
      display: inline-flex;
      align-items: center;
      gap: 6px;
    }
    .icon-trash-btn {
      background: none;
      border: none;
      color: #94A3B8;
      font-size: 1.2rem;
      cursor: pointer;
      padding: 6px;
      margin-left: auto;
      border-radius: 8px;
      transition: color 0.2s ease;
      &:hover { color: #EF4444; background: #FEE2E2; }
    }
  `]
})
export class NotificacionesModalComponent implements OnInit, OnDestroy {
  notificaciones: Notificacion[] = [];
  noLeidas = 0;
  cargando = false;
  errorCarga = '';
  private readonly subscriptions = new Subscription();

  constructor(
    private modalCtrl: ModalController,
    private mascotasService: MascotasService,
    public authService: AuthService
  ) {
    addIcons({ closeOutline, notificationsOutline, locationOutline, timeOutline, checkmarkDoneOutline, pawOutline, shieldCheckmarkOutline, trashOutline });
  }

  ngOnInit() {
    this.subscriptions.add(this.mascotasService.notificaciones$.subscribe(notificaciones => {
      this.notificaciones = notificaciones;
    }));
    this.subscriptions.add(this.mascotasService.conteoNoLeidas$.subscribe(noLeidas => {
      this.noLeidas = noLeidas;
    }));
    this.cargarNotificaciones();
  }

  ngOnDestroy() {
    this.subscriptions.unsubscribe();
  }

  cargarNotificaciones() {
    const user = this.authService.usuarioActual;
    if (user && user.id) {
      this.cargando = true;
      this.errorCarga = '';
      this.mascotasService.obtenerNotificaciones(user.id).subscribe({
        next: res => {
          this.cargando = false;
          if (res?.exito && Array.isArray(res.notificaciones)) {
            this.notificaciones = res.notificaciones;
            this.noLeidas = res.no_leidas;
          } else {
            this.errorCarga = res?.mensaje || 'No se pudieron cargar las notificaciones.';
          }
        },
        error: () => {
          this.cargando = false;
          this.errorCarga = 'No se pudieron cargar las notificaciones. Inténtalo de nuevo.';
        }
      });
    } else {
      this.mascotasService.limpiarNotificaciones();
      this.errorCarga = 'Inicia sesión para consultar tus notificaciones.';
    }
  }

  marcarLeida(n: Notificacion) {
    const user = this.authService.usuarioActual;
    this.errorCarga = '';
    this.mascotasService.marcarNotificacionLeida(n.id, user?.id).subscribe(res => {
      if (res?.exito !== true) {
        this.errorCarga = res?.mensaje || 'No se pudo actualizar la notificación.';
        return;
      }
      n.leida = true;
      this.noLeidas = Math.max(0, this.noLeidas - 1);
    });
  }

  marcarTodasLeidas() {
    const user = this.authService.usuarioActual;
    if (user && user.id) {
      this.errorCarga = '';
      this.mascotasService.marcarNotificacionLeida(undefined, user.id).subscribe(res => {
        if (res?.exito !== true) {
          this.errorCarga = res?.mensaje || 'No se pudieron marcar como leídas.';
          return;
        }
        this.notificaciones.forEach(n => n.leida = true);
        this.noLeidas = 0;
      });
    }
  }

  eliminar(n: Notificacion) {
    const user = this.authService.usuarioActual;
    this.errorCarga = '';
    this.mascotasService.eliminarNotificacion(n.id, user?.id).subscribe(res => {
      if (res?.exito !== true) {
        this.errorCarga = res?.mensaje || 'No se pudo eliminar la notificación.';
        return;
      }
      this.notificaciones = this.notificaciones.filter(item => item.id !== n.id);
      if (!n.leida) {
        this.noLeidas = Math.max(0, this.noLeidas - 1);
      }
    });
  }

  async verDetallesMascota(n: Notificacion) {
    if (!n.animal_id) return;
    this.marcarLeida(n);
    this.mascotasService.obtenerMascotaPorId(n.animal_id).subscribe(async (pet) => {
      if (pet) {
        const modal = await this.modalCtrl.create({
          component: MascotaModalComponent,
          componentProps: { mascota: pet },
          cssClass: 'modal-mascota',
          backdropDismiss: true,
          keyboardClose: true
        });
        await modal.present();
      }
    });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }
}

