import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonHeader, IonToolbar, IonTitle, IonContent, IonIcon, IonBadge, ModalController } from '@ionic/angular';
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
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon, IonBadge]
})
export class SeguimientoPage implements OnInit {
  adopciones: Adopcion[] = [];
  todasLasSolicitudes: Adopcion[] = [];
  vistaActual: 'mis-adopciones' | 'admin-solicitudes' = 'mis-adopciones';

  constructor(
    private seguimientoService: SeguimientoService,
    private mascotasService: MascotasService,
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ calendarOutline, checkmarkCircleOutline, ellipseOutline, alertCircleOutline, timeOutline, closeCircleOutline, lockClosedOutline });
  }

  ngOnInit() {
    this.cargarDatos();
  }

  ionViewWillEnter() {
    this.cargarDatos();
  }

  cargarDatos() {
    if (this.authService.usuarioActual) {
      this.seguimientoService.obtenerAdopcionesDeUsuario(this.authService.usuarioActual.id).subscribe(data => {
        // Ordenar: primero pendientes, luego aprobadas (seguimiento), luego finalizadas/rechazadas
        this.adopciones = data.sort((a, b) => b.id - a.id);
        this.cdr.detectChanges();
      });

      if (this.authService.esAdmin) {
        this.seguimientoService.obtenerTodasLasAdopciones().subscribe(data => {
           this.todasLasSolicitudes = data.sort((a, b) => b.id - a.id);
           this.cdr.detectChanges();
        });
      }
    } else {
      this.adopciones = [];
      this.todasLasSolicitudes = [];
      this.cdr.detectChanges();
    }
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
    const hoyStr = new Date().toISOString().split('T')[0];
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
      fecha_programada: new Date().toISOString().split('T')[0],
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
