import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { closeCircleOutline, shieldCheckmarkOutline, personOutline, checkmarkCircleOutline, createOutline, trashOutline, saveOutline, closeOutline } from 'ionicons/icons';
import { AuthService, Usuario } from '../../services/auth.service';

@Component({
  selector: 'app-admin-users-modal',
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; color: #101828;">Control de Usuarios (Admin)</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="admin-users-content">
      <div class="container">

        <div class="banner">
          <h2>Panel de Control de Permisos</h2>
          <p>Como Administrador puedes promover usuarios generales para otorgarles permisos de gestión del CRUD.</p>
        </div>

        <div class="section-title">
          <h3>Usuarios Registrados ({{ usuarios.length }})</h3>
        </div>

        <div class="users-list">
          <div *ngIf="usuarios.length === 0" class="empty-users-box">
            <p>No se encontraron usuarios registrados en la base de datos.</p>
            <button class="pm-btn-primary small-btn" (click)="cargarUsuarios()">Consultar Nuevamente</button>
          </div>
          <div *ngFor="let u of usuarios" class="user-card" [class.admin-card]="u.rol === 'admin'">
            <div class="user-info">
              <div class="user-main">
                <span class="role-tag" [class.admin]="u.rol === 'admin'" [class.requesting]="u.solicita_admin == 1">
                  {{ u.rol === 'admin' ? '🛡️ Administrador' : (u.solicita_admin == 1 ? '⚠️ Solicitando ser Admin' : '👤 Usuario General') }}
                </span>
                <h4>{{ u.nombre }} {{ u.apellido }}</h4>
              </div>
              
              <div class="user-details" *ngIf="usuarioEditando !== u.id">
                <p><strong>Correo:</strong> {{ u.correo }}</p>
                <p><strong>Teléfono:</strong> {{ u.telefono || 'No registrado' }}</p>
                <p><strong>Ciudad:</strong> {{ u.ciudad || 'No registrada' }}</p>
              </div>

              <!-- EDIT MODE -->
              <div class="edit-form" *ngIf="usuarioEditando === u.id">
                <input type="text" [(ngModel)]="u.nombre" placeholder="Nombre" class="edit-input" />
                <input type="text" [(ngModel)]="u.apellido" placeholder="Apellido" class="edit-input" />
                <input type="text" [(ngModel)]="u.telefono" placeholder="Teléfono" class="edit-input" />
                <input type="text" [(ngModel)]="u.ciudad" placeholder="Ciudad" class="edit-input" />
                
                <div class="edit-actions">
                  <button class="pm-btn-primary small-btn" (click)="guardarEdicion(u)">
                    <ion-icon name="save-outline"></ion-icon> Guardar
                  </button>
                  <button class="pm-btn-danger small-btn cancel-btn" (click)="cancelarEdicion()">
                    <ion-icon name="close-outline"></ion-icon> Cancelar
                  </button>
                </div>
              </div>
            </div>

            <div class="user-actions">
              <!-- Approve Admin -->
              <button 
                *ngIf="u.rol !== 'admin' && usuarioEditando !== u.id" 
                class="pm-btn-primary promote-btn" 
                [class.highlight]="u.solicita_admin == 1"
                (click)="hacerAdmin(u)"
              >
                <ion-icon name="shield-checkmark-outline"></ion-icon>
                {{ u.solicita_admin == 1 ? 'Aprobar Solicitud de Admin' : 'Ascender a Admin' }}
              </button>

              <div class="crud-action-buttons" *ngIf="usuarioEditando !== u.id">
                <button class="crud-icon-btn edit" (click)="activarEdicion(u)" title="Modificar">
                  <ion-icon name="create-outline"></ion-icon>
                </button>
                <button class="crud-icon-btn delete" (click)="eliminar(u)" title="Eliminar" *ngIf="u.id !== 1">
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
    .admin-users-content {
      --background: #F4F9FD;
    }
    .container {
      padding: 20px;
    }
    .banner {
      background: #F4F3FF;
      border: 1px solid rgba(127, 86, 217, 0.2);
      border-radius: 20px;
      padding: 16px;
      margin-bottom: 20px;
      h2 {
        font-size: 1.1rem;
        font-weight: 800;
        color: #5925DC;
        margin: 0 0 4px 0;
      }
      p {
        font-size: 0.82rem;
        color: #6941C6;
        margin: 0;
      }
    }
    .section-title h3 {
      font-size: 1.05rem;
      font-weight: 800;
      color: #101828;
      margin: 0 0 14px 0;
    }
    .users-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .user-card {
      background: #FFFFFF;
      border-radius: 20px;
      padding: 16px;
      border: 1px solid #EAECF0;
      box-shadow: 0 4px 14px rgba(0,0,0,0.03);

      &.admin-card {
        border-color: rgba(127, 86, 217, 0.3);
        background: #FAFAFF;
      }
    }
    .role-tag {
      display: inline-block;
      font-size: 0.72rem;
      font-weight: 800;
      padding: 3px 10px;
      border-radius: 12px;
      background: #E0F7FA;
      color: #00C2E8;
      margin-bottom: 6px;

      &.admin {
        background: #F4F3FF;
        color: #7F56D9;
      }
      &.requesting {
        background: #FFF4ED;
        color: #E26F20;
        border: 1px solid #F9DBAF;
      }
    }
    .user-main h4 {
      font-size: 1.1rem;
      font-weight: 800;
      color: #101828;
      margin: 0 0 8px 0;
    }
    .user-details p {
      font-size: 0.82rem;
      color: #475467;
      margin: 2px 0;
    }
    .user-actions {
      margin-top: 12px;
      padding-top: 10px;
      border-top: 1px dashed #EAECF0;
      display: flex;
      gap: 8px;
      align-items: center;
      justify-content: space-between;
      flex-wrap: wrap;
    }
    .promote-btn {
      flex: 1;
      padding: 8px 10px;
      font-size: 0.8rem;
      background: linear-gradient(135deg, #7F56D9 0%, #9E77ED 100%);
      box-shadow: 0 4px 12px rgba(127, 86, 217, 0.25);
      white-space: nowrap;
    }
    .promote-btn.highlight {
      background: linear-gradient(135deg, #E26F20 0%, #F59042 100%);
      box-shadow: 0 4px 12px rgba(226, 111, 32, 0.25);
    }
    .crud-action-buttons {
      display: flex;
      gap: 6px;
    }
    .crud-icon-btn {
      width: 32px;
      height: 32px;
      border-radius: 8px;
      border: none;
      display: flex;
      align-items: center;
      justify-content: center;
      cursor: pointer;
      font-size: 1.1rem;
      &.edit { background: #E0F7FA; color: #00C2E8; }
      &.delete { background: #FEF3F2; color: #F04438; }
    }
    .edit-form {
      display: flex;
      flex-direction: column;
      gap: 8px;
      margin-top: 10px;
    }
    .edit-input {
      padding: 6px 10px;
      border-radius: 8px;
      border: 1px solid #D0D5DD;
      font-size: 0.85rem;
      outline: none;
    }
    .edit-actions {
      display: flex;
      gap: 8px;
    }
    .small-btn {
      padding: 6px 10px;
      font-size: 0.8rem;
      border-radius: 8px;
    }
    .cancel-btn {
      background: #F2F4F7;
      color: #344054;
      border: 1px solid #D0D5DD;
    }
  `]
})
export class AdminUsersModalComponent implements OnInit {
  usuarios: Usuario[] = [];
  usuarioEditando: number | null = null;
  respaldoUsuario: any = null;

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService
  ) {
    addIcons({ closeCircleOutline, shieldCheckmarkOutline, personOutline, checkmarkCircleOutline, createOutline, trashOutline, saveOutline, closeOutline });
  }

  ngOnInit() {
    this.cargarUsuarios();
  }

  cargarUsuarios() {
    this.authService.obtenerUsuarios().subscribe(data => {
      if (Array.isArray(data)) {
        this.usuarios = data.map(u => ({
          ...u,
          id: Number(u.id)
        })).sort((a, b) => {
          const reqA = a.solicita_admin == 1 ? 1 : 0;
          const reqB = b.solicita_admin == 1 ? 1 : 0;
          return reqB - reqA;
        });
      } else {
        this.usuarios = [];
      }
    });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  hacerAdmin(u: Usuario) {
    if (confirm(`¿Promover a ${u.nombre} ${u.apellido || ''} como Administrador del sistema?`)) {
      this.authService.promoverAAdmin(u.id).subscribe(res => {
        alert(res.mensaje || 'Usuario ascendido a Administrador');
        this.cargarUsuarios();
      });
    }
  }

  activarEdicion(u: Usuario) {
    this.usuarioEditando = u.id;
    this.respaldoUsuario = { ...u };
  }

  cancelarEdicion() {
    if (this.usuarioEditando && this.respaldoUsuario) {
      const index = this.usuarios.findIndex(x => x.id === this.usuarioEditando);
      if (index !== -1) {
        this.usuarios[index] = this.respaldoUsuario;
      }
    }
    this.usuarioEditando = null;
    this.respaldoUsuario = null;
  }

  guardarEdicion(u: Usuario) {
    this.authService.modificarUsuario(u).subscribe(res => {
      alert(res.mensaje || 'Usuario actualizado');
      this.usuarioEditando = null;
      this.respaldoUsuario = null;
      this.cargarUsuarios();
    });
  }

  eliminar(u: Usuario) {
    if (confirm(`¿Eliminar permanentemente al usuario ${u.nombre}? Esta acción no se puede deshacer.`)) {
      this.authService.eliminarUsuario(u.id).subscribe(res => {
        alert(res.mensaje || 'Usuario eliminado');
        this.cargarUsuarios();
      });
    }
  }
}
