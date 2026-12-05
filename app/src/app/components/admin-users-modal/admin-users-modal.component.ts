import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { 
  ModalController, 
  IonHeader, 
  IonToolbar, 
  IonTitle, 
  IonButtons, 
  IonButton, 
  IonIcon, 
  IonContent
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  closeCircleOutline, 
  shieldCheckmarkOutline, 
  personOutline, 
  checkmarkCircleOutline, 
  createOutline, 
  trashOutline, 
  saveOutline, 
  closeOutline,
  refreshOutline,
  pawOutline,
  warningOutline,
  documentTextOutline,
  locationOutline,
  calendarOutline
} from 'ionicons/icons';
import { AuthService, Usuario } from '../../services/auth.service';
import { MascotasService, Avistamiento, Estadisticas, Mascota } from '../../services/mascotas.service';
import { MascotaModalComponent } from '../mascota-modal/mascota-modal.component';

@Component({
  selector: 'app-admin-users-modal',
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    IonHeader, 
    IonToolbar, 
    IonTitle, 
    IonButtons, 
    IonButton, 
    IonIcon, 
    IonContent
  ],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; color: #101828;">Control de Usuarios e Informes (Admin)</ion-title>
        <ion-buttons slot="end">
          <ion-button (click)="consultarTodo()" title="Volver a consultar base de datos" class="consultar-hdr-btn">
            <ion-icon name="refresh-outline" style="font-size: 1.2rem; color: #00C2E8;"></ion-icon>
            <span style="font-size: 0.85rem; font-weight: 700; color: #00C2E8; margin-left: 4px;">Consultar</span>
          </ion-button>
          <ion-button (click)="cerrar()">
            <ion-icon name="close-circle-outline" style="font-size: 1.6rem; color: #667085;"></ion-icon>
          </ion-button>
        </ion-buttons>
      </ion-toolbar>
    </ion-header>

    <ion-content class="admin-users-content">
      <div class="container">

        <!-- DASHBOARD DE ESTADÍSTICAS DEL ADMINISTRADOR (CARGA AUTOMÁTICA) -->
        <div class="stats-overview-grid">
          <div class="stat-card">
            <div class="stat-icon purple">
              <ion-icon name="person-outline"></ion-icon>
            </div>
            <div class="stat-info">
              <span class="stat-label">Usuarios Registrados</span>
              <strong class="stat-value">{{ totalUsuarios }}</strong>
              <small class="stat-sub">Admins: {{ conteoAdmins }} | Generales: {{ conteoGenerales }}</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon cyan">
              <ion-icon name="paw-outline"></ion-icon>
            </div>
            <div class="stat-info">
              <span class="stat-label">Mascotas Registradas</span>
              <strong class="stat-value">{{ totalMascotas }}</strong>
              <small class="stat-sub">{{ totalDisponibles }} disponibles en adopción</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon orange">
              <ion-icon name="warning-outline"></ion-icon>
            </div>
            <div class="stat-info">
              <span class="stat-label">Reportes del Sistema</span>
              <strong class="stat-value">{{ totalReportes }}</strong>
              <small class="stat-sub">Perdidos, avistamientos y maltrato</small>
            </div>
          </div>

          <div class="stat-card">
            <div class="stat-icon green">
              <ion-icon name="document-text-outline"></ion-icon>
            </div>
            <div class="stat-info">
              <span class="stat-label">Adopciones / Procesos</span>
              <strong class="stat-value">{{ totalAdopciones }}</strong>
              <small class="stat-sub">En proceso o finalizadas</small>
            </div>
          </div>
        </div>

        <!-- PESTAÑAS: GESTIÓN DE USUARIOS vs INFORMES / REPORTES (UN SOLO CLIC) -->
        <div class="tab-segment-wrapper">
          <div class="custom-tab-bar">
            <button type="button" class="tab-btn" [class.active]="pestanaActiva === 'usuarios'" (click)="seleccionarPestana('usuarios')">
              👥 Usuarios
            </button>
            <button type="button" class="tab-btn" [class.active]="pestanaActiva === 'informes'" (click)="seleccionarPestana('informes')">
              📑 Informes Recientes
            </button>
          </div>
        </div>

        <!-- SECCIÓN 1: CONTROL DE USUARIOS -->
        <div *ngIf="pestanaActiva === 'usuarios'">
          <div class="banner">
            <h2>Panel de Control de Permisos de Usuarios</h2>
            <p>Datos consultados automáticamente de la base de datos. Como Administrador puedes promover cuentas para otorgarles permisos de gestión.</p>
          </div>

          <div class="section-title-row">
            <h3>Usuarios Registrados</h3>
            <button class="pm-btn-primary small-btn" (click)="consultarTodo()">
              <ion-icon name="refresh-outline"></ion-icon> Consultar
            </button>
          </div>

          <div class="users-list">
            <div *ngIf="errorUsuarios && !cargando" class="empty-users-box" role="alert">
              <p>{{ errorUsuarios }}</p>
              <button class="pm-btn-primary small-btn" (click)="consultarTodo()">Intentar nuevamente</button>
            </div>

            <div *ngIf="usuarios.length === 0 && !cargando && !errorUsuarios" class="empty-users-box">
              <p>No se encontraron usuarios registrados en la base de datos.</p>
              <button class="pm-btn-primary small-btn" (click)="consultarTodo()">Consultar Nuevamente</button>
            </div>

            <div *ngFor="let u of usuarios; trackBy: trackByUsuarioId" class="user-card" [class.admin-card]="u.rol === 'admin'">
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

        <!-- SECCIÓN 2: INFORMES Y REPORTES DEL SISTEMA -->
        <div *ngIf="pestanaActiva === 'informes'">
          <div class="banner informes-banner">
            <h2>Informes y Reportes del Sistema</h2>
            <p>Visualización de alertas ciudadanas, avistamientos y reportes registrados en la plataforma.</p>
          </div>

          <!-- Mini resumen de desglose de reportes -->
          <div class="reportes-summary-bar">
            <div class="report-badge-chip chip-orange">
              <span>🐾 Perdidos: <strong>{{ conteoPerdidos }}</strong></span>
            </div>
            <div class="report-badge-chip chip-green">
              <span>🔎 Encontrados: <strong>{{ conteoEncontrados }}</strong></span>
            </div>
            <div class="report-badge-chip chip-red">
              <span>🏠 Abandono: <strong>{{ conteoAbandono }}</strong></span>
            </div>
            <div class="report-badge-chip chip-purple">
              <span>🚨 Maltrato: <strong>{{ conteoMaltrato }}</strong></span>
            </div>
            <div class="report-badge-chip chip-blue">
              <span>📍 Avistamientos: <strong>{{ conteoAvistamientos }}</strong></span>
            </div>
          </div>

          <div class="section-title-row">
            <h3>Informes Recientes</h3>
            <button class="pm-btn-primary small-btn" type="button" (click)="consultarTodo()">
              <ion-icon name="refresh-outline"></ion-icon> Consultar
            </button>
          </div>

          <div class="informes-list">
            <div *ngIf="reportes.length === 0 && !cargando" class="empty-users-box">
              <p>No se encontraron reportes o avistamientos registrados en la base de datos.</p>
              <button class="pm-btn-primary small-btn" (click)="consultarTodo()">Consultar Nuevamente</button>
            </div>

            <div *ngFor="let r of reportes; trackBy: trackByReporteId" class="informe-card" (click)="verDetalleReporte(r)" style="cursor: pointer;">
              <div class="informe-header">
                <div>
                  <span class="tipo-tag">{{ r.tipo_reporte || 'avistamiento' }}</span>
                  <span class="especie-pill">{{ r.especie || 'Animal' }}</span>
                  <h4>{{ r.nombre_animal }}</h4>
                </div>
                <span class="status-badge" [class.eval]="r.estado === 'En evaluación'">{{ r.estado || 'Registrado' }}</span>
              </div>

              <div *ngIf="r.imagen_evidencia || r.foto" style="margin-bottom: 8px; border-radius: 6px; overflow: hidden; max-height: 140px;">
                <img [src]="r.imagen_evidencia || r.foto" style="width: 100%; height: 140px; object-fit: cover;" alt="Evidencia">
              </div>

              <p class="informe-desc">{{ r.descripcion }}</p>

              <div class="informe-meta">
                <div class="meta-item">
                  <ion-icon name="location-outline"></ion-icon>
                  <span>{{ r.ubicacion }}</span>
                </div>
                <div class="meta-item" *ngIf="r.fecha_reporte || r.fecha_avistamiento">
                  <ion-icon name="calendar-outline"></ion-icon>
                  <span>{{ r.fecha_reporte || r.fecha_avistamiento }}</span>
                </div>
                <div class="meta-item reporter">
                  <ion-icon name="person-outline"></ion-icon>
                  <span>{{ r.nombre_usuario || 'Anónimo' }}</span>
                </div>
              </div>

              <div class="informe-actions">
                <button class="pm-btn-danger small-btn delete-rep-btn" (click)="$event.stopPropagation(); eliminarReporte(r.id)">
                  <ion-icon name="trash-outline"></ion-icon> Eliminar Reporte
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
    .consultar-hdr-btn {
      --padding-start: 8px;
      --padding-end: 8px;
    }

    /* STATS OVERVIEW GRID */
    .stats-overview-grid {
      display: grid;
      grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));
      gap: 12px;
      margin-bottom: 18px;
    }
    .stat-card {
      background: #FFFFFF;
      border-radius: 18px;
      padding: 14px;
      display: flex;
      align-items: center;
      gap: 12px;
      border: 1px solid #EAECF0;
      box-shadow: 0 2px 10px rgba(0,0,0,0.03);
    }
    .stat-icon {
      width: 44px;
      height: 44px;
      border-radius: 12px;
      display: flex;
      align-items: center;
      justify-content: center;
      font-size: 1.4rem;
      flex-shrink: 0;
      &.purple { background: #F4F3FF; color: #7F56D9; }
      &.cyan { background: #E0F7FA; color: #00C2E8; }
      &.orange { background: #FFF4ED; color: #E26F20; }
      &.green { background: #ECFDF3; color: #12B76A; }
    }
    .stat-info {
      display: flex;
      flex-direction: column;
    }
    .stat-label {
      font-size: 0.76rem;
      color: #667085;
      font-weight: 600;
    }
    .stat-value {
      font-size: 1.3rem;
      color: #101828;
      font-weight: 800;
      line-height: 1.2;
    }
    .stat-sub {
      font-size: 0.7rem;
      color: #98A2B3;
      margin-top: 2px;
    }

    /* TAB SEGMENT */
    .tab-segment-wrapper {
      margin-bottom: 18px;
    }
    .custom-tab-bar {
      display: flex;
      background: #F2F4F7;
      border-radius: 14px;
      padding: 4px;
      gap: 6px;
    }
    .tab-btn {
      flex: 1;
      padding: 10px 16px;
      border: none;
      background: transparent;
      border-radius: 10px;
      font-weight: 700;
      font-size: 0.92rem;
      color: #667085;
      cursor: pointer;
      transition: all 0.2s ease;
      display: flex;
      align-items: center;
      justify-content: center;
      gap: 6px;
      &.active {
        background: #FFFFFF;
        color: #101828;
        box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
      }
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
      &.informes-banner {
        background: #E0F7FA;
        border-color: rgba(0, 194, 232, 0.3);
        h2 { color: #00838F; }
        p { color: #006064; }
      }
    }

    .section-title-row {
      display: flex;
      justify-content: space-between;
      align-items: center;
      margin: 0 0 14px 0;
      h3 {
        font-size: 1.05rem;
        font-weight: 800;
        color: #101828;
        margin: 0;
      }
    }

    /* SUMMARY BAR FOR REPORTES */
    .reportes-summary-bar {
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
      margin-bottom: 16px;
    }
    .report-badge-chip {
      padding: 6px 12px;
      border-radius: 20px;
      font-size: 0.78rem;
      display: inline-flex;
      align-items: center;
      font-weight: 500;
      strong { font-weight: 800; margin-left: 4px; }
      &.chip-orange { background: #FFF4ED; color: #B54708; }
      &.chip-green { background: #ECFDF3; color: #027A48; }
      &.chip-red { background: #FEF3F2; color: #B42318; }
      &.chip-purple { background: #F4F3FF; color: #6941C6; }
      &.chip-blue { background: #E0F7FA; color: #00838F; }
    }

    .users-list, .informes-list {
      display: flex;
      flex-direction: column;
      gap: 14px;
    }
    .user-card, .informe-card {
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

    .role-tag, .tipo-tag {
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
    .especie-pill {
      font-size: 0.72rem;
      font-weight: 700;
      background: #F2F4F7;
      color: #475467;
      padding: 3px 8px;
      border-radius: 8px;
      margin-left: 6px;
    }

    .user-main h4, .informe-header h4 {
      font-size: 1.1rem;
      font-weight: 800;
      color: #101828;
      margin: 4px 0 8px 0;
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
      padding: 6px 12px;
      font-size: 0.8rem;
      border-radius: 8px;
      display: inline-flex;
      align-items: center;
      gap: 4px;
    }
    .cancel-btn {
      background: #F2F4F7;
      color: #344054;
      border: 1px solid #D0D5DD;
    }

    /* INFORME CARD */
    .informe-header {
      display: flex;
      justify-content: space-between;
      align-items: flex-start;
    }
    .status-badge {
      font-size: 0.72rem;
      font-weight: 700;
      padding: 3px 8px;
      border-radius: 10px;
      background: #ECFDF3;
      color: #027A48;
      &.eval { background: #FEF3F2; color: #B42318; }
    }
    .informe-desc {
      font-size: 0.85rem;
      color: #344054;
      margin: 8px 0;
      line-height: 1.4;
    }
    .informe-meta {
      display: flex;
      flex-wrap: wrap;
      gap: 12px;
      font-size: 0.78rem;
      color: #667085;
      padding-top: 8px;
      border-top: 1px dashed #EAECF0;
    }
    .meta-item {
      display: inline-flex;
      align-items: center;
      gap: 4px;
      ion-icon { color: #00C2E8; }
    }
    .informe-actions {
      margin-top: 10px;
      display: flex;
      justify-content: flex-end;
    }
    .delete-rep-btn {
      font-size: 0.75rem;
      padding: 4px 8px;
    }
    .empty-users-box {
      text-align: center;
      padding: 30px 20px;
      background: #FFFFFF;
      border-radius: 20px;
      border: 1px dashed #D0D5DD;
      p { color: #667085; font-size: 0.9rem; margin-bottom: 12px; }
    }
  `]
})
export class AdminUsersModalComponent implements OnInit {
  usuarios: Usuario[] = [];
  reportes: Avistamiento[] = [];
  estadisticas: Estadisticas | null = null;
  usuarioEditando: number | null = null;
  respaldoUsuario: any = null;
  pestanaActiva: 'usuarios' | 'informes' = 'usuarios';
  cargando = false;
  errorUsuarios: string | null = null;

  get totalInformes(): number {
    return this.estadisticas?.total_reportes ?? this.reportes.length;
  }

  get totalUsuarios(): number {
    return this.estadisticas?.usuarios ?? this.usuarios.length;
  }

  get totalMascotas(): number {
    return this.estadisticas?.mascotas_registradas ?? 0;
  }

  get totalDisponibles(): number {
    return this.estadisticas?.mascotas_disponibles ?? 0;
  }

  get totalReportes(): number {
    return this.estadisticas?.total_reportes ?? this.reportes.length;
  }

  get totalAdopciones(): number {
    return this.estadisticas?.adopciones ?? 0;
  }

  get conteoPerdidos(): number {
    return this.estadisticas?.reportes_perdidos ?? 0;
  }

  get conteoEncontrados(): number {
    return this.estadisticas?.reportes_encontrados ?? 0;
  }

  get conteoAbandono(): number {
    return this.estadisticas?.reportes_abandono ?? 0;
  }

  get conteoMaltrato(): number {
    return this.estadisticas?.reportes_maltrato ?? 0;
  }

  get conteoAvistamientos(): number {
    return this.estadisticas?.avistamientos ?? this.reportes.length;
  }

  get conteoAdmins(): number {
    return this.estadisticas?.usuarios_admin ?? this.usuarios.filter(u => u.rol === 'admin').length;
  }

  get conteoGenerales(): number {
    return this.estadisticas?.usuarios_generales ?? this.usuarios.filter(u => u.rol !== 'admin').length;
  }

  constructor(
    private modalCtrl: ModalController,
    private authService: AuthService,
    private mascotasService: MascotasService,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ 
      closeCircleOutline, 
      shieldCheckmarkOutline, 
      personOutline, 
      checkmarkCircleOutline, 
      createOutline, 
      trashOutline, 
      saveOutline, 
      closeOutline,
      refreshOutline,
      pawOutline,
      warningOutline,
      documentTextOutline,
      locationOutline,
      calendarOutline
    });
  }

  ngOnInit() {
    this.mascotasService.estadisticas$.subscribe(stats => {
      if (stats) {
        this.estadisticas = stats;
        this.cdr.detectChanges();
      }
    });
    this.consultarTodo();
  }

  seleccionarPestana(pestana: 'usuarios' | 'informes') {
    this.pestanaActiva = pestana;
    this.cdr.detectChanges();
  }

  trackByUsuarioId(_index: number, usuario: Usuario): number {
    return usuario.id;
  }

  trackByReporteId(index: number, reporte: Avistamiento): number {
    return reporte.id ?? index;
  }

  cambiarPestana(event: any) {
    if (event && event.detail && event.detail.value) {
      this.pestanaActiva = event.detail.value;
    }
    this.cdr.detectChanges();
  }

  // Consulta general que actualiza automáticamente estadísticas, usuarios e informes
  consultarTodo() {
    this.cargando = true;
    this.cargarEstadisticas();
    this.cargarUsuarios();
    this.cargarInformes();
  }

  cargarEstadisticas() {
    this.mascotasService.cargarEstadisticas().subscribe(stats => {
      this.estadisticas = stats;
      this.cdr.detectChanges();
    });
  }

  cargarUsuarios() {
    this.errorUsuarios = null;
    this.authService.obtenerUsuarios().subscribe({
      next: data => {
        this.cargando = false;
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
        this.cdr.detectChanges();
      },
      error: err => {
        this.cargando = false;
        this.usuarios = [];
        this.errorUsuarios = err.status === 401
          ? 'Tu sesión ya no está activa. Inicia sesión nuevamente para consultar los usuarios.'
          : err.status === 403
            ? 'Tu cuenta no tiene permisos de administrador para consultar los usuarios.'
            : 'No se pudieron consultar los usuarios. Verifica la conexión e inténtalo de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  cargarInformes() {
    this.mascotasService.obtenerAvistamientos().subscribe(data => {
      if (Array.isArray(data)) {
        this.reportes = data;
      } else {
        this.reportes = [];
      }
      this.cdr.detectChanges();
    });
  }

  cerrar() {
    this.modalCtrl.dismiss();
  }

  hacerAdmin(u: Usuario) {
    if (confirm(`¿Promover a ${u.nombre} ${u.apellido || ''} como Administrador del sistema?`)) {
      this.authService.promoverAAdmin(u.id).subscribe(res => {
        alert(res.mensaje || 'Usuario ascendido a Administrador');
        this.consultarTodo();
      });
    }
  }

  activarEdicion(u: Usuario) {
    this.usuarioEditando = u.id;
    this.respaldoUsuario = { ...u };
    this.cdr.detectChanges();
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
    this.cdr.detectChanges();
  }

  guardarEdicion(u: Usuario) {
    this.authService.modificarUsuario(u).subscribe(res => {
      if (res?.exito !== true) {
        this.cancelarEdicion();
        alert('No se pudo modificar el usuario: ' + (res?.mensaje || 'El servidor no confirmó el cambio.'));
        return;
      }

      this.usuarios = this.usuarios.map(usuario => usuario.id === u.id ? { ...u } : usuario);
      if (this.authService.usuarioActual?.id === u.id) {
        this.authService.actualizarUsuarioActual(u);
      }
      this.usuarioEditando = null;
      this.respaldoUsuario = null;
      this.cdr.detectChanges();
      alert(res.mensaje || 'Usuario modificado correctamente.');
    });
  }

  eliminar(u: Usuario) {
    if (confirm(`¿Eliminar permanentemente al usuario ${u.nombre}? Esta acción no se puede deshacer.`)) {
      this.authService.eliminarUsuario(u.id).subscribe(res => {
        if (res?.exito !== true) {
          alert('No se pudo eliminar el usuario: ' + (res?.mensaje || 'El servidor no confirmó la eliminación.'));
          return;
        }

        this.usuarios = this.usuarios.filter(usuario => usuario.id !== u.id);
        this.cdr.detectChanges();
        this.cargarEstadisticas();
        alert(res.mensaje || 'Usuario eliminado correctamente.');
      });
    }
  }

  eliminarReporte(id?: number) {
    if (!id) return;
    if (confirm('¿Eliminar este reporte de la base de datos?')) {
      this.mascotasService.eliminarAvistamiento(id).subscribe(res => {
        if (res?.exito !== true) {
          alert('No se pudo eliminar el reporte: ' + (res?.mensaje || 'El servidor no confirmó la eliminación.'));
          return;
        }

        this.reportes = this.reportes.filter(reporte => reporte.id !== id);
        this.cdr.detectChanges();
        this.cargarEstadisticas();
        alert('Reporte eliminado con éxito.');
      });
    }
  }

  async verDetalleReporte(r: Avistamiento) {
    if (!r) return;

    if (r.animal_id) {
      this.mascotasService.obtenerMascotaPorId(r.animal_id).subscribe(async (pet) => {
        const modal = await this.modalCtrl.create({
          component: MascotaModalComponent,
          componentProps: { mascota: pet || this.convertirReporteAMascota(r) },
          cssClass: 'modal-mascota',
          backdropDismiss: true,
          keyboardClose: true
        });
        await modal.present();
      });
    } else {
      const modal = await this.modalCtrl.create({
        component: MascotaModalComponent,
        componentProps: { mascota: this.convertirReporteAMascota(r) },
        cssClass: 'modal-mascota',
        backdropDismiss: true,
        keyboardClose: true
      });
      await modal.present();
    }
  }

  private convertirReporteAMascota(r: Avistamiento): Mascota {
    return {
      id: r.id || 0,
      nombre: r.nombre_animal || 'Animal Reportado',
      especie: r.especie || 'Mascota',
      descripcion: r.descripcion || 'Sin descripción adicional',
      ubicacion: r.ubicacion || 'No especificada',
      imagen: r.imagen_evidencia || r.foto || 'assets/shapes.svg',
      estado: r.tipo_reporte === 'encontrado' ? 'Encontrado' : ((r.estado as any) || 'Registrado'),
      tipo_caso: (r.tipo_reporte as any) || 'encontrado',
      fecha_reporte: r.fecha_reporte || r.fecha_avistamiento,
      responsable_nombre: r.nombre_usuario || 'Comunidad PetMatch'
    };
  }
}
