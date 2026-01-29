import { Component, OnInit } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

import { supabase } from '../../core/supabase.client';

type Role = 'admin' | 'inspector';

@Component({
  standalone: true,
  selector: 'app-inicio',
  templateUrl: './inicio.page.html',
  styleUrls: ['./inicio.page.scss'],
  imports: [IonicModule, CommonModule, RouterModule],
})
export class InicioPage implements OnInit {
  nombre: string = 'Usuario';
  avatarInitials: string = 'US';
  avatarColor: string = '#009688';

  role: Role = 'inspector';
  isAdmin = false;

  constructor(private router: Router) {}

  async ngOnInit() {
    // Datos UI desde caché
    const displayName =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        'Usuario').trim();

    const initials =
      localStorage.getItem('avatarInitials') || this.getInitials(displayName);

    const color =
      localStorage.getItem('avatarColor') || '#009688';

    this.nombre = displayName || 'Usuario';
    this.avatarInitials = initials || 'US';
    this.avatarColor = color;

    // Rol desde caché (se setea en login)
    const cachedRole = (localStorage.getItem('currentUserRole') || 'inspector').toLowerCase();
    this.role = cachedRole === 'admin' ? 'admin' : 'inspector';
    this.isAdmin = this.role === 'admin';

    // (Opcional, recomendado) Revalidar rol desde DB si existe userId
    // Esto evita que por error quede rol viejo en cache.
    const userId = localStorage.getItem('currentUserId');
    if (userId) {
      try {
        const { data } = await supabase
          .from('profiles')
          .select('role')
          .eq('id', userId)
          .maybeSingle();

        const dbRole = String((data as any)?.role ?? '').toLowerCase();
        const finalRole: Role = dbRole === 'admin' ? 'admin' : 'inspector';

        this.role = finalRole;
        this.isAdmin = finalRole === 'admin';

        localStorage.setItem('currentUserRole', finalRole);
        localStorage.setItem('isAdmin', this.isAdmin ? 'true' : 'false');
      } catch {
        // si falla, no pasa nada
      }
    }
  }

  private getInitials(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last  = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase() || 'US';
  }

  // 🔽 Navegación del menú
  goToUsuario() { this.router.navigateByUrl('/perfil'); }
  goToInicio() { this.router.navigateByUrl('/inicio'); }
  goToNuevaInspeccion() { this.router.navigateByUrl('/nuevainspeccion'); }
  goToHistorial() { this.router.navigateByUrl('/historial'); }

  // ✅ Opción solo admin (puede ser placeholder por ahora)
  goToAdminPanel() {
    // Si aún no tienes ruta, puedes dejarlo en toast o crear una página después.
    // Por ahora, lo mandamos a historial (o crea /admin cuando quieras).
    this.router.navigateByUrl('/admin');
  }

  async cerrarSesion() {
    await supabase.auth.signOut();

    // limpiar cache UI
    localStorage.removeItem('displayName');
    localStorage.removeItem('avatarInitials');
    localStorage.removeItem('avatarColor');
    localStorage.removeItem('lastEmail');
    localStorage.removeItem('token');
    localStorage.removeItem('currentUserEmail');
    localStorage.removeItem('currentUserId');
    localStorage.removeItem('currentUserRole');
    localStorage.removeItem('isAdmin');
    localStorage.removeItem('nombre');

    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
