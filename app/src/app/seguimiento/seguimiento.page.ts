import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { filter, take } from 'rxjs';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonIcon, IonBadge, IonSpinner, ModalController } from '@ionic/angular';
import { SeguimientoService, Adopcion, Seguimiento } from '../services/seguimiento.service';
import { AuthService } from '../services/auth.service';
import { MascotasService } from '../services/mascotas.service';
import { addIcons } from 'ionicons';
import { calendarOutline, checkmarkCircleOutline, ellipseOutline, alertCircleOutline, timeOutline, closeCircleOutline, lockClosedOutline } from 'ionicons/icons';
import { SeguimientoModalComponent } from '../components/seguimiento-modal/seguimiento-modal.component';
import { AdminSolicitudModalComponent } from '../components/solicitud-admin-modal/solicitud-admin-modal.component';
import { MascotaModalComponent } from '../components/mascota-modal/mascota-modal.component';

@Component({
  selector: 'app-seguimiento',
  templateUrl: './seguimiento.page.html',
  styleUrls: ['./seguimiento.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon, IonBadge, IonSpinner]
})
export class SeguimientoPage {
  adopciones: Adopcion[] = [];
  todasLasSolicitudes: Adopcion[] = [];
  vistaActual: 'mis-adopciones' | 'admin-solicitudes' = 'mis-adopciones';
  cargandoSolicitudes = false;
  cargandoAdopciones = true;
  errorSolicitudes: string | null = null;

  constructor(
    private seguimientoService: SeguimientoService,
    private mascotasService: MascotasService,
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ calendarOutline, checkmarkCircleOutline, ellipseOutline, alertCircleOutline, timeOutline, closeCircleOutline, lockClosedOutline });
  }

  ionViewWillEnter() {
    this.authService.sesionVerificada$
      .pipe(filter(verificada => verificada), take(1))
      .subscribe(() => this.cargarDatos());
  }

  trackByAdopcionId(_index: number, adopcion: Adopcion): number {
    return adopcion.id;
  }

  cargarDatos() {
    if (this.authService.usuarioActual) {
      this.cargandoAdopciones = true;
      this.seguimientoService.obtenerAdopcionesDeUsuario(this.authService.usuarioActual.id).subscribe(data => {
        // Ordenar: primero pendientes, luego aprobadas (seguimiento), luego finalizadas/rechazadas
        this.adopciones = data.sort((a, b) => b.id - a.id);
        this.cargandoAdopciones = false;
        this.cdr.detectChanges();
      });

      if (this.authService.esAdmin && this.vistaActual === 'admin-solicitudes') {
        this.cargarSolicitudesAdmin();
      }
    } else {
      this.adopciones = [];
      this.cargandoAdopciones = false;
      this.todasLasSolicitudes = [];
      this.cargandoSolicitudes = false;
      this.errorSolicitudes = null;
      this.cdr.detectChanges();
    }
  }

  cargarSolicitudesAdmin() {
    if (!this.authService.sesionVerificada) {
      this.cargandoSolicitudes = true;
      return;
    }

    this.cargandoSolicitudes = true;
    this.errorSolicitudes = null;
    this.cdr.detectChanges();

    this.seguimientoService.obtenerTodasLasAdopciones().subscribe({
      next: data => {
        if (!Array.isArray(data)) {
          this.todasLasSolicitudes = [];
          this.errorSolicitudes = 'El servidor respondió con un formato inesperado. Intenta consultar de nuevo.';
          this.cargandoSolicitudes = false;
          this.cdr.detectChanges();
          return;
        }
        this.todasLasSolicitudes = data.sort((a, b) => b.id - a.id);
        this.cargandoSolicitudes = false;
        this.cdr.detectChanges();
      },
      error: err => {
        this.todasLasSolicitudes = [];
        this.cargandoSolicitudes = false;
        this.errorSolicitudes = err.status === 401
          ? 'Tu sesión ya no está activa. Inicia sesión nuevamente para consultar las solicitudes.'
          : err.status === 403
            ? 'Tu cuenta no tiene permisos de administrador para consultar las solicitudes.'
            : 'No se pudieron cargar las solicitudes. Verifica la conexión e inténtalo de nuevo.';
        this.cdr.detectChanges();
      }
    });
  }

  get solicitudesPendientes() {
    return this.todasLasSolicitudes.filter(s => {
      const isPending = s.estado_general === 'Pendiente de revisión' || s.estado_general === 'En revisión';
      const isAlreadyApproved = this.todasLasSolicitudes.some(other => 
        other.mascota_id === s.mascota_id && 
        (other.estado_general === 'Aprobada' || other.estado_general === 'Seguimiento finalizado')
      );
      return isPending && !isAlreadyApproved;
    });
  }

  get solicitudesProcesadas() {
    return this.todasLasSolicitudes.filter(s => s.estado_general !== 'Pendiente de revisión' && s.estado_general !== 'En revisión');
  }

  async verDetalleMascota(mascota: any) {
    if (!mascota) return;
    const petId = mascota.id || mascota.animal_id;
    if (petId) {
      this.mascotasService.obtenerMascotaPorId(petId).subscribe(async (pet) => {
        const modal = await this.modalCtrl.create({
          component: MascotaModalComponent,
          componentProps: { mascota: pet || mascota },
          cssClass: 'modal-mascota',
          backdropDismiss: true,
          keyboardClose: true
        });
        await modal.present();
      });
    } else {
      const modal = await this.modalCtrl.create({
        component: MascotaModalComponent,
        componentProps: { mascota },
        cssClass: 'modal-mascota',
        backdropDismiss: true,
        keyboardClose: true
      });
      await modal.present();
    }
  }

  seleccionarVista(vista: 'mis-adopciones' | 'admin-solicitudes') {
    this.vistaActual = vista;
    if (vista === 'admin-solicitudes' && this.authService.esAdmin) {
      this.cargarSolicitudesAdmin();
    }
    this.cdr.detectChanges();
  }

  cambiarVista(event: any) {
    if (event && event.detail && event.detail.value) {
      this.vistaActual = event.detail.value;
    }
    this.cdr.detectChanges();
  }

  calcularProgreso(adopcion: Adopcion): number {
    if (!adopcion.seguimientos || adopcion.seguimientos.length === 0) return 0;
    const completados = adopcion.seguimientos.filter(s => s.estado === 'Completado').length;
    return (completados / 4) * 100;
  }

  obtenerProximoSeguimiento(adopcion: Adopcion): Seguimiento | undefined {
    return adopcion.seguimientos?.find(s => s.estado === 'Pendiente');
  }

  esSeguimientoDisponible(seguimiento: Seguimiento): boolean {
    if (seguimiento.estado === 'Completado') return false;
    const hoy = new Date();
    const hoyStr = `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
    return hoyStr >= seguimiento.fecha_programada;
  }

  async abrirFormulario(adopcion: Adopcion, seguimiento: Seguimiento) {
    if (!this.esSeguimientoDisponible(seguimiento)) {
      alert(`Este seguimiento estará disponible a partir del ${seguimiento.fecha_programada}.`);
      return;
    }

    const modal = await this.modalCtrl.create({
      component: SeguimientoModalComponent,
      componentProps: { adopcion, seguimiento },
      cssClass: 'modal-seguimiento'
    });
    
    modal.onDidDismiss().then((result) => {
      if (result.data) {
        this.seguimientoService.guardarReporteSeguimiento(adopcion.id, seguimiento.id, result.data).subscribe(() => {
          this.cargarDatos();
        });
      }
    });
    
    await modal.present();
  }

  async reportarProblemaPosterior(adopcion: Adopcion) {
    const seguimientoMock: Seguimiento = {
      id: Date.now(),
      adopcion_id: adopcion.id,
      tipo: 90,
      fecha_programada: (() => {
        const hoy = new Date();
        return `${hoy.getFullYear()}-${String(hoy.getMonth() + 1).padStart(2, '0')}-${String(hoy.getDate()).padStart(2, '0')}`;
      })(),
      estado: 'Pendiente'
    };
    
    const modal = await this.modalCtrl.create({
      component: SeguimientoModalComponent,
      componentProps: { adopcion, seguimiento: seguimientoMock, esReportePosterior: true },
      cssClass: 'modal-seguimiento'
    });
    
    await modal.present();
  }

  async revisarSolicitudAdmin(adopcion: Adopcion) {
    const modal = await this.modalCtrl.create({
      component: AdminSolicitudModalComponent,
      componentProps: { adopcion },
      cssClass: 'modal-revision'
    });
    
    modal.onDidDismiss().then(() => {
      this.cargarDatos();
    });
    
    await modal.present();
  }

  getColorEstado(estado: string): string {
    switch (estado) {
      case 'Pendiente de revisión': return 'warning';
      case 'Aprobada': return 'primary';
      case 'Rechazada': return 'danger';
      case 'Seguimiento finalizado': return 'success';
      default: return 'medium';
    }
  }
}
