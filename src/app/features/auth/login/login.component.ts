import { CommonModule } from '@angular/common';
import { Component, AfterViewInit, NgZone } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { Router, RouterModule } from '@angular/router';
import { AuthService } from '../../../core/services/auth.service';

declare const google: any;

@Component({
  selector: 'app-login',
  standalone: true,
  imports: [FormsModule, CommonModule, RouterModule],
  templateUrl: './login.component.html',
  styleUrl: './login.component.css'
})
export class LoginComponent implements AfterViewInit {
  private readonly GOOGLE_CLIENT_ID = '216465866310-0in3vo3ul7smoc25p9bjele2oh35lf77.apps.googleusercontent.com';

  email: string = '';
  password: string = '';
  mostrarPassword: boolean = false;
  error: string = '';
  cargandoGoogle: boolean = false;

  constructor(
    private router: Router,
    private authService: AuthService,
    private ngZone: NgZone
  ) { }

  togglePassword(): void {
    this.mostrarPassword = !this.mostrarPassword;
  }

  ngAfterViewInit(): void {
    this.inicializarGoogleSignIn();
  }

  private inicializarGoogleSignIn(intentos: number = 0): void {
    if (typeof google !== 'undefined' && google?.accounts?.id) {
      google.accounts.id.initialize({
        client_id: this.GOOGLE_CLIENT_ID,
        callback: (response: any) => this.handleGoogleResponse(response)
      });

      const btnContainer = document.getElementById('google-btn');
      if (btnContainer) {
        google.accounts.id.renderButton(btnContainer, {
          theme: 'outline',
          size: 'large',
          text: 'signin_with',
          shape: 'pill',
          locale: 'es',
          width: Math.min(btnContainer.offsetWidth || 300, 320)
        });
      }
      return;
    }

    // Reintentar brevemente mientras termina de cargar el script async de Google
    if (intentos < 15) {
      setTimeout(() => this.inicializarGoogleSignIn(intentos + 1), 200);
    }
  }

  private handleGoogleResponse(response: any): void {
    if (!response?.credential) {
      return;
    }

    this.ngZone.run(() => {
      this.error = '';
      this.cargandoGoogle = true;

      this.authService.loginWithGoogle(response.credential).subscribe({
        next: (res) => {
          this.cargandoGoogle = false;
          this.redirigirSegunRol(res);
        },
        error: (err) => {
          this.cargandoGoogle = false;
          console.error('Error en login con Google:', err);
          this.error = err.error?.message || 'No se pudo iniciar sesión con Google. Intenta nuevamente.';
        }
      });
    });
  }

  onSubmit(event: Event) {
    event.preventDefault();
    
    if (!this.email || !this.password) {
      this.error = 'Por favor, completa todos los campos';
      return;
    }

    this.authService.login(this.email, this.password).subscribe({
      next: (response) => {
        this.redirigirSegunRol(response);
      },
      error: (error) => {
        console.error('Error en login:', error);
        if (error.status === 401) {
          this.error = 'Correo o contraseña incorrectos';
        } else {
          this.error = 'Error de conexión. Intenta nuevamente.';
        }
      }
    });
  }

  private redirigirSegunRol(response: any): void {
    const redirectTo = this.authService.getRedirectAfterLogin();
    if (redirectTo) {
      this.authService.clearRedirectAfterLogin();
      this.router.navigate([redirectTo]);
    } else if (response.rol === 'admin') {
      this.router.navigate(['/admin/panel']);
    } else {
      this.router.navigate(['/usuario/resumen']);
    }
  }
}
