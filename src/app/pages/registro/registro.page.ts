import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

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

  async onSubmit() {
    this.submitted = true;

    if (this.form.invalid) {
      const t = await this.toast.create({
        message: 'Completa todos los campos correctamente.',
        duration: 2000,
        color: 'warning',
        position: 'top'
      });
      await t.present();
      return;
    }

    const { nombre, apellido, usuario, contrasena } = this.form.value;

    const email = String(usuario || '').trim();
    const displayName = `${(nombre || '').trim()} ${(apellido || '').trim()}`.trim() || email;
    const avatarInitials = this.getInitials(displayName || email);
    const avatarColor = this.colorFromString(displayName || email);

    // Leer usuarios existentes
    let users: User[] = [];
    try {
      users = JSON.parse(localStorage.getItem('users') || '[]');
    } catch {
      users = [];
    }
    if (!Array.isArray(users)) users = [];

    // Crear/actualizar usuario
    const idx = users.findIndex(
      u => (u.email || '').toLowerCase() === email.toLowerCase()
    );

    const nuevo: User = {
      nombre: (nombre || '').trim(),
      apellido: (apellido || '').trim(),
      email,
      contrasena,
      avatarInitials,
      avatarColor
    };

    if (idx >= 0) {
      users[idx] = nuevo;       // actualizar existente
    } else {
      users.push(nuevo);        // agregar nuevo
    }

    localStorage.setItem('users', JSON.stringify(users));

    // Datos para mostrar en Inicio
    localStorage.setItem('displayName', displayName);
    localStorage.setItem('avatarInitials', avatarInitials);
    localStorage.setItem('avatarColor', avatarColor);
    localStorage.setItem('nombre', displayName);
    localStorage.setItem('lastEmail', email);

    const t = await this.toast.create({
      message: 'Usuario registrado correctamente.',
      duration: 2200,
      color: 'success',
      position: 'top'
    });
    await t.present();

    this.router.navigateByUrl('/login', { replaceUrl: true });
  }
}
