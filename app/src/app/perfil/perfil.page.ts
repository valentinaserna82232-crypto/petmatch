import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline, logInOutline, logOutOutline, chevronForwardOutline, keySharp, personCircleSharp, callOutline, locationOutline } from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { AuthModalComponent } from '../components/auth-modal/auth-modal.component';

@Component({
  selector: 'app-perfil',
  templateUrl: 'perfil.page.html',
  styleUrls: ['perfil.page.scss'],
  standalone: true,
  imports: [CommonModule, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon]
})
export class PerfilPage {

  constructor(
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ shieldCheckmarkOutline, logInOutline, logOutOutline, chevronForwardOutline, keySharp, personCircleSharp, callOutline, locationOutline });
  }

  ionViewWillEnter() {
    this.cdr.detectChanges();
  }

  async abrirLogin() {
    const modal = await this.modalCtrl.create({
      component: AuthModalComponent
    });
    modal.onDidDismiss().then(() => {
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  cerrarSesion() {
    this.authService.logout();
    this.cdr.detectChanges();
    alert('Has cerrado sesión correctamente.');
  }
}