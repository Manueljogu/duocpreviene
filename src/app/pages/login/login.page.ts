import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

import { AuthService } from '../../core/auth.service';
import { supabase } from '../../core/supabase.client';

type Role = 'admin' | 'inspector';

@Component({
  standalone: true,
  selector: 'app-login',
  templateUrl: './login.page.html',
  styleUrls: ['./login.page.scss'],
  imports: [IonicModule, CommonModule, ReactiveFormsModule, RouterModule]
})
export class LoginPage implements OnInit {
  form!: FormGroup;
  submitted = false;
  showPwd = false;

  constructor(
    private fb: FormBuilder,
    private router: Router,
    private toast: ToastController,
    private auth: AuthService
  ) {}

  async ngOnInit() {
    this.form = this.fb.group({
      usuario: ['', [Validators.required, Validators.email]],
      contrasena: ['', Validators.required],
    });

    // ✅ Si ya hay sesión, entra directo y carga rol/usuario
    try {
      const session = await this.auth.getSession();
      if (session?.user) {
        await this.loadProfileAndCache(session.user.id, session.user.email ?? '');
        this.router.navigate(['/inicio']);
      }
    } catch {
      // No hacemos nada si falla
    }
  }

  get f() { return this.form.controls; }
  togglePwd() { this.showPwd = !this.showPwd; }

  private titleCase(s: string) {
    return s.replace(/\w\S*/g, (txt) => txt[0].toUpperCase() + txt.slice(1).toLowerCase());
  }

  private getInitialsFromText(text: string) {
    const parts = text.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last  = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase() || text.slice(0, 2).toUpperCase();
  }

  private colorFromString(s: string) {
    let hash = 0;
    for (let i = 0; i < s.length; i++) {
      hash = s.charCodeAt(i) + ((hash << 5) - hash);
    }
    const palette = [
      '#009688', '#00796B', '#26A69A', '#00897B',
      '#43A047', '#2E7D32', '#1E88E5', '#5E35B1',
      '#6D4C41', '#F4511E'
    ];
    const idx = Math.abs(hash) % palette.length;
    return palette[idx];
  }

  private async presentToast(
    message: string,
    color: 'warning' | 'danger' | 'success' | 'medium' = 'medium',
    duration = 2200
  ) {
    const t = await this.toast.create({
      message,
      duration,
      color,
      position: 'top'
    });
    await t.present();
  }

  /**
   * ✅ Carga perfil (display_name/nombre/apellido/role) desde profiles
   * y guarda caché en localStorage para UI.
   */
  private async loadProfileAndCache(userId: string, email: string) {
    const { data, error } = await supabase
      .from('profiles')
      .select('display_name, nombre, apellido, role, email')
      .eq('id', userId)
      .maybeSingle();

    // Nombre para UI
    const fromProfile =
      (!error && data)
        ? (String(data.display_name || '').trim() ||
           `${String(data.nombre || '').trim()} ${String(data.apellido || '').trim()}`.trim())
        : '';

    const fallbackFromEmail = this.titleCase(
      String(email || '').split('@')[0].replace(/[.\-_]/g, ' ')
    ).trim();

    const displayName = (fromProfile || fallbackFromEmail || 'Usuario').trim();

    // Rol para UI (seguro)
    const roleRaw = String((data as any)?.role ?? 'inspector').toLowerCase();
    const role: Role = (roleRaw === 'admin') ? 'admin' : 'inspector';

    // Avatar UI
    const avatarInitials = this.getInitialsFromText(displayName || email);
    const avatarColor = this.colorFromString(displayName || email);

    // Cache UI
    localStorage.setItem('displayName', displayName);
    localStorage.setItem('avatarInitials', avatarInitials);
    localStorage.setItem('avatarColor', avatarColor);
    localStorage.setItem('nombre', displayName); // compat
    localStorage.setItem('lastEmail', String(email));
    localStorage.setItem('currentUserEmail', String(email));
    localStorage.setItem('currentUserId', String(userId));
    localStorage.setItem('currentUserRole', role);
    localStorage.setItem('isAdmin', role === 'admin' ? 'true' : 'false'); // ✅ útil para UI rápida
  }

  async onSubmit() {
    this.submitted = true;

    if (this.form.invalid) {
      await this.presentToast('Completa los campos requeridos.', 'warning', 2000);
      return;
    }

    const { usuario, contrasena } = this.form.value;
    const email = String(usuario).trim().toLowerCase();
    const password = String(contrasena);

    try {
      const res = await this.auth.signIn(email, password);
      const user = res.user;

      if (!user) {
        await this.presentToast('No se pudo iniciar sesión. Intenta nuevamente.', 'danger');
        return;
      }

      await this.loadProfileAndCache(user.id, user.email ?? email);

      await this.presentToast('✅ Sesión iniciada', 'success', 1200);
      this.router.navigate(['/inicio']);
    } catch (e: any) {
      const msg = String(e?.message ?? '');

      if (msg.toLowerCase().includes('invalid login credentials')) {
        await this.presentToast('Correo o contraseña incorrectos.', 'danger');
        return;
      }
      if (msg.toLowerCase().includes('email not confirmed')) {
        await this.presentToast('Debes confirmar tu correo antes de ingresar.', 'warning', 2600);
        return;
      }

      await this.presentToast(`Error: ${msg || 'desconocido'}`, 'danger', 2600);
    }
  }
}
