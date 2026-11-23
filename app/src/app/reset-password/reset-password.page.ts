import { ChangeDetectorRef, Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { IonContent, IonHeader, IonToolbar, IonTitle, IonIcon } from '@ionic/angular';
import { ActivatedRoute, Router } from '@angular/router';
import { AuthService } from '../services/auth.service';
import { addIcons } from 'ionicons';
import { eyeOutline, eyeOffOutline, checkmarkCircleOutline, closeCircleOutline } from 'ionicons/icons';
import { finalize } from 'rxjs/operators';

@Component({
  selector: 'app-reset-password',
  standalone: true,
  imports: [CommonModule, FormsModule, IonContent, IonHeader, IonToolbar, IonTitle, IonIcon],
  template: `
    <ion-header class="ion-no-border">
      <ion-toolbar style="--background: #FFFFFF;">
        <ion-title style="font-weight: 800; color: #101828; text-align: center;">Recuperar Contraseña</ion-title>
      </ion-toolbar>
    </ion-header>

    <ion-content class="reset-content">
      <div class="reset-box">
        
        <div *ngIf="!token">
          <div class="auth-error">
            <ion-icon name="close-circle-outline"></ion-icon>
            El enlace de recuperación es inválido o no existe.
          </div>
          <button class="pm-btn-outline full-width" (click)="irAInicio()">Volver al Inicio</button>
        </div>

        <div *ngIf="token && !exito">
          <h2 class="title">Crea una nueva contraseña</h2>
          <p class="subtitle">Asegúrate de que tenga al menos 8 caracteres, incluyendo mayúsculas, minúsculas, números y símbolos.</p>
          
          <div class="form-group">
            <label>Nueva contraseña *</label>
            <div class="password-wrapper">
              <input [type]="mostrarContrasena ? 'text' : 'password'" [(ngModel)]="contrasena" placeholder="Mínimo 8 caracteres" class="pm-input" [class.input-error]="contrasena && !contrasenaValida" />
              <button type="button" class="password-toggle" (click)="mostrarContrasena = !mostrarContrasena">
                <ion-icon [name]="mostrarContrasena ? 'eye-off-outline' : 'eye-outline'"></ion-icon>
              </button>
            </div>
            <small *ngIf="contrasena && !contrasenaValida" class="field-error">Falta: {{ requisitosFaltantes.join(', ') }}.</small>
          </div>

          <div class="form-group">
            <label>Confirmar contraseña *</label>
            <div class="password-wrapper">
              <input [type]="mostrarContrasena ? 'text' : 'password'" [(ngModel)]="confirmacion" placeholder="Repite la contraseña" class="pm-input" [class.input-error]="confirmacion && !coinciden" />
            </div>
            <small *ngIf="confirmacion && !coinciden" class="field-error">Las contraseñas no coinciden.</small>
          </div>

          <div *ngIf="errorMensaje" class="auth-error mt-2">
            {{ errorMensaje }}
          </div>

          <button class="pm-btn-primary full-width" (click)="cambiarContrasena()" [disabled]="!formularioValido || procesando">
            {{ procesando ? 'Procesando...' : 'Cambiar contraseña' }}
          </button>
        </div>

        <div *ngIf="exito" class="success-box">
          <ion-icon name="checkmark-circle-outline" class="success-icon"></ion-icon>
          <h2>Contraseña actualizada correctamente</h2>
          <p>Ya puedes iniciar sesión con tu nueva contraseña.</p>
          <button class="pm-btn-primary full-width mt-3" (click)="irAInicio()">Volver a iniciar sesión</button>
        </div>

      </div>
    </ion-content>
  `,
  styles: [`
    .reset-content { --background: #F4F9FD; }
    .reset-box { max-width: 400px; margin: 40px auto; padding: 24px; background: white; border-radius: 20px; box-shadow: 0 4px 20px rgba(0,0,0,0.05); }
    .title { font-size: 1.4rem; font-weight: 800; color: #101828; margin: 0 0 8px 0; text-align: center; }
    .subtitle { font-size: 0.9rem; color: #667085; text-align: center; margin-bottom: 24px; line-height: 1.5; }
    .form-group { margin-bottom: 16px; }
    .form-group label { display: block; font-size: 0.82rem; font-weight: 700; color: #344054; margin-bottom: 6px; }
    .pm-input { width: 100%; padding: 12px 14px; border-radius: 12px; border: 1px solid #D0D5DD; background: #FFFFFF; font-size: 0.95rem; outline: none; }
    .pm-input:focus { border-color: #00C2E8; box-shadow: 0 0 0 3px rgba(0, 194, 232, 0.1); }
    .password-wrapper { position: relative; }
    .password-wrapper .pm-input { padding-right: 48px; }
    .password-toggle { position: absolute; top: 50%; right: 8px; transform: translateY(-50%); border: 0; background: transparent; color: #667085; font-size: 1.2rem; cursor: pointer; }
    .input-error { border-color: #F04438; }
    .field-error { display: block; margin-top: 5px; color: #D92D20; font-size: 0.8rem; }
    .auth-error { display: flex; align-items: center; gap: 8px; padding: 12px; border: 1px solid #FDA29B; border-radius: 10px; background: #FEF3F2; color: #B42318; font-size: 0.85rem; font-weight: 600; margin-bottom: 16px; }
    .full-width { width: 100%; margin-top: 16px; }
    .pm-btn-primary { background: #00C2E8; color: white; border: none; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; cursor: pointer; }
    .pm-btn-primary:disabled { opacity: 0.5; cursor: not-allowed; }
    .pm-btn-outline { background: transparent; color: #344054; border: 1px solid #D0D5DD; padding: 14px; border-radius: 12px; font-weight: 700; font-size: 1rem; cursor: pointer; }
    .success-box { text-align: center; padding: 20px 0; }
    .success-icon { font-size: 4rem; color: #12B76A; margin-bottom: 16px; }
    .success-box h2 { font-size: 1.2rem; color: #101828; font-weight: 800; margin: 0 0 10px 0; }
    .success-box p { color: #475467; font-size: 0.95rem; }
    .mt-2 { margin-top: 12px; }
    .mt-3 { margin-top: 24px; }
  `]
})
export class ResetPasswordPage implements OnInit {
  token: string | null = null;
  contrasena = '';
  confirmacion = '';
  mostrarContrasena = false;
  procesando = false;
  exito = false;
  errorMensaje = '';

  constructor(
    private route: ActivatedRoute,
    private router: Router,
    private authService: AuthService,
    private changeDetector: ChangeDetectorRef
  ) {
    addIcons({ eyeOutline, eyeOffOutline, checkmarkCircleOutline, closeCircleOutline });
  }

  ngOnInit() {
    this.token = this.route.snapshot.queryParamMap.get('token');
  }

  get requisitosFaltantes(): string[] {
    const faltantes: string[] = [];
    if (this.contrasena.length < 8) faltantes.push('mínimo 8 caracteres');
    if (!/[A-Z]/.test(this.contrasena)) faltantes.push('una mayúscula');
    if (!/[a-z]/.test(this.contrasena)) faltantes.push('una minúscula');
    if (!/[0-9]/.test(this.contrasena)) faltantes.push('un número');
    if (!/[!@#$%^&*(),.?":{}|<>_\-\[\]\\/]/.test(this.contrasena)) faltantes.push('un carácter especial');
    return faltantes;
  }

  get contrasenaValida(): boolean {
    return this.requisitosFaltantes.length === 0;
  }

  get coinciden(): boolean {
    return this.contrasena === this.confirmacion;
  }

  get formularioValido(): boolean {
    return this.contrasenaValida && this.coinciden && this.contrasena.length > 0;
  }

  cambiarContrasena() {
    if (!this.formularioValido) return;
    
    this.procesando = true;
    this.errorMensaje = '';

    this.authService.resetPassword(this.token!, this.contrasena).pipe(
      finalize(() => {
        this.procesando = false;
        this.changeDetector.markForCheck();
      })
    ).subscribe({
      next: res => {
        if (res.exito) {
          this.exito = true;
        } else {
          this.errorMensaje = res.mensaje || 'Hubo un error al cambiar la contraseña. El enlace pudo haber expirado.';
        }
        this.changeDetector.markForCheck();
      },
      error: err => {
        console.error('Error al restablecer la contraseña:', err);
        this.errorMensaje = 'No se pudo completar el restablecimiento. Inténtalo de nuevo.';
        this.changeDetector.markForCheck();
      }
    });
  }

  irAInicio() {
    this.router.navigate(['/tabs/inicio']);
  }
}
