import { Component, OnInit } from '@angular/core';
import { IonicModule, AlertController, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormsModule } from '@angular/forms';
import { Router } from '@angular/router';

type Criticidad = 'Alta' | 'Media' | 'Baja';
type Estado = 'Abierto' | 'En progreso' | 'Cerrado';
type TipoRiesgo = 'Físico' | 'Químico' | 'Biológico' | 'Ergonómico' | 'Mecánicos' | 'Psicosociales';

interface Hallazgo {
  desc: string;
  accion: string;
  tipoRiesgo?: TipoRiesgo | string;   // ✅ NUEVO
  criticidad: Criticidad;
  responsable: string;
  fechaComp: string;
  evidencia?: string;
  estado?: Estado;
}

interface StoredInspection {
  meta: {
    fecha?: string;
    hora?: string;
    tipo?: string;
    sede?: string;
    area?: string;
    inspector?: string;
    acompanante?: string;
  };
  hallazgos: Hallazgo[];
  savedAt: string;
}

interface Row {
  fechaHallazgo: string;
  desc: string;
  accion: string;
  tipoRiesgo?: string;               // ✅ NUEVO
  criticidad: Criticidad;
  responsable: string;
  fechaComp: string;
  estado?: Estado;
  evidencia?: string;
  __key: string;
  __hindex: number;
}

@Component({
  standalone: true,
  selector: 'app-historial',
  templateUrl: './historial.page.html',
  styleUrls: ['./historial.page.scss'],
  imports: [IonicModule, CommonModule, FormsModule],
})
export class HistorialPage implements OnInit {
  q = '';
  rows: Row[] = [];
  filtrados: Row[] = [];
  private store = new Map<string, StoredInspection>();

  // ✅ Nombre para dropdown (si ya lo estás usando)
  nombre: string = 'Usuario';

  constructor(
    private alert: AlertController,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.loadFromStorage();

    const displayName =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        'Usuario').trim();
    this.nombre = displayName || 'Usuario';
  }

  ionViewWillEnter() {
    this.loadFromStorage();
  }

  goInicio() {
    this.router.navigateByUrl('/inicio');
  }

  // ✅ hooks dropdown (si ya los tienes en html)
  goToUsuario() { this.router.navigateByUrl('/perfil'); }
  goToNuevaInspeccion() { this.router.navigateByUrl('/nuevainspeccion'); }
  goToHistorial() { this.router.navigateByUrl('/historial'); }
  cerrarSesion() {
    localStorage.removeItem('token');
    this.router.navigateByUrl('/login', { replaceUrl: true });
  }

  private loadFromStorage() {
    this.rows = [];
    this.store.clear();

    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i) || '';
      if (!k.startsWith('cphs_inspeccion')) continue;

      try {
        const val = localStorage.getItem(k);
        if (!val) continue;

        const obj: StoredInspection = JSON.parse(val);
        this.store.set(k, obj);

        const fechaMeta = obj?.meta?.fecha ?? '';

        obj.hallazgos?.forEach((h, idx) => {
          this.rows.push({
            fechaHallazgo: fechaMeta,
            desc: h.desc ?? '',
            accion: h.accion ?? '',
            tipoRiesgo: (h.tipoRiesgo as any) ?? '',     // ✅ NUEVO
            criticidad: (h.criticidad as Criticidad) ?? 'Media',
            responsable: h.responsable ?? '',
            fechaComp: h.fechaComp ?? '',
            estado: (h.estado as Estado) ?? 'Abierto',
            evidencia: h.evidencia ?? '',
            __key: k,
            __hindex: idx,
          });
        });
      } catch {
        // ignorar registros inválidos
      }
    }

    this.rows.sort((a, b) => (b.fechaHallazgo || '').localeCompare(a.fechaHallazgo || ''));
    this.filter();
  }

  filter() {
    const t = (this.q || '').toLowerCase().trim();
    if (!t) {
      this.filtrados = [...this.rows];
      return;
    }

    this.filtrados = this.rows.filter(r =>
      (r.fechaHallazgo || '').toLowerCase().includes(t) ||
      (r.desc || '').toLowerCase().includes(t) ||
      (r.accion || '').toLowerCase().includes(t) ||
      (r.tipoRiesgo || '').toLowerCase().includes(t) ||   // ✅ NUEVO
      (r.responsable || '').toLowerCase().includes(t) ||
      (r.estado || '').toLowerCase().includes(t) ||
      (r.fechaComp || '').toLowerCase().includes(t)
    );
  }

  chipColor(c: Criticidad): string {
    if (c === 'Alta') return 'danger';
    if (c === 'Media') return 'warning';
    return 'success';
  }

  isBase64Image(value?: string): boolean {
    if (!value) return false;
    return /^data:image\/(png|jpeg|jpg|webp);base64,/.test(value);
  }

  moveUp(i: number) {
    if (i <= 0) return;
    const item = this.filtrados[i];
    const prev = this.filtrados[i - 1];
    const bi = this.rows.indexOf(item);
    const bp = this.rows.indexOf(prev);
    if (bi < 0 || bp < 0) return;
    [this.rows[bp], this.rows[bi]] = [this.rows[bi], this.rows[bp]];
    this.filter();
  }

  moveDown(i: number) {
    if (i >= this.filtrados.length - 1) return;
    const item = this.filtrados[i];
    const next = this.filtrados[i + 1];
    const bi = this.rows.indexOf(item);
    const bn = this.rows.indexOf(next);
    if (bi < 0 || bn < 0) return;
    [this.rows[bn], this.rows[bi]] = [this.rows[bi], this.rows[bn]];
    this.filter();
  }

  async editarEstado(i: number) {
    const row = this.filtrados[i];
    const alert = await this.alert.create({
      header: 'Editar estado',
      inputs: [
        { label: 'Abierto', type: 'radio', value: 'Abierto', checked: row.estado === 'Abierto' },
        { label: 'En progreso', type: 'radio', value: 'En progreso', checked: row.estado === 'En progreso' },
        { label: 'Cerrado', type: 'radio', value: 'Cerrado', checked: row.estado === 'Cerrado' },
      ],
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Guardar',
          handler: async (value: Estado) => {
            row.estado = value;
            await this.persistRow(row);
            (await this.toast.create({ message: 'Estado actualizado.', duration: 1200 })).present();
          },
        },
      ],
    });
    await alert.present();
  }

  async remove(i: number) {
    const row = this.filtrados[i];
    const alert = await this.alert.create({
      header: 'Eliminar hallazgo',
      message: '¿Deseas eliminar este hallazgo del historial?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Eliminar',
          role: 'destructive',
          handler: async () => {
            const bi = this.rows.indexOf(row);
            if (bi >= 0) this.rows.splice(bi, 1);

            const stored = this.store.get(row.__key);
            if (stored && stored.hallazgos[row.__hindex]) {
              stored.hallazgos.splice(row.__hindex, 1);
              localStorage.setItem(row.__key, JSON.stringify(stored));
              this.loadFromStorage();
            } else {
              this.filter();
            }

            (await this.toast.create({ message: 'Hallazgo eliminado.', duration: 1200, color: 'success' })).present();
          },
        },
      ],
    });
    await alert.present();
  }

  onExportXLSX() {
    const headers = [
      'N°',
      'Fecha hallazgo',
      'Descripción',
      'Acción',
      'Tipo de riesgo',     // ✅ NUEVO
      'Criticidad',
      'Responsable',
      'Fecha compromiso',
      'Estado',
      'Evidencia',
    ];

    const lines = this.filtrados.map((r, i) => ([
      (i + 1).toString(),
      r.fechaHallazgo || '',
      r.desc || '',
      r.accion || '',
      r.tipoRiesgo || '',   // ✅ NUEVO
      r.criticidad || '',
      r.responsable || '',
      r.fechaComp || '',
      r.estado || '',
      r.evidencia ? 'Sí (imagen o enlace)' : ''
    ]));

    const csv = [headers, ...lines]
      .map(row => row.map(v => this.csvEscape(v)).join(';'))
      .join('\n');

    const bom = '\uFEFF';
    const blob = new Blob([bom + csv], { type: 'text/csv;charset=utf-8;' });

    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    const fecha = new Date().toISOString().slice(0, 10);
    a.href = url;
    a.download = `cphs_historial_${fecha}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  }

  private csvEscape(val: any): string {
    const s = (val ?? '').toString().replace(/"/g, '""');
    return /[";\n]/.test(s) ? `"${s}"` : s;
  }

  private async persistRow(row: Row) {
    const stored = this.store.get(row.__key);
    if (!stored) return;
    const h = stored.hallazgos[row.__hindex];
    if (!h) return;

    h.desc = row.desc;
    h.accion = row.accion;
    h.tipoRiesgo = row.tipoRiesgo as any;     // ✅ NUEVO
    h.criticidad = row.criticidad;
    h.responsable = row.responsable;
    h.fechaComp = row.fechaComp;
    h.estado = row.estado;
    h.evidencia = row.evidencia;

    localStorage.setItem(row.__key, JSON.stringify(stored));
  }
}
