import { Routes } from '@angular/router';

import { TabsPage } from './tabs.page';

export const routes: Routes = [
  {
    path: 'tabs',
    component: TabsPage,
    children: [
      {
        path: 'inicio',
        loadComponent: () =>
          import('../inicio/inicio.page').then((m) => m.InicioPage),
      },
      {
        path: 'adopciones',
        loadComponent: () =>
          import('../adopciones/adopciones.page').then((m) => m.AdopcionesPage),
      },
      {
        path: 'perfil',
        loadComponent: () =>
          import('../perfil/perfil.page').then((m) => m.PerfilPage),
      },
      {
        path: 'seguimiento',
        loadComponent: () =>
          import('../seguimiento/seguimiento.page').then((m) => m.SeguimientoPage),
      },
      {
        path: 'mapa',
        loadComponent: () =>
          import('../mapa/mapa.page').then((m) => m.MapaPage),
      },
      {
        path: 'red-ayuda',
        loadComponent: () =>
          import('../red-ayuda/red-ayuda.page').then((m) => m.RedAyudaPage),
      },
      {
        path: '',
        redirectTo: '/tabs/inicio',
        pathMatch: 'full',
      },
    ],
  },
  {
    path: '',
    redirectTo: '/tabs/inicio',
    pathMatch: 'full',
  }
];