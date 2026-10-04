import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { addCircleOutline, alertCircleOutline, locationOutline, trashOutline, refreshOutline } from 'ionicons/icons';
import { MascotasService, Avistamiento } from '../services/mascotas.service';
import { AuthService } from '../services/auth.service';
import { ReporteModalComponent } from '../components/reporte-modal/reporte-modal.component';

@Component({
  selector: 'app-adopciones',
  templateUrl: 'adopciones.page.html',
  styleUrls: ['adopciones.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonButtons, IonButton, IonIcon, IonContent]
})
export class AdopcionesPage implements OnInit {
  reportes: Avistamiento[] = [];

  constructor(
    private mascotasService: MascotasService,
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ addCircleOutline, alertCircleOutline, locationOutline, trashOutline, refreshOutline });
  }

  ngOnInit() {
    this.cargarReportes();
  }

  ionViewWillEnter() {
    this.cargarReportes();
  }

  cargarReportes() {
    this.mascotasService.obtenerAvistamientos().subscribe(data => {
      this.reportes = data;
      this.cdr.detectChanges();
    });
  }

  async nuevoReporte() {
    const modal = await this.modalCtrl.create({
      component: ReporteModalComponent,
      cssClass: 'modal-reporte'
    });
    modal.onDidDismiss().then(() => this.cargarReportes());
    await modal.present();
  }

  eliminarReporte(id?: number) {
    if (!id) return;
    if (confirm('¿Eliminar este reporte de avistamiento de la base de datos?')) {
      this.mascotasService.eliminarAvistamiento(id).subscribe(() => {
        alert('Reporte eliminado de la base de datos.');
      });
    }
  }
}