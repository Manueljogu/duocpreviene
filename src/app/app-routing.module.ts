import { NgModule } from '@angular/core';
import { PreloadAllModules, RouterModule, Routes } from '@angular/router';

const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },

  { path: 'inicio', loadComponent: () =>
      import('./pages/inicio/inicio.page').then(m => m.InicioPage) },

  { path: 'login', loadComponent: () =>
      import('./pages/login/login.page').then(m => m.LoginPage) },

  { path: 'nuevainspeccion', loadComponent: () =>
      import('./pages/nuevainspeccion/nuevainspeccion.page').then(m => m.NuevainspeccionPage) },

  { path: 'historial', loadComponent: () =>
      import('./pages/historial/historial.page').then(m => m.HistorialPage) },

  { path: 'home', loadChildren: () =>
      import('./home/home.module').then(m => m.HomePageModule) },

  { path: 'recuperar', loadComponent: () =>
      import('./pages/recuperar/recuperar.page').then(m => m.RecuperarPage) },

  { path: 'registro', loadComponent: () =>
      import('./pages/registro/registro.page').then(m => m.RegistroPage) },

  // ✅ Standalone: Perfil
  {
    path: 'perfil',
    loadComponent: () =>
      import('./pages/perfil/perfil.page').then(m => m.PerfilPage),
  },

  // 👇 SI quieres usar not-found standalone, déjala al final
  {
    path: '**',
    loadComponent: () =>
      import('./pages/not-found/not-found.page').then(m => m.NotFoundPage)
  }
];

@NgModule({
  imports: [RouterModule.forRoot(routes, { preloadingStrategy: PreloadAllModules })],
  exports: [RouterModule]
})
export class AppRoutingModule {}

