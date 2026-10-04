import { Component, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { ModalController, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon } from '@ionic/angular';
import { addIcons } from 'ionicons';
import { shieldCheckmarkOutline, logInOutline, logOutOutline, chevronForwardOutline, keySharp, personCircleSharp, callOutline, locationOutline, createOutline, saveOutline, closeCircleOutline } from 'ionicons/icons';
import { AuthService } from '../services/auth.service';
import { AuthModalComponent } from '../components/auth-modal/auth-modal.component';
import { FormsModule } from '@angular/forms';

@Component({
  selector: 'app-perfil',
  templateUrl: 'perfil.page.html',
  styleUrls: ['perfil.page.scss'],
  standalone: true,
  imports: [CommonModule, FormsModule, IonHeader, IonToolbar, IonTitle, IonContent, IonIcon]
})
export class PerfilPage {

  modoEdicion = false;
  usuarioEditado: any = {};
  guardando = false;

  constructor(
    public authService: AuthService,
    private modalCtrl: ModalController,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ shieldCheckmarkOutline, logInOutline, logOutOutline, chevronForwardOutline, keySharp, personCircleSharp, callOutline, locationOutline, createOutline, saveOutline, closeCircleOutline });
  }

  ionViewWillEnter() {
    this.cdr.detectChanges();
  }

  async abrirLogin() {
    const modal = await this.modalCtrl.create({
      component: AuthModalComponent,
      cssClass: 'modal-auth'
    });
    modal.onDidDismiss().then(() => {
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  editarPerfil() {
    this.modoEdicion = true;
    const user = this.authService.usuarioActual;
    this.usuarioEditado = {
      id: user?.id,
      nombre: user?.nombre,
      apellido: user?.apellido || '',
      correo: user?.correo,
      telefono: user?.telefono || '',
      ciudad: user?.ciudad || '',
      rol: user?.rol
    };
  }

  cancelarEdicion() {
    this.modoEdicion = false;
  }

  guardarCambios() {
    if (!this.usuarioEditado.nombre || !this.usuarioEditado.correo) {
      alert('Nombre y correo son obligatorios.');
      return;
    }
    this.guardando = true;
    this.authService.modificarUsuario(this.usuarioEditado).subscribe(res => {
      this.guardando = false;
      if (res.exito) {
        alert('Perfil actualizado correctamente.');
        this.modoEdicion = false;
        // Update local user state
        const updatedUser = { ...this.authService.usuarioActual, ...this.usuarioEditado };
        localStorage.setItem('petmatch_user', JSON.stringify(updatedUser));
        // We can reload the window or manually update the subject, but authService doesn't expose a method to update the subject directly easily from outside.
        // I will use setRole to indirectly update or just reload.
        window.location.reload();
      } else {
        alert('Error al actualizar el perfil: ' + res.mensaje);
      }
    });
  }

  cerrarSesion() {
    this.authService.logout();
    this.cdr.detectChanges();
    alert('Has cerrado sesión correctamente.');
  }
}