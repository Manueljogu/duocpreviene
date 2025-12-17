import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { RouterModule, Router } from '@angular/router';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';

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
  selector: 'app-perfil',
  templateUrl: './perfil.page.html',
  styleUrls: ['./perfil.page.scss'],
  imports: [IonicModule, CommonModule, RouterModule, ReactiveFormsModule],
})
export class PerfilPage implements OnInit {
  displayName = 'Usuario';
  email = 'usuario@duocuc.cl';
  initials = 'US';
  color = '#009688';

  pwdForm!: FormGroup;
  submitted = false;
  showPwd = { current: false, new: false, confirm: false };

  constructor(
    private fb: FormBuilder,
    private toast: ToastController,
    private router: Router    // 👈 necesario para el dropdown
  ) {}

  ngOnInit() {
    const currentEmail =
      localStorage.getItem('currentUserEmail') ||
      localStorage.getItem('lastEmail') ||
      this.guessEmailFromUsers() ||
      'usuario@duocuc.cl';

    // Cargar usuarios
    let users: User[] = [];
    try {
      users = JSON.parse(localStorage.getItem('users') || '[]');
    } catch {
      users = [];
    }

    const found = users.find(
      u => u.email?.toLowerCase() === currentEmail.toLowerCase()
    );

    // Nombre / email / avatar
    if (found) {
      const nombre = `${found.nombre ?? ''} ${found.apellido ?? ''}`.trim() || 'Usuario';
      this.displayName = nombre;
      this.email = found.email;
      this.initials = found.avatarInitials || this.getInitials(nombre);
      this.color = found.avatarColor || '#009688';
    } else {
      const name = (localStorage.getItem('displayName') || localStorage.getItem('nombre') || 'Usuario').trim();
      this.displayName = name || 'Usuario';
      this.email = currentEmail;
      this.initials = localStorage.getItem('avatarInitials') || this.getInitials(name);
      this.color = localStorage.getItem('avatarColor') || '#009688';
    }

    this.pwdForm = this.fb.group({
      current: ['', Validators.required],
      new: ['', [Validators.required, Validators.minLength(6)]],
      confirm: ['', [Validators.required, Validators.minLength(6)]],
    });
  }

  private getInitials(fullName: string) {
    const parts = fullName.trim().split(/\s+/).filter(Boolean);
    const first = parts[0]?.[0] ?? '';
    const last  = parts.length > 1 ? parts[parts.length - 1][0] : '';
    return (first + last).toUpperCase() || 'US';
  }

  private guessEmailFromUsers(): string | null {
    try {
      const users: User[] = JSON.parse(localStorage.getItem('users') || '[]');
      if (Array.isArray(users) && users.length) {
        return users[users.length - 1].email || null;
      }
    } catch {}
    return null;
  }

  async onChangePassword() {
    this.submitted = true;
    if (this.pwdForm.invalid) return;

    const { current, new: nueva, confirm } = this.pwdForm.value;

    if (nueva !== confirm) {
      const t1 = await this.toast.create({
        message: 'La nueva contraseña y su confirmación no coinciden.',
        color: 'warning',
        duration: 2200,
        position: 'top',
      });
      await t1.present();
      return;
    }

    const currentEmail =
      localStorage.getItem('currentUserEmail') ||
      localStorage.getItem('lastEmail') ||
      this.guessEmailFromUsers();

    if (!currentEmail) {
      const t = await this.toast.create({
        message: 'No se encontró usuario en sesión.',
        color: 'danger',
        duration: 2200,
        position: 'top',
      });
      await t.present();
      return;
    }

    // Cargar usuarios
    let users: User[] = [];
    try {
      users = JSON.parse(localStorage.getItem('users') || '[]');
    } catch {
      users = [];
    }

    const idx = users.findIndex(
      u => u.email?.toLowerCase() === currentEmail.toLowerCase()
    );

    if (idx < 0) {
      const t = await this.toast.create({
        message: 'No se encontró el usuario en registros.',
        color: 'danger',
        duration: 2200,
        position: 'top',
      });
      await t.present();
      return;
    }

    const user = users[idx];

    // Verificar contraseña actual
    if (user.contrasena !== current) {
      const t = await this.toast.create({
        message: 'La contraseña actual no es correcta.',
        color: 'danger',
        duration: 2200,
        position: 'top',
      });
      await t.present();
      return;
    }

    // Actualizar contraseña
    user.contrasena = nueva;
    users[idx] = user;
    localStorage.setItem('users', JSON.stringify(users));

    const tOk = await this.toast.create({
      message: 'Contraseña actualizada correctamente.',
      color: 'success',
      duration: 2000,
      position: 'top',
    });
    await tOk.present();

    this.pwdForm.reset();
    this.submitted = false;
  }

  // ============== Navegación del dropdown (mismos métodos que en otras páginas) ==============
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
    localStorage.removeItem('token');
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
