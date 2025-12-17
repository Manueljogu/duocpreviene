import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController, AlertController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { ReactiveFormsModule, FormBuilder, FormGroup, Validators } from '@angular/forms';
import { Router } from '@angular/router';

type Criticidad = 'Alta' | 'Media' | 'Baja';
type Estado = 'Abierto' | 'En progreso' | 'Cerrado';
type TipoRiesgo = 'Físico' | 'Químico' | 'Biológico' | 'Ergonómico' | 'Mecánico' | 'Psicosocial';

interface Hallazgo {
  desc: string;
  accion: string;
  criticidad: Criticidad;
  tipoRiesgo: TipoRiesgo;   // ✅ NUEVO
  responsable: string;
  fechaComp: string;        // ISO yyyy-mm-dd
  evidencia?: string;       // URL o dataURL de imagen
  estado?: Estado;
}

interface StoredInspection {
  meta: any;
  hallazgos: Hallazgo[];
  savedAt: string;
}

@Component({
  standalone: true,
  selector: 'app-nuevainspeccion',
  templateUrl: './nuevainspeccion.page.html',
  styleUrls: ['./nuevainspeccion.page.scss'],
  imports: [IonicModule, CommonModule, ReactiveFormsModule],
})
export class NuevainspeccionPage implements OnInit {
  metaForm!: FormGroup;
  hForm!: FormGroup;

  sedes: string[] = [
    'Alameda', 'Padre Alonso Ovalle', 'Antonio Varas', 'Maipú', 'Melipilla', 'Plaza Norte', 'Plaza Oeste',
    'Plaza Vespucio', 'Puente Alto', 'San Bernardo', 'San Carlos de Apoquindo','San Joaquín', 'Valparaiso',
    'Viña del Mar', 'Campus Arauco', 'Campus Nacimiento','San Andrés de Concepción'
  ];

  // ✅ NUEVO: opciones para el select
  tiposRiesgo: TipoRiesgo[] = [
    'Físico',
    'Químico',
    'Biológico',
    'Ergonómico',
    'Mecánico',
    'Psicosocial'
  ];

  hallazgos: Hallazgo[] = [];

  /** Clave de sesión para acumular los hallazgos en una misma inspección */
  private sessionKey: string | null = null;

  /** Nombre del usuario para mostrar en el dropdown */
  nombre: string = 'Usuario';

  constructor(
    private fb: FormBuilder,
    private toast: ToastController,
    private alert: AlertController,
    private router: Router
  ) {}

  ngOnInit(): void {
    this.metaForm = this.fb.group({
      fecha: [this.hoyISO(), Validators.required],
      hora: [this.horaActual(), []],
      tipo: [null, []],
      sede: [null, Validators.required],
      area: [null, Validators.required],
      inspector: [null, Validators.required],
      acompanante: [null, []],
    });

    this.hForm = this.fb.group({
      desc: [null, Validators.required],
      accion: [null, Validators.required],
      criticidad: [null, Validators.required],
      tipoRiesgo: [null, Validators.required], // ✅ NUEVO
      responsable: [null, Validators.required],
      fechaComp: [null, Validators.required],
      evidencia: [null, []],
      estado: [null, []],
    });

    // 🔹 Cargar nombre para mostrar en el menú usuario
    const displayName =
      (localStorage.getItem('displayName') ||
        localStorage.getItem('nombre') ||
        'Usuario').trim();
    this.nombre = displayName || 'Usuario';
  }

  // ================== Utiles ==================
  private hoyISO(): string {
    const d = new Date();
    const m = (d.getMonth() + 1).toString().padStart(2, '0');
    const day = d.getDate().toString().padStart(2, '0');
    return `${d.getFullYear()}-${m}-${day}`;
  }

  private horaActual(): string {
    const d = new Date();
    return `${d.getHours().toString().padStart(2, '0')}:${d
      .getMinutes()
      .toString()
      .padStart(2, '0')}`;
  }

  // ================== Evidencia (archivo) ==================
  async onFileSelected(ev: Event) {
    const input = ev.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = () => {
      this.hForm.patchValue({ evidencia: reader.result as string });
    };
    reader.readAsDataURL(file);

    (await this.toast.create({
      message: 'Evidencia cargada.',
      duration: 1500,
      position: 'bottom',
    })).present();
  }

  // ================== Agregar hallazgo (auto-guardar) ==================
  async onAgregar() {
    if (this.hForm.invalid) {
      (await this.toast.create({
        message: 'Completa los campos del hallazgo (*)',
        duration: 1800,
        color: 'warning',
      })).present();
      return;
    }

    const h: Hallazgo = { ...this.hForm.value };
    this.hallazgos.push(h);
    this.hForm.reset();

    // 1) Si no hay clave de sesión, créala
    if (!this.sessionKey) {
      this.sessionKey = `cphs_inspeccion_${Date.now()}`;
    }

    // 2) Cargar lo guardado (si existía) para acumular
    const prevRaw = localStorage.getItem(this.sessionKey);
    let stored: StoredInspection | null = prevRaw
      ? (JSON.parse(prevRaw) as StoredInspection)
      : null;

    // 3) Armar payload acumulando hallazgos actuales
    stored = {
      meta: this.metaForm.value, // puede estar incompleta y está bien
      hallazgos: [...this.hallazgos],
      savedAt: new Date().toISOString(),
    };

    // 4) Guardar al vuelo
    localStorage.setItem(this.sessionKey, JSON.stringify(stored));

    (await this.toast.create({
      message: 'Hallazgo agregado y guardado.',
      duration: 1500,
      color: 'success',
    })).present();
  }

  // ================== Guardar (finalizar) ==================
  async onGuardar() {
    if (this.metaForm.invalid) {
      (await this.toast.create({
        message: 'Completa los datos de la ficha (*)',
        duration: 1800,
        color: 'warning',
      })).present();
      return;
    }
    if (this.hallazgos.length === 0) {
      (await this.toast.create({
        message: 'Agrega al menos un hallazgo.',
        duration: 1800,
        color: 'warning',
      })).present();
      return;
    }

    if (!this.sessionKey) {
      this.sessionKey = `cphs_inspeccion_${Date.now()}`;
    }

    const payload: StoredInspection = {
      meta: this.metaForm.value,
      hallazgos: this.hallazgos,
      savedAt: new Date().toISOString(),
    };

    localStorage.setItem(this.sessionKey, JSON.stringify(payload));

    (await this.toast.create({
      message: 'Inspección guardada.',
      duration: 1800,
      color: 'success',
    })).present();

    this.router.navigateByUrl('/historial', { replaceUrl: false });
  }

  // ================== Volver al inicio ==================
  goInicio() {
    this.router.navigateByUrl('/inicio');
  }

  // ================== Vaciar todo (opcional) ==================
  async onReset() {
    const alert = await this.alert.create({
      header: 'Vaciar formulario',
      message: '¿Deseas vaciar la ficha y los hallazgos?',
      buttons: [
        { text: 'Cancelar', role: 'cancel' },
        {
          text: 'Vaciar',
          role: 'destructive',
          handler: async () => {
            this.metaForm.reset({
              fecha: this.hoyISO(),
              hora: this.horaActual(),
            });
            this.hForm.reset();
            this.hallazgos = [];
            (await this.toast.create({
              message: 'Formulario vaciado.',
              duration: 1200,
            })).present();
          },
        },
      ],
    });
    await alert.present();
  }

  // ================== Navegación del dropdown de usuario ==================
  goToUsuario() {
    this.router.navigateByUrl('/perfil');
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
