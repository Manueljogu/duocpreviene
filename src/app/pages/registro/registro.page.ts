import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

import { supabase } from '../../core/supabase.client';

@Component({
  standalone: true,
  selector: 'app-registro',
  templateUrl: './registro.page.html',
  styleUrls: ['./registro.page.scss'],
  imports: [IonicModule, CommonModule, ReactiveFormsModule, RouterModule]
})
export class RegistroPage implements OnInit {
  form!: FormGroup;
  submitted = false;
  showPwd = false;

  constructor(
    private fb: FormBuilder,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit() {
    this.form = this.fb.group({
      nombre: ['', Validators.required],
      apellido: ['', Validators.required],
      usuario: ['', [Validators.required, Validators.email]], // email
      contrasena: ['', [Validators.required, Validators.minLength(6)]]
    });
  }

  get f() { return this.form.controls; }
  togglePwd() { this.showPwd = !this.showPwd; }

  private getInitials(fullName: string) {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last  = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase() || 'US';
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

  private async present(message: string, color: 'success' | 'warning' | 'danger' | 'medium' = 'medium', duration = 2200) {
    const t = await this.toast.create({ message, duration, color, position: 'top' });
    await t.present();
  }

  async onSubmit() {
    this.submitted = true;

    if (this.form.invalid) {
      await this.present('Completa todos los campos correctamente.', 'warning', 2000);
      return;
    }

    const { nombre, apellido, usuario, contrasena } = this.form.value;

    const email = String(usuario || '').trim().toLowerCase();
    const password = String(contrasena || '');
    const displayName = `${String(nombre || '').trim()} ${String(apellido || '').trim()}`.trim() || email;

    const avatarInitials = this.getInitials(displayName || email);
    const avatarColor = this.colorFromString(displayName || email);

    try {
      // 1) Crear usuario en Supabase Auth
      const { data, error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          data: {
            nombre: String(nombre || '').trim(),
            apellido: String(apellido || '').trim(),
            display_name: displayName,
            avatar_initials: avatarInitials,
            avatar_color: avatarColor
          }
        }
      });

      if (error) throw error;

      const userId = data.user?.id;
      if (!userId) {
        // Esto puede pasar si hay confirmación de email activada
        await this.present('Usuario creado. Revisa tu correo para confirmar y luego inicia sesión.', 'success', 2800);
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }

      // 2) Crear/actualizar perfil en tabla profiles (si existe)
      // (si no existe la tabla, este bloque fallará: me dices y lo ajustamos)
      const { error: profileErr } = await supabase
        .from('profiles')
        .upsert({
          id: userId,
          email,
          nombre: String(nombre || '').trim(),
          apellido: String(apellido || '').trim(),
          display_name: displayName,
          avatar_initials: avatarInitials,
          avatar_color: avatarColor,
          updated_at: new Date().toISOString()
        }, { onConflict: 'id' });

      // Si falla profiles, no bloqueamos el registro (Auth ya está creado)
      if (profileErr) {
        console.warn('No se pudo upsert en profiles:', profileErr.message);
      }

      await this.present('✅ Usuario registrado correctamente. Ahora puedes iniciar sesión.', 'success', 2400);

      // IMPORTANTE: No guardamos "users" en localStorage.
      // Solo guardamos lastEmail para comodidad.
      localStorage.setItem('lastEmail', email);

      this.router.navigateByUrl('/login', { replaceUrl: true });
    } catch (e: any) {
      const msg = String(e?.message ?? '');

      // Mensajes comunes de Supabase
      if (msg.toLowerCase().includes('user already registered')) {
        await this.present('Ese correo ya está registrado. Intenta iniciar sesión.', 'warning', 2600);
        this.router.navigateByUrl('/login', { replaceUrl: true });
        return;
      }

      await this.present('❌ No se pudo registrar: ' + (msg || 'error desconocido'), 'danger', 3000);
    }
  }
}
