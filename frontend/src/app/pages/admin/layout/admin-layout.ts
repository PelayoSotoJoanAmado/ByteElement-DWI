import { navigation } from '../../../core/auth/role-navigation';
import { landingPath } from '../../../core/auth/auth.guards';
import { ROLE_LABELS } from '../shared/presentation';
import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  ElementRef,
  effect,
  inject,
  signal,
  viewChild,
} from '@angular/core';
import { NavigationEnd, Router, RouterLink, RouterOutlet } from '@angular/router';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { filter } from 'rxjs';
import { AuthService } from '../../../core/auth/auth.service';
import { Icon } from '../../../shared/icon';
import { AdminSidebar } from '../sidebar/admin-sidebar';
@Component({
  selector: 'app-admin-layout',
  imports: [RouterLink, RouterOutlet, AdminSidebar, Icon],
  templateUrl: './admin-layout.html',
  styleUrl: './admin-layout.scss',
  changeDetection: ChangeDetectionStrategy.OnPush,
})
export class AdminLayout {
  private readonly auth = inject(AuthService);
  private readonly router = inject(Router);
  private readonly destroyRef = inject(DestroyRef);
  private leaving = false;
  readonly user = this.auth.user;
  readonly warehouse = this.auth.user()?.rol === 'ALMACEN';
  readonly supervisor = this.auth.user()?.rol === 'SUPERVISOR';
  private readonly menuTrigger = viewChild<ElementRef<HTMLButtonElement>>('menuTrigger');
  private readonly navigationPanel = viewChild<ElementRef<HTMLElement>>('navigationPanel');
  readonly groups = navigation(this.auth.user()!.rol);
  readonly home = landingPath(this.auth.user()!.rol);
  readonly roleLabel = ROLE_LABELS[this.auth.user()!.rol].toUpperCase();
  readonly section = ROLE_LABELS[this.auth.user()!.rol];
  readonly panelLabel = 'Panel de ' + this.section;
  readonly year = new Date().getFullYear();
  readonly menuOpen = signal(false);
  readonly pageTitle = signal('Panel general');

  constructor() {
    if (this.supervisor && typeof window.matchMedia === 'function') {
      const compact = window.matchMedia('(max-width: 1050px)');
      const closeOnResize = () => this.menuOpen.set(false);
      compact.addEventListener('change', closeOnResize);
      this.destroyRef.onDestroy(() => compact.removeEventListener('change', closeOnResize));
    }
    this.updateTitle();
    this.router.events
      .pipe(
        filter((event) => event instanceof NavigationEnd),
        takeUntilDestroyed(),
      )
      .subscribe(() => {
        this.menuOpen.set(false);
        this.updateTitle();
      });
    const expiresAt = this.auth.session()?.expiresAt;
    if (expiresAt) {
      const expiry = setTimeout(
        () => this.endSession(true),
        Math.max(0, Math.min(expiresAt - Date.now(), 2147483647)),
      );
      this.destroyRef.onDestroy(() => clearTimeout(expiry));
    }
    effect(() => {
      if (!this.user() && !this.leaving) this.endSession(true);
    });
  }

  logout(): void {
    this.endSession(false);
  }
  toggleMenu(): void {
    if (this.menuOpen()) return this.closeMenu();
    this.menuOpen.set(true);
    if (this.supervisor)
      requestAnimationFrame(() => {
        if (this.menuOpen())
          this.navigationPanel()
            ?.nativeElement.querySelector<HTMLButtonElement>('.navigation-close')
            ?.focus();
      });
  }
  closeMenu(): void {
    this.menuOpen.set(false);
    this.menuTrigger()?.nativeElement.focus();
  }
  trapNavigation(event: KeyboardEvent): void {
    if (!this.supervisor || !this.menuOpen() || event.key !== 'Tab') return;
    const items = Array.from(
      this.navigationPanel()?.nativeElement.querySelectorAll<HTMLElement>(
        'a[href], button:not([disabled])',
      ) ?? [],
    );
    const first = items[0],
      last = items.at(-1);
    if (event.shiftKey && document.activeElement === first) {
      event.preventDefault();
      last?.focus();
    } else if (!event.shiftKey && document.activeElement === last) {
      event.preventDefault();
      first?.focus();
    }
  }
  private endSession(expired: boolean): void {
    if (this.leaving) return;
    this.leaving = true;
    this.auth.logout();
    void this.router.navigate(['/login'], {
      queryParams: expired ? { motivo: 'sesion-vencida' } : {},
    });
  }
  private updateTitle(): void {
    let route = this.router.routerState.snapshot.root;
    while (route.firstChild) route = route.firstChild;
    this.pageTitle.set(route.data['label'] ?? 'Panel general');
  }
}
