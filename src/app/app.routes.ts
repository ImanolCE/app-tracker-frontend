import { Routes, Router } from '@angular/router';
import { inject } from '@angular/core';
import { LoginComponent } from './pages/login/login.component';
import { AdminPanelComponent } from './pages/admin-panel/admin-panel.component';
import { DeliveryPanelComponent } from './pages/delivery-panel/delivery-panel.component';
import { AuthService } from './services/auth.service';

function roleGuard(allowed: 'admin' | 'delivery') {
  return () => {
    const auth = inject(AuthService);
    const router = inject(Router);
    const role = auth.getRole();
    if (role === allowed) return true;
    router.navigate(['/login']);
    return false;
  };
}

export const routes: Routes = [
  { path: '', redirectTo: 'login', pathMatch: 'full' },
  { path: 'login', component: LoginComponent },
  { path: 'admin', component: AdminPanelComponent, canActivate: [roleGuard('admin')] },
  { path: 'delivery', component: DeliveryPanelComponent, canActivate: [roleGuard('delivery')] },
  { path: '**', redirectTo: 'login' }
];
