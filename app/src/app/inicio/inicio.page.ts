import { Component, OnInit, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { 
  ModalController,
  IonHeader,
  IonToolbar,
  IonContent,
  IonIcon
} from '@ionic/angular';
import { addIcons } from 'ionicons';
import { 
  searchOutline, 
  pawOutline, 
  paw, 
  sparklesOutline, 
  paperPlaneOutline, 
  fishOutline, 
  addCircleOutline, 
  locationSharp, 
  heartOutline, 
  arrowUpOutline, 
  createOutline, 
  trashOutline, 
  warningOutline, 
  shieldCheckmarkSharp, 
  personSharp,
  logInOutline,
  peopleOutline,
  logOutOutline
} from 'ionicons/icons';

import { MascotasService, Mascota, ESPECIES_PRINCIPALES } from '../services/mascotas.service';
import { AuthService, Usuario } from '../services/auth.service';
import { SeguimientoService } from '../services/seguimiento.service';
import { MascotaModalComponent } from '../components/mascota-modal/mascota-modal.component';
import { AdminCrudModalComponent } from '../components/admin-crud-modal/admin-crud-modal.component';
import { AuthModalComponent } from '../components/auth-modal/auth-modal.component';
import { ReporteModalComponent } from '../components/reporte-modal/reporte-modal.component';
import { AdminUsersModalComponent } from '../components/admin-users-modal/admin-users-modal.component';
import { RevisionCasoModalComponent } from '../components/revision-caso-modal/revision-caso-modal.component';

@Component({
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  standalone: true,
  imports: [
    CommonModule, 
    FormsModule, 
    IonHeader, 
    IonToolbar, 
    IonContent, 
    IonIcon
  ]
})
export class InicioPage implements OnInit {
  usuarioActual: Usuario | null = null;
  mascotas: Mascota[] = [];
  
  // NAVEGACIÓN PRINCIPAL: Separación conceptual de módulos
  seccionPrincipal: 'adopciones' | 'reportes' = 'adopciones';
  subSeccionReportes: string = 'perdido';

  categoriaSeleccionada = 'All';
  otraEspecieSeleccionada = '';
  otrosAbierto = false;
  busqueda = '';
  busquedaAbierta = false;
  especiesOtras = ['Conejo', 'Hámster', 'Tortuga', 'Caballo', 'Cerdo', 'Erizo'];

  get mascotasFiltradas() {
    if (this.seccionPrincipal === 'adopciones') {
      // Adopciones: Mostrar todos los que explícitamente están disponibles para adopción (independientemente de su tipo de caso original)
      return this.mascotas.filter(m => 
        (m.estado === 'Disponible para adopción' || m.estado === 'En proceso de adopción')
      );
    } else {
      // Reportes: Filtrar según la pestaña activa (perdido, encontrado, presunto_abandono, maltrato)
      // y EXCLUIR a los que ya pasaron a adopción para que no queden duplicados.
      return this.mascotas.filter(m => 
        (m.tipo_caso === this.subSeccionReportes ||
        (this.subSeccionReportes === 'maltrato' && (m.tipo_caso === 'presunto_maltrato' || m.tipo_caso === 'maltrato')))
        && (m.estado !== 'Disponible para adopción' && m.estado !== 'En proceso de adopción')
      );
    }
  }

  categorias = [
    { id: 'All', nombre: 'Todas', icono: 'paw' },
    { id: 'Perro', nombre: 'Perros', icono: 'paw-outline' },
    { id: 'Gato', nombre: 'Gatos', icono: 'sparkles-outline' },
    { id: 'Ave', nombre: 'Aves', icono: 'paper-plane-outline' },
    { id: 'Pez', nombre: 'Peces', icono: 'fish-outline' }
  ];

  constructor(
    private mascotasService: MascotasService,
    public authService: AuthService,
    private seguimientoService: SeguimientoService,
    private modalCtrl: ModalController,
    private router: Router,
    private cdr: ChangeDetectorRef
  ) {
    addIcons({ 
      searchOutline, 
      pawOutline, 
      paw, 
      sparklesOutline, 
      paperPlaneOutline, 
      fishOutline, 
      addCircleOutline, 
      locationSharp, 
      heartOutline, 
      arrowUpOutline, 
      createOutline, 
      trashOutline, 
      warningOutline, 
      shieldCheckmarkSharp, 
      personSharp,
      logInOutline,
      peopleOutline,
      logOutOutline
    });
  }

  ngOnInit() {
    this.authService.usuario$.subscribe(user => {
      this.usuarioActual = user;
      this.cdr.detectChanges();
    });

    this.mascotasService.mascotas$.subscribe(lista => {
      this.mascotas = lista.filter(m => !this.seguimientoService.esMascotaAdoptada(m.id));
      const especiesPersonalizadas = this.mascotas
        .map(mascota => mascota.especie.trim())
        .filter(especie => especie && !ESPECIES_PRINCIPALES.includes(especie));
      this.especiesOtras = [...new Set([...this.especiesOtras, ...especiesPersonalizadas])].sort();
      this.cdr.detectChanges();
    });
  }

  ionViewWillEnter() {
    this.usuarioActual = this.authService.usuarioActual;
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
    this.cdr.detectChanges();
  }

  seleccionarCategoria(catId: string) {
    this.categoriaSeleccionada = catId;
    this.otraEspecieSeleccionada = '';
    this.otrosAbierto = false;
    this.mascotasService.cargarMascotas(catId, this.busqueda);
  }

  toggleOtros() {
    this.otrosAbierto = !this.otrosAbierto;
    if (this.otrosAbierto) {
      this.categoriaSeleccionada = 'Otros';
      this.otraEspecieSeleccionada = '';
      this.mascotasService.cargarMascotas('Otros', this.busqueda);
    }
  }

  estadoFiltro = '';

  filtrarPorEstado(estado: string) {
    this.estadoFiltro = estado;
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda, this.estadoFiltro);
  }

  badgeClass(estado?: string): string {
    switch (estado) {
      case 'Disponible para adopción': return 'badge-available';
      case 'Pendiente de revisión': return 'badge-review';
      case 'Buscando propietario': return 'badge-searching';
      case 'En proceso de adopción': return 'badge-in-process';
      case 'Adoptado': return 'badge-adopted';
      case 'No disponible': return 'badge-nodisp';
      default: return 'badge-eval';
    }
  }

  seleccionarOtraEspecie(especie: string) {
    this.otraEspecieSeleccionada = especie;
    this.categoriaSeleccionada = especie ? especie : 'Otros';
    this.otrosAbierto = true;
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda, this.estadoFiltro);
  }

  onBuscar() {
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda, this.estadoFiltro);
  }

  toggleBusqueda() {
    this.busquedaAbierta = !this.busquedaAbierta;
  }

  // --- CONTROL DE ACCESOS Y MODALES ---

  async verDetalles(mascota: Mascota) {
    const modal = await this.modalCtrl.create({
      component: MascotaModalComponent,
      componentProps: { mascota }
    });
    modal.onDidDismiss().then(() => {
      this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda, this.estadoFiltro);
    });
    await modal.present();
  }

  // Requiere estar autenticado para publicar mascota
  async abrirFormularioCrear() {
    if (!this.authService.estaAutenticado) {
      alert('Debes iniciar sesión o registrarte para publicar una mascota.');
      this.abrirAuthModal();
      return;
    }

    const modal = await this.modalCtrl.create({
      component: AdminCrudModalComponent,
      cssClass: 'pm-large-modal'
    });
    modal.onDidDismiss().then((res) => {
      this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  // Editar Mascota (CRUD Admin Estricto)
  async editarMascota(event: Event, mascota: Mascota) {
    event.stopPropagation();
    if (!this.authService.esAdmin) {
      alert('Solo los Administradores con permisos autorizados pueden modificar registros.');
      return;
    }

    const modal = await this.modalCtrl.create({
      component: AdminCrudModalComponent,
      componentProps: { mascotaExistente: mascota },
      cssClass: 'pm-large-modal'
    });
    modal.onDidDismiss().then((res) => {
      this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  // Eliminar Mascota (CRUD Admin Estricto)
  eliminarMascotaDirecto(event: Event, mascota: Mascota) {
    event.stopPropagation();
    if (!this.authService.esAdmin) {
      alert('Solo el Administrador puede eliminar registros.');
      return;
    }

    if (confirm(`¿Eliminar definitivamente el registro de ${mascota.nombre}?`)) {
      this.mascotasService.eliminarMascota(mascota.id).subscribe((res: any) => {
        if (res && res.exito === false) {
          alert('Error al eliminar: ' + res.mensaje);
        } else {
          alert('Mascota eliminada del registro.');
          this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
          this.cdr.detectChanges();
        }
      });
    }
  }

  // Revisión Administrativa de Caso (Dictamen Oficial)
  async revisarCasoAdmin(event: Event, mascota: Mascota) {
    event.stopPropagation();
    if (!this.authService.esAdmin) {
      alert('Solo el Administrador puede realizar revisiones oficiales.');
      return;
    }

    const modal = await this.modalCtrl.create({
      component: RevisionCasoModalComponent,
      componentProps: { mascota },
      cssClass: 'pm-large-modal'
    });
    modal.onDidDismiss().then(() => {
      this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda, this.estadoFiltro);
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  // Modal Autenticación / Registro
  async abrirAuthModal() {
    const modal = await this.modalCtrl.create({
      component: AuthModalComponent
    });
    modal.onDidDismiss().then(() => {
      this.usuarioActual = this.authService.usuarioActual;
      this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  irAlPerfil() {
    this.router.navigate(['/tabs/perfil']);
  }

  // Modal Reporte / Avistamiento (¡Habilitado para todos de forma anónima!)
  async abrirReporteModal() {
    const modal = await this.modalCtrl.create({
      component: ReporteModalComponent
    });
    modal.onDidDismiss().then(() => {
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  // Panel de Gestión de Usuarios para el Administrador
  async abrirPanelUsuariosAdmin() {
    if (!this.authService.esAdmin) {
      alert('Función restringida exclusivamente a Administradores.');
      return;
    }

    const modal = await this.modalCtrl.create({
      component: AdminUsersModalComponent,
      cssClass: 'pm-large-modal'
    });
    await modal.present();
  }

  cerrarSesion() {
    this.authService.logout();
    this.usuarioActual = null;
    this.cdr.detectChanges();
    alert('Has cerrado sesión correctamente.');
  }
}