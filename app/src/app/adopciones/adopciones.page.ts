import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, alertCircleOutline, locationOutline, trashOutline, refreshOutline } from 'ionicons/icons';
import { MascotasService, Avistamiento, Mascota } from '../services/mascotas.service';
import { AuthService } from '../services/auth.service';
import { ReporteModalComponent } from '../components/reporte-modal/reporte-modal.component';
import { MascotaModalComponent } from '../components/mascota-modal/mascota-modal.component';

@Component({
  selector: 'app-adopciones',
  templateUrl: 'adopciones.page.html',
  styleUrls: ['adopciones.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent]
})
export class AdopcionesPage {
  reportes: Avistamiento[] = [];

  constructor(
    private mascotasService: MascotasService,
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ addCircleOutline, alertCircleOutline, locationOutline, trashOutline, refreshOutline });
  }

  ionViewWillEnter() {
    this.cargarReportes();
  }

  trackByReporteId(index: number, reporte: Avistamiento): number {
    return reporte.id ?? index;
  }

  cargarReportes() {
    this.mascotasService.obtenerAvistamientos().subscribe(data => {
      this.reportes = data;
      this.cdr.detectChanges();
    });
  }

  async verDetalleReporte(r: Avistamiento) {
    if (!r) return;

    if (r.animal_id) {
      this.mascotasService.obtenerMascotaPorId(r.animal_id).subscribe(async (pet) => {
        if (pet) {
          const modal = await this.modalCtrl.create({
            component: MascotaModalComponent,
            componentProps: { mascota: pet },
            cssClass: 'modal-mascota',
            backdropDismiss: true,
            keyboardClose: true
          });
          await modal.present();
        } else {
          this.abrirModalGenericoReporte(r);
        }
      });
    } else {
      this.abrirModalGenericoReporte(r);
    }
  }

  private async abrirModalGenericoReporte(r: Avistamiento) {
    const mascotaFromReporte: Mascota = {
      id: r.id || 0,
      nombre: r.nombre_animal || 'Animal Reportado',
      especie: r.especie || 'Mascota',
      descripcion: r.descripcion || 'Sin descripción',
      ubicacion: r.ubicacion || 'No especificada',
      imagen: r.imagen_evidencia || r.foto || 'assets/shapes.svg',
      estado: r.tipo_reporte === 'encontrado' ? 'Encontrado' : ((r.estado as any) || 'Registrado'),
      tipo_caso: (r.tipo_reporte as any) || 'encontrado',
      fecha_reporte: r.fecha_reporte || r.fecha_avistamiento,
      responsable_nombre: r.nombre_usuario || 'Comunidad PetMatch'
    };

    const modal = await this.modalCtrl.create({
      component: MascotaModalComponent,
      componentProps: { mascota: mascotaFromReporte },
      cssClass: 'modal-mascota',
      backdropDismiss: true,
      keyboardClose: true
    });
    await modal.present();
  }

  async nuevoReporte() {
    const modal = await this.modalCtrl.create({
      component: ReporteModalComponent,
      cssClass: 'modal-reporte'
    });
    modal.onDidDismiss().then(result => {
      if (result.data?.reload) this.cargarReportes();
    });
    await modal.present();
  }

  eliminarReporte(id?: number) {
    if (!id) return;
    if (confirm('¿Eliminar este reporte de avistamiento de la base de datos?')) {
      this.mascotasService.eliminarAvistamiento(id).subscribe(() => {
        this.cargarReportes();
        this.mascotasService.cargarEstadisticas().subscribe();
        alert('Reporte eliminado de la base de datos.');
      });
    }
  }
}