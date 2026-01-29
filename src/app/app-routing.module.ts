import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  {
    path: 'login',
    loadComponent: () =>
      import('./pages/login/login.page').then(m => m.LoginPage)
  },

  {
    path: 'inicio',
    loadComponent: () =>
      import('./pages/inicio/inicio.page').then(m => m.InicioPage)
  },

  {
    path: 'nuevainspeccion',
    loadComponent: () =>
      import('./pages/nuevainspeccion/nuevainspeccion.page')
        .then(m => m.NuevainspeccionPage)
  },

  {
    path: 'historial',
    loadComponent: () =>
      import('./pages/historial/historial.page')
        .then(m => m.HistorialPage)
  },

  // ✅ Detalle de inspección
  {
    path: 'inspeccion/:id',
    loadComponent: () =>
      import('./pages/inspeccion/inspeccion.page')
        .then(m => m.InspeccionPage)
  },

  {
    path: 'recuperar',
    loadComponent: () =>
      import('./pages/recuperar/recuperar.page')
        .then(m => m.RecuperarPage)
  },

  {
    path: 'registro',
    loadComponent: () =>
      import('./pages/registro/registro.page')
        .then(m => m.RegistroPage)
  },

  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/perfil/perfil.page')
        .then(m => m.PerfilPage)
  },

  // ✅ Admin standalone
  {
    path: 'admin',
    loadComponent: () =>
      import('./pages/admin/admin.page').then(m => m.AdminPage),
  },

  // ⚠️ Ruta legacy (déjala solo si realmente la usas)
  {
    path: 'home',
    loadChildren: () =>
      import('./home/home.module').then(m => m.HomePageModule)
  },

  // ✅ Catch-all al final SIEMPRE
  { path: '**', redirectTo: 'login' }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule]
})
export class AppRoutingModule {}
