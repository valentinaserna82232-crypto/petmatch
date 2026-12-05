import { Component, OnInit, OnDestroy, ChangeDetectorRef } from '@angular/core';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';
import { 
  ModalController,
  IonHeader,
  IonToolbar,
  IonContent,
  IonIcon,
  IonSpinner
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
  heart,
  arrowUpOutline, 
  createOutline, 
  trashOutline, 
  warningOutline, 
  shieldCheckmarkSharp, 
  personSharp,
  logInOutline,
  peopleOutline,
  logOutOutline,
  refreshOutline,
  notificationsOutline
} from 'ionicons/icons';

import { MascotasService, Mascota, ESPECIES_PRINCIPALES, Estadisticas, TipoCaso } from '../services/mascotas.service';
import { AuthService, Usuario } from '../services/auth.service';
import { SeguimientoService } from '../services/seguimiento.service';
import { MascotaModalComponent } from '../components/mascota-modal/mascota-modal.component';
import { AdminCrudModalComponent } from '../components/admin-crud-modal/admin-crud-modal.component';
import { AuthModalComponent } from '../components/auth-modal/auth-modal.component';
import { NotificacionesModalComponent } from '../components/notificaciones-modal/notificaciones-modal.component';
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
    IonIcon,
    IonSpinner
  ]
})
export class InicioPage implements OnInit, OnDestroy {
  usuarioActual: Usuario | null = null;
  mascotas: Mascota[] = [];
  mascotaDestacada: Mascota | null = null;
  private intervaloDestacada: ReturnType<typeof setInterval> | null = null;
  private intervaloRevisionPlazos: ReturnType<typeof setInterval> | null = null;
  private intervaloNotificaciones: ReturnType<typeof setInterval> | null = null;
  
  // NAVEGACIÓN PRINCIPAL: Separación conceptual de módulos
  seccionPrincipal: 'adopciones' | 'reportes' | 'no_disponibles' = 'adopciones';
  subSeccionReportes: 'perdido' | 'encontrado' | 'presunto_abandono' | 'maltrato' | 'reunido' = 'perdido';
  mascotasReunidas: Mascota[] = [];
  cargandoReunidos = false;
  errorReunidos: string | null = null;
  private reunidosRequestVersion = 0;

  categoriaSeleccionada = 'All';
  otraEspecieSeleccionada = '';
  otrosAbierto = false;
  busqueda = '';
  busquedaAbierta = false;
  especiesOtras = ['Conejo', 'Hámster', 'Tortuga', 'Caballo', 'Cerdo', 'Erizo'];

  estadisticas: Estadisticas | null = null;
  conteoNotificacionesNoLeidas = 0;
  cargandoMascotas = false;
  eliminandoMascotaId: number | null = null;

  get totalMascotasDisponibles(): number {
    if (this.estadisticas && typeof this.estadisticas.mascotas_disponibles === 'number') {
      return this.estadisticas.mascotas_disponibles;
    }
    return this.mascotas.filter(m => m.estado === 'Disponible para adopción').length;
  }

  get totalReportesActivos(): number {
    // Si tenemos estadísticas sincronizadas de MySQL en el backend, usar el valor real y deduplicado
    if (this.estadisticas && typeof this.estadisticas.total_reportes === 'number') {
      return this.estadisticas.total_reportes;
    }
    return this.mascotas.filter(m => 
      m.tipo_caso && m.tipo_caso !== 'adopcion_directa' &&
      m.estado !== 'Disponible para adopción' && m.estado !== 'En proceso de adopción' &&
      m.estado !== 'Adoptado' && m.estado !== 'Reunido con propietario'
    ).length;
  }

  get totalAdopcionesRegistradas(): number {
    if (this.estadisticas && typeof this.estadisticas.adopciones_aceptadas === 'number') {
      return this.estadisticas.adopciones_aceptadas;
    }
    return this.conteoAdopciones;
  }

  get totalReportesRegistrados(): number {
    return this.estadisticas?.total_reportes ?? this.totalReportesActivos;
  }

  get conteoAdopciones(): number {
    let list = this.mascotas.filter(m => 
      m.estado === 'Disponible para adopción' || m.estado === 'En proceso de adopción'
    );
    if (this.categoriaSeleccionada && this.categoriaSeleccionada !== 'All') {
      if (this.categoriaSeleccionada === 'Otros') {
        if (this.otraEspecieSeleccionada) {
          list = list.filter(m => (m.especie || '').toLowerCase() === this.otraEspecieSeleccionada.toLowerCase());
        } else {
          list = list.filter(m => !['perro', 'gato', 'ave', 'pez'].includes((m.especie || '').toLowerCase()));
        }
      } else {
        list = list.filter(m => (m.especie || '').toLowerCase().includes(this.categoriaSeleccionada.toLowerCase()));
      }
    }
    if (this.busqueda && this.busqueda.trim()) {
      const q = this.busqueda.toLowerCase().trim();
      list = list.filter(m => 
        (m.nombre && m.nombre.toLowerCase().includes(q)) ||
        (m.descripcion && m.descripcion.toLowerCase().includes(q)) ||
        (m.raza && m.raza.toLowerCase().includes(q)) ||
        (m.ubicacion && m.ubicacion.toLowerCase().includes(q))
      );
    }
    return list.length;
  }

  conteoReportesPorTipo(tipo: string): number {
    // Si no hay filtro de especie ni búsqueda activa, usar datos reales y deduplicados de MySQL
    const sinFiltroCat = !this.categoriaSeleccionada || this.categoriaSeleccionada === 'All' || this.categoriaSeleccionada === 'Todos';
    const sinBusqueda = !this.busqueda || !this.busqueda.trim();

    if (sinFiltroCat && sinBusqueda && this.estadisticas) {
      if (tipo === 'perdido') return this.estadisticas.reportes_perdidos || 0;
      if (tipo === 'encontrado') return this.estadisticas.reportes_encontrados || 0;
      if (tipo === 'presunto_abandono') return this.estadisticas.reportes_abandono || 0;
      if (tipo === 'maltrato') return this.estadisticas.reportes_maltrato || 0;
    }

    let list = this.mascotas.filter(m => 
      m.estado !== 'Disponible para adopción' && m.estado !== 'En proceso de adopción' &&
      m.estado !== 'Adoptado' && m.estado !== 'Reunido con propietario'
    );
    if (this.categoriaSeleccionada && this.categoriaSeleccionada !== 'All') {
      if (this.categoriaSeleccionada === 'Otros') {
        if (this.otraEspecieSeleccionada) {
          list = list.filter(m => (m.especie || '').toLowerCase() === this.otraEspecieSeleccionada.toLowerCase());
        } else {
          list = list.filter(m => !['perro', 'gato', 'ave', 'pez'].includes((m.especie || '').toLowerCase()));
        }
      } else {
        list = list.filter(m => (m.especie || '').toLowerCase().includes(this.categoriaSeleccionada.toLowerCase()));
      }
    }
    if (this.busqueda && this.busqueda.trim()) {
      const q = this.busqueda.toLowerCase().trim();
      list = list.filter(m => 
        (m.nombre && m.nombre.toLowerCase().includes(q)) ||
        (m.descripcion && m.descripcion.toLowerCase().includes(q)) ||
        (m.raza && m.raza.toLowerCase().includes(q)) ||
        (m.ubicacion && m.ubicacion.toLowerCase().includes(q))
      );
    }
    if (tipo === 'maltrato') {
      return list.filter(m => m.tipo_caso === 'maltrato' || m.tipo_caso === 'presunto_maltrato').length;
    }
    return list.filter(m => m.tipo_caso === tipo).length;
  }

  get mascotasFiltradas() {
    let list = this.seccionPrincipal === 'reportes' && this.subSeccionReportes === 'reunido'
      ? this.mascotasReunidas
      : this.mascotas;

    // Filtro por categoría de especie
    if (this.categoriaSeleccionada && this.categoriaSeleccionada !== 'All') {
      if (this.categoriaSeleccionada === 'Otros') {
        if (this.otraEspecieSeleccionada) {
          list = list.filter(m => (m.especie || '').toLowerCase() === this.otraEspecieSeleccionada.toLowerCase());
        } else {
          list = list.filter(m => !['perro', 'gato', 'ave', 'pez'].includes((m.especie || '').toLowerCase()));
        }
      } else {
        list = list.filter(m => (m.especie || '').toLowerCase().includes(this.categoriaSeleccionada.toLowerCase()));
      }
    }

    // Filtro por texto de búsqueda
    if (this.busqueda && this.busqueda.trim()) {
      const q = this.busqueda.toLowerCase().trim();
      list = list.filter(m => 
        (m.nombre && m.nombre.toLowerCase().includes(q)) ||
        (m.descripcion && m.descripcion.toLowerCase().includes(q)) ||
        (m.raza && m.raza.toLowerCase().includes(q)) ||
        (m.ubicacion && m.ubicacion.toLowerCase().includes(q))
      );
    }

    if (this.seccionPrincipal === 'adopciones') {
      // Adopciones: Mostrar todos los que explícitamente están disponibles para adopción
      return list.filter(m => 
        (m.estado === 'Disponible para adopción' || m.estado === 'En proceso de adopción')
      );
    } else if (this.seccionPrincipal === 'no_disponibles') {
      return list.filter(m => m.estado === 'No disponible');
    } else {
      if (this.subSeccionReportes === 'reunido') {
        return list.filter(m => m.estado === 'Reunido con propietario');
      }

      // Reportes: Filtrar según la pestaña activa (perdido, encontrado, presunto_abandono, maltrato)
      // y EXCLUIR a los que ya pasaron a adopción para que no queden duplicados.
      return list.filter(m => 
        (m.tipo_caso === this.subSeccionReportes ||
        (this.subSeccionReportes === 'maltrato' && (m.tipo_caso === 'presunto_maltrato' || m.tipo_caso === 'maltrato')))
        && (m.estado !== 'Disponible para adopción' && m.estado !== 'En proceso de adopción'
          && m.estado !== 'Adoptado' && m.estado !== 'Reunido con propietario')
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
      heart,
      arrowUpOutline, 
      createOutline, 
      trashOutline, 
      warningOutline, 
      shieldCheckmarkSharp, 
      personSharp,
      logInOutline,
      peopleOutline,
      logOutOutline,
      refreshOutline,
      notificationsOutline
    });
  }

  ngOnInit() {
    this.authService.usuario$.subscribe(user => {
      this.usuarioActual = user;
      if (user && user.id) {
        this.mascotasService.obtenerNotificaciones(user.id).subscribe();
      } else {
        this.mascotasService.limpiarNotificaciones();
      }
      this.cdr.detectChanges();
    });

    this.mascotasService.conteoNoLeidas$.subscribe(count => {
      this.conteoNotificacionesNoLeidas = count;
      this.cdr.detectChanges();
    });

    this.mascotasService.cargandoMascotas$.subscribe(cargando => {
      this.cargandoMascotas = cargando;
      this.cdr.detectChanges();
    });

    this.mascotasService.mascotas$.subscribe(lista => {
      this.mascotas = lista.filter(m => !this.seguimientoService.esMascotaAdoptada(m.id));
      this.actualizarMascotaDestacada();
      const especiesPersonalizadas = this.mascotas
        .map(mascota => mascota.especie.trim())
        .filter(especie => especie && !ESPECIES_PRINCIPALES.includes(especie));
      this.especiesOtras = [...new Set([...this.especiesOtras, ...especiesPersonalizadas])].sort();
      this.cdr.detectChanges();
    });

    this.mascotasService.estadisticas$.subscribe(stats => {
      this.estadisticas = stats;
      this.cdr.detectChanges();
    });

    this.intervaloRevisionPlazos = setInterval(() => {
      this.consultarDatosYEstadisticas();
    }, 15 * 60 * 1000);
    this.intervaloNotificaciones = setInterval(() => {
      if (this.usuarioActual?.id) {
        this.mascotasService.obtenerNotificaciones(this.usuarioActual.id).subscribe();
      }
    }, 60 * 1000);
  }

  ngOnDestroy() {
    if (this.intervaloDestacada) {
      clearInterval(this.intervaloDestacada);
      this.intervaloDestacada = null;
    }
    if (this.intervaloRevisionPlazos) {
      clearInterval(this.intervaloRevisionPlazos);
      this.intervaloRevisionPlazos = null;
    }
    if (this.intervaloNotificaciones) {
      clearInterval(this.intervaloNotificaciones);
      this.intervaloNotificaciones = null;
    }
  }

  private actualizarMascotaDestacada() {
    const disponibles = this.mascotas.filter(
      mascota => mascota.estado === 'Disponible para adopción'
    );

    if (disponibles.length === 0) {
      this.mascotaDestacada = null;
      return;
    }

    if (this.mascotaDestacada &&
      disponibles.some(mascota => mascota.id === this.mascotaDestacada?.id)) {
      if (disponibles.length === 1) {
        this.mascotaDestacada = disponibles[0];
        return;
      }
    }

    if (!this.intervaloDestacada) {
      this.intervaloDestacada = setInterval(() => {
        this.cambiarMascotaDestacada();
      }, 7000);
    }

    this.cambiarMascotaDestacada();
  }

  private cambiarMascotaDestacada() {
    const disponibles = this.mascotas.filter(
      mascota => mascota.estado === 'Disponible para adopción'
    );

    if (disponibles.length === 0) {
      this.mascotaDestacada = null;
      this.cdr.detectChanges();
      return;
    }

    let siguiente = disponibles[Math.floor(Math.random() * disponibles.length)];
    if (disponibles.length > 1 && siguiente.id === this.mascotaDestacada?.id) {
      const alternativas = disponibles.filter(
        mascota => mascota.id !== this.mascotaDestacada?.id
      );
      siguiente = alternativas[Math.floor(Math.random() * alternativas.length)];
    }

    this.mascotaDestacada = siguiente;
    this.cdr.detectChanges();
  }

  ionViewWillEnter() {
    this.usuarioActual = this.authService.usuarioActual;
    if (this.usuarioActual && this.usuarioActual.id) {
      this.mascotasService.obtenerNotificaciones(this.usuarioActual.id).subscribe();
    }
    this.consultarDatosYEstadisticas();
  }

  consultarDatosYEstadisticas() {
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
    this.mascotasService.cargarEstadisticas().subscribe(stats => {
      this.estadisticas = stats;
      this.cdr.detectChanges();
    });
  }

  setSeccionPrincipal(seccion: 'adopciones' | 'reportes' | 'no_disponibles') {
    this.seccionPrincipal = seccion;
    this.cdr.detectChanges();
  }

  setSubSeccionReportes(sub: 'perdido' | 'encontrado' | 'presunto_abandono' | 'maltrato' | 'reunido') {
    this.subSeccionReportes = sub;
    this.errorReunidos = null;
    if (sub === 'reunido') {
      this.cargarMascotasReunidas();
    }
    this.cdr.detectChanges();
  }

  cargarMascotasReunidas() {
    const requestVersion = ++this.reunidosRequestVersion;
    this.cargandoReunidos = true;
    this.errorReunidos = null;
    this.mascotasReunidas = [];

    this.mascotasService.obtenerMascotasPorEstado('Reunido con propietario').subscribe({
      next: mascotas => {
        if (requestVersion !== this.reunidosRequestVersion) return;
        this.mascotasReunidas = mascotas;
        this.cargandoReunidos = false;
        this.cdr.detectChanges();
      },
      error: error => {
        if (requestVersion !== this.reunidosRequestVersion) return;
        console.error('No se pudieron cargar los casos reunidos con su propietario:', error);
        this.errorReunidos = 'No se pudieron cargar los casos reunidos. Intenta consultar de nuevo.';
        this.cargandoReunidos = false;
        this.cdr.detectChanges();
      }
    });
  }

  seleccionarCategoria(catId: string) {
    this.categoriaSeleccionada = catId;
    this.otraEspecieSeleccionada = '';
    this.otrosAbierto = false;
    this.mascotasService.cargarMascotas(catId, this.busqueda);
  }

  trackByMascotaId(_index: number, mascota: Mascota): number {
    return mascota.id;
  }

  toggleOtros() {
    this.otrosAbierto = !this.otrosAbierto;
    if (this.otrosAbierto) {
      this.categoriaSeleccionada = 'Otros';
      this.otraEspecieSeleccionada = '';
      this.mascotasService.cargarMascotas('Otros', this.busqueda);
    }
  }

  badgeClass(estado?: string): string {
    switch (estado) {
      case 'Disponible para adopción': return 'badge-available';
      case 'Pendiente de revisión': return 'badge-review';
      case 'Buscando propietario': return 'badge-searching';
      case 'Encontrado': return 'badge-searching';
      case 'En proceso de adopción': return 'badge-in-process';
      case 'Adoptado': return 'badge-adopted';
      case 'Reunido con propietario': return 'badge-adopted';
      case 'No disponible': return 'badge-nodisp';
      default: return 'badge-eval';
    }
  }

  estadoVisible(mascota: Mascota): string {
    return mascota.tipo_caso === 'encontrado' ? 'Encontrado' : (mascota.estado || 'Disponible');
  }

  seleccionarOtraEspecie(especie: string) {
    this.otraEspecieSeleccionada = especie;
    this.categoriaSeleccionada = especie ? especie : 'Otros';
    this.otrosAbierto = true;
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
  }

  onBuscar() {
    this.mascotasService.cargarMascotas(this.categoriaSeleccionada, this.busqueda);
  }

  esFavorita(mascotaId: number): boolean {
    return this.mascotasService.esFavorita(mascotaId, this.usuarioActual?.id);
  }

  alternarFavorito(event: Event, mascota: Mascota): void {
    event.stopPropagation();
    this.mascotasService.alternarFavorito(mascota.id, this.usuarioActual?.id);
    this.cdr.detectChanges();
  }

  toggleBusqueda() {
    this.busquedaAbierta = !this.busquedaAbierta;
  }

  // --- CONTROL DE ACCESOS Y MODALES ---

  async verDetalles(mascota: Mascota) {
    const modal = await this.modalCtrl.create({
      component: MascotaModalComponent,
      componentProps: { mascota },
      cssClass: 'modal-mascota'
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
      cssClass: 'modal-registrar-mascota'
    });
    modal.onDidDismiss().then(({ data }) => {
      if (!data?.reload) return;

      const tipoCaso = data.tipoCaso as TipoCaso | undefined;
      this.categoriaSeleccionada = 'All';
      this.otraEspecieSeleccionada = '';
      this.otrosAbierto = false;
      this.busqueda = '';
      if (tipoCaso === 'adopcion_directa') {
        this.seccionPrincipal = 'adopciones';
      } else if (tipoCaso) {
        this.seccionPrincipal = 'reportes';
        this.subSeccionReportes = tipoCaso === 'presunto_maltrato' ? 'maltrato' : tipoCaso;
      }
      this.consultarDatosYEstadisticas();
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
      cssClass: 'modal-registrar-mascota'
    });
    await modal.present();
  }

  // Eliminar Mascota (CRUD Admin Estricto)
  eliminarMascotaDirecto(event: Event, mascota: Mascota) {
    event.stopPropagation();
    if (this.eliminandoMascotaId !== null) return;
    if (!this.authService.esAdmin) {
      alert('Solo el Administrador puede eliminar registros.');
      return;
    }

    if (confirm(`¿Eliminar definitivamente el registro de ${mascota.nombre}?`)) {
      this.eliminandoMascotaId = mascota.id;
      this.mascotasService.eliminarMascota(mascota.id).subscribe({
        next: (res: any) => {
          this.eliminandoMascotaId = null;
          if (res?.exito !== true) {
            alert('Error al eliminar: ' + (res?.mensaje || 'El servidor no confirmó la eliminación.'));
          } else {
            this.mascotas = this.mascotas.filter(item => item.id !== mascota.id);
            this.cdr.detectChanges();
            alert('Mascota eliminada del registro.');
          }
        },
        error: err => {
          this.eliminandoMascotaId = null;
          this.cdr.detectChanges();
          alert('Error al eliminar: ' + (err?.error?.mensaje || 'No se pudo completar la solicitud.'));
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
      cssClass: 'modal-revision'
    });
    await modal.present();
  }

  // Modal Autenticación / Registro
  async abrirAuthModal() {
    const modal = await this.modalCtrl.create({
      component: AuthModalComponent,
      cssClass: 'modal-auth'
    });
    modal.onDidDismiss().then(() => {
      this.usuarioActual = this.authService.usuarioActual;
      if (this.usuarioActual && this.usuarioActual.id) {
        this.mascotasService.obtenerNotificaciones(this.usuarioActual.id).subscribe();
      }
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  irAlPerfil() {
    this.router.navigate(['/tabs/perfil']);
  }

  // Modal de Notificaciones en PetMatch
  async abrirNotificaciones() {
    if (!this.authService.estaAutenticado) {
      alert('Inicia sesión para consultar tus notificaciones.');
      this.abrirAuthModal();
      return;
    }

    const modal = await this.modalCtrl.create({
      component: NotificacionesModalComponent,
      cssClass: 'modal-notificaciones'
    });
    modal.onDidDismiss().then(() => {
      if (this.usuarioActual?.id) {
        this.mascotasService.obtenerNotificaciones(this.usuarioActual.id).subscribe();
      }
      this.cdr.detectChanges();
    });
    await modal.present();
  }

  // Modal Reporte / Avistamiento (¡Habilitado para todos de forma anónima!)
  async abrirReporteModal() {
    const modal = await this.modalCtrl.create({
      component: ReporteModalComponent,
      cssClass: 'modal-reporte'
    });
    modal.onDidDismiss().then(({ data }) => {
      if (!data?.reload) return;

      this.seccionPrincipal = 'reportes';
      if (['perdido', 'encontrado', 'presunto_abandono', 'maltrato'].includes(data.tipoReporte)) {
        this.subSeccionReportes = data.tipoReporte;
      }
      this.categoriaSeleccionada = 'All';
      this.otraEspecieSeleccionada = '';
      this.otrosAbierto = false;
      this.busqueda = '';
      this.consultarDatosYEstadisticas();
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
      cssClass: 'modal-admin-users'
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