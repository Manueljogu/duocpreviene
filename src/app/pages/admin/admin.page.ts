import { Component, OnInit } from '@angular/core';
import { CommonModule } from '@angular/common';
import {
  IonicModule,
  ToastController,
  AlertController,
  LoadingController
} from '@ionic/angular';
import { Router, RouterModule } from '@angular/router';

import { supabase } from '../../core/supabase.client';
import { FormsModule } from '@angular/forms';

type Role = 'admin' | 'inspector';

interface ProfileRow {
  id: string;
  email?: string | null;
  full_name?: string | null;
  role?: Role | string | null;
}

@Component({
  standalone: true,
  selector: 'app-admin',
  templateUrl: './admin.page.html',
  styleUrls: ['./admin.page.scss'],
  imports: [IonicModule, CommonModule, RouterModule, FormsModule],
})
export class AdminPage implements OnInit {
  loading = false;

  profiles: ProfileRow[] = [];
  filtered: ProfileRow[] = [];

  q = '';
  currentUserId: string | null = null;

  constructor(
    private toast: ToastController,
    private alert: AlertController,
    private loadingCtrl: LoadingController,
    private router: Router
  ) {}

  async ngOnInit() {
    this.currentUserId = localStorage.getItem('currentUserId');

    const isAdmin = localStorage.getItem('isAdmin') === 'true';
    if (!isAdmin) {
      await this.presentToast('Acceso denegado: solo administradores.', 'danger', 2200);
      this.router.navigateByUrl('/inicio', { replaceUrl: true });
      return;
    }

    await this.loadProfiles();
  }

  private normalizeRole(r: any): Role {
    const v = String(r || '').toLowerCase();
    return v === 'admin' ? 'admin' : 'inspector';
  }

  private displayName(p: ProfileRow): string {
    const fn = String(p.full_name || '').trim();
    if (fn) return fn;

    const em = String(p.email || '').trim();
    if (em) return em;

    return p.id;
  }

  async loadProfiles() {
    const loader = await this.loadingCtrl.create({
      message: 'Cargando usuarios...',
      spinner: 'crescent',
    });
    await loader.present();

    try {
      this.loading = true;

      // ✅ SOLO columnas que sabemos que existen (id + role + email + full_name opcional)
      const { data, error } = await supabase
        .from('profiles')
        .select('id, email, full_name, role')
        .order('role', { ascending: false });

      if (error) throw error;

      this.profiles = (data || []).map((p: any) => ({
        ...p,
        role: this.normalizeRole(p.role),
      }));

      this.applyFilter();
    } catch (e: any) {
      await this.presentToast(
        'Error cargando usuarios: ' + (e?.message ?? 'desconocido'),
        'danger',
        2600
      );
    } finally {
      this.loading = false;
      await loader.dismiss();
    }
  }

  applyFilter() {
    const term = this.q.trim().toLowerCase();
    if (!term) {
      this.filtered = [...this.profiles];
      return;
    }

    this.filtered = this.profiles.filter(p => {
      const txt = `${this.displayName(p)} ${p.email ?? ''} ${p.role ?? ''}`.toLowerCase();
      return txt.includes(term);
    });
  }

  async onChangeRole(p: ProfileRow, newRole: Role) {
    const role = this.normalizeRole(newRole);

    if (p.id === this.currentUserId && role !== 'admin') {
      const al = await this.alert.create({
        header: 'Acción bloqueada',
        message: 'No puedes quitarte el rol admin a ti mismo desde la app.',
        buttons: ['OK']
      });
      await al.present();
      p.role = 'admin';
      return;
    }

    const confirm = await this.alert.create({
      header: 'Confirmar cambio',
      message: `¿Cambiar el rol de <b>${this.displayName(p)}</b> a <b>${role.toUpperCase()}</b>?`,
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Cambiar',
          handler: async () => {
            await this.updateRole(p, role);
          }
        }
      ]
    });

    await confirm.present();
  }

  private async updateRole(p: ProfileRow, role: Role) {
    const loader = await this.loadingCtrl.create({
      message: 'Guardando rol...',
      spinner: 'crescent',
    });
    await loader.present();

    try {
      const { error } = await supabase
        .from('profiles')
        .update({
          role,
          updated_at: new Date().toISOString()
        })
        .eq('id', p.id);

      if (error) throw error;

      p.role = role;
      await this.presentToast('✅ Rol actualizado', 'success', 1400);
    } catch (e: any) {
      await this.presentToast(
        '❌ No se pudo actualizar: ' + (e?.message ?? 'desconocido'),
        'danger',
        2600
      );
      await this.loadProfiles();
    } finally {
      await loader.dismiss();
    }
  }

  async refresh(ev: any) {
    await this.loadProfiles();
    ev?.target?.complete?.();
  }

  goBack() {
    this.router.navigateByUrl('/inicio');
  }

  private async presentToast(
    message: string,
    color: 'success' | 'warning' | 'danger' | 'medium' = 'medium',
    duration = 2000
  ) {
    const t = await this.toast.create({ message, color, duration, position: 'top' });
    await t.present();
  }
}
