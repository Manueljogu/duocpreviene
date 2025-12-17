import { Component, OnInit } from '@angular/core';
import { IonicModule, ToastController } from '@ionic/angular';
import { CommonModule } from '@angular/common';
import { FormBuilder, FormGroup, ReactiveFormsModule, Validators } from '@angular/forms';
import { RouterModule, Router } from '@angular/router';

@Component({
  standalone: true,
  selector: 'app-recuperar',
  templateUrl: './recuperar.page.html',
  styleUrls: ['./recuperar.page.scss'],
  imports: [IonicModule, CommonModule, ReactiveFormsModule, RouterModule]
})
export class RecuperarPage implements OnInit {
  form!: FormGroup;
  submitted = false;

  constructor(
    private fb: FormBuilder,
    private toast: ToastController,
    private router: Router
  ) {}

  ngOnInit() {
    this.form = this.fb.group({
      email: ['', [Validators.required, Validators.email]]
    });
  }

  get f() { return this.form.controls; }

  async onSubmit() {
    this.submitted = true;

    if (this.form.invalid) {
      const t = await this.toast.create({
        message: 'Ingresa un correo válido.',
        duration: 2000,
        color: 'warning',
        position: 'top'
      });
      await t.present();
      return;
    }

    // TODO: integrar con tu backend real
    const t = await this.toast.create({
      message: 'Si el correo existe, te enviaremos instrucciones.',
      duration: 2200,
      color: 'success',
      position: 'top'
    });
    await t.present();

    this.router.navigate(['/login']);
  }
}
