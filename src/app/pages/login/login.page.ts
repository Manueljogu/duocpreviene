import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';

interface User {
  nombre: string;
  apellido: string;
  email: string;
  contrasena: string;
  avatarInitials?: string;
  avatarColor?: string;
}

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
    private toast: ToastController
  ) {}

  ngOnInit() {
    this.form = this.fb.group({
      usuario: ['', [Validators.required, Validators.email]],  // correo
      contrasena: ['', Validators.required],
    });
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

  async onSubmit() {
    this.submitted = true;

    if (this.form.invalid) {
      const t = await this.toast.create({
        message: 'Completa los campos requeridos.',
        duration: 2000,
        color: 'warning',
        position: 'top'
      });
      await t.present();
      return;
    }

    const { usuario, contrasena } = this.form.value;

    // Cargar usuarios desde localStorage
    let users: User[] = [];
    try {
      users = JSON.parse(localStorage.getItem('users') || '[]');
    } catch {
      users = [];
    }

    // Buscar por email
    const found = users.find(
      u => u.email?.toLowerCase() === String(usuario).toLowerCase()
    );

    if (!found) {
      const t = await this.toast.create({
        message: 'No existe un usuario registrado con ese correo.',
        duration: 2200,
        color: 'danger',
        position: 'top'
      });
      await t.present();
      return;
    }

    // Verificar contraseña
    if (found.contrasena !== contrasena) {
      const t = await this.toast.create({
        message: 'Contraseña incorrecta.',
        duration: 2200,
        color: 'danger',
        position: 'top'
      });
      await t.present();
      return;
    }

    // OK: credenciales correctas
    let displayName = '';
    if (found.nombre || found.apellido) {
      displayName = `${found.nombre ?? ''} ${found.apellido ?? ''}`.trim();
    } else {
      const local = String(usuario).split('@')[0].replace(/[.\-_]/g, ' ');
      displayName = this.titleCase(local).trim();
    }

    const avatarInitials = found.avatarInitials || this.getInitialsFromText(displayName || usuario);
    const avatarColor    = found.avatarColor    || this.colorFromString(displayName || usuario);

    // Guardar datos de sesión / perfil
    localStorage.setItem('displayName', displayName);
    localStorage.setItem('avatarInitials', avatarInitials);
    localStorage.setItem('avatarColor', avatarColor);
    localStorage.setItem('nombre', displayName); // compat antiguos
    localStorage.setItem('lastEmail', String(usuario));
    localStorage.setItem('currentUserEmail', String(usuario));  // 👈 clave para Perfil

    this.router.navigate(['/inicio']);
  }
}
