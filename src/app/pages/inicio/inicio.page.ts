import { Component, OnInit } from '@angular/core';
import { IonicModule } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { Router, RouterModule } from '@angular/router';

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

  constructor(private router: Router) {}

  ngOnInit() {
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
  }

  private getInitials(fullName: string): string {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last  = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase() || 'US';
  }

  // 🔽 Métodos usados por el dropdown
  // 👈 AHORA navega a /perfil
  goToUsuario() {
    this.router.navigateByUrl('/perfil');
  }

  goToInicio() {
    this.router.navigateByUrl('/inicio');
  }

  goToNuevaInspeccion() {
    this.router.navigateByUrl('/nuevainspeccion');
  }

  goToHistorial() {
    this.router.navigateByUrl('/historial');
  }

  cerrarSesion() {
    // Limpia solo lo necesario, si quieres
    localStorage.removeItem('displayName');
    localStorage.removeItem('avatarInitials');
    localStorage.removeItem('avatarColor');
    localStorage.removeItem('lastEmail');
    localStorage.removeItem('token');

    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
