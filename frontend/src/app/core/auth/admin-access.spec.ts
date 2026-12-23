import { TestBed } from '@angular/core/testing';
import { HttpResponse, provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideRouter, Router } from '@angular/router';
import { RouterTestingHarness } from '@angular/router/testing';
import { routes } from '../../app.routes';
import { Role } from './auth.models';
import { of } from 'rxjs';
import { AdminApi } from '../../pages/admin/shared/admin-api';
import { AdminLayout } from '../../pages/admin/layout/admin-layout';
import { AuthService } from './auth.service';

function storedSession(role: Role, expiresAt = Date.now() + 1800000): void {
  sessionStorage.setItem(
    'stockguard.session',
    JSON.stringify({
      accessToken: 'test-token',
      expiresAt,
      usuario: {
        id: 1,
        username: 'admin.test',
        rol: role,
        activo: true,
        requiereCambioPassword: false,
        version: 0,
      },
    }),
  );
}
describe('Administrator route protection', () => {
  beforeEach(() => {
    sessionStorage.clear();
    TestBed.configureTestingModule({
      providers: [
        provideRouter(routes),
        provideHttpClient(
          withInterceptors([
            (req, next) =>
              req.url === '/api/v1/auth/me'
                ? of(
                    new HttpResponse({
                      body: JSON.parse(sessionStorage.getItem('stockguard.session') ?? 'null')
                        ?.usuario,
                    }),
                  )
                : next(req),
          ]),
        ),
        {
          provide: AdminApi,
          useValue: {
            list: () => of([]),
            pageRows: () => of([]),
            products: () => of([]),
            productPage: () =>
              of({ content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 }),
            get: (path: string) =>
              of(
                path.endsWith('/resumen')
                  ? { activos: 0, alertas: 0 }
                  : path === 'almacenes'
                    ? []
                    : { content: [], totalElements: 0, totalPages: 0, number: 0, size: 20 },
              ),
          },
        },
      ],
    });
  });
  afterEach(() => {
    sessionStorage.clear();
    vi.useRealTimers();
  });

  it('redirects an unauthenticated direct URL to login', async () => {
    await RouterTestingHarness.create('/admin');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
  it('also protects nested URLs without a session', async () => {
    await RouterTestingHarness.create('/admin/usuarios/nuevo');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
  it.each<Role>(['COMPRAS', 'SUPERVISOR', 'CONSULTA_COMERCIAL'])(
    'rejects the %s role',
    async (role) => {
      storedSession(role);
      const harness = await RouterTestingHarness.create('/admin');
      expect(TestBed.inject(Router).url).toBe('/acceso-denegado');
      expect(harness.routeNativeElement?.textContent).toContain('Tu cuenta no tiene permiso');
      expect(harness.routeNativeElement?.querySelector('app-admin-layout')).toBeNull();
    },
  );
  it('denies an administrator URL to the warehouse role without ending the session', async () => {
    storedSession('ALMACEN');
    await RouterTestingHarness.create('/admin');
    expect(TestBed.inject(Router).url).toBe('/acceso-denegado');
  });
  it('opens the panel for an administrator and shows no invented metrics', async () => {
    storedSession('ADMINISTRADOR');
    const harness = await RouterTestingHarness.create('/admin');
    expect(TestBed.inject(Router).url).toBe('/admin');
    expect(harness.routeNativeElement?.textContent).toContain('Bienvenido, administrador');
    expect(harness.routeNativeElement?.querySelectorAll('.summary-caption').length).toBe(4);
    expect(harness.routeNativeElement?.textContent).toContain('admin.test');
  });
  it('routes an existing administrator session away from login', async () => {
    storedSession('ADMINISTRADOR');
    await RouterTestingHarness.create('/login');
    expect(TestBed.inject(Router).url).toBe('/admin');
  });
  it('removes the session on logout and prevents revisiting the panel', async () => {
    storedSession('ADMINISTRADOR');
    const harness = await RouterTestingHarness.create('/admin');
    harness.routeNativeElement?.querySelector<HTMLButtonElement>('.sign-out')?.click();
    await harness.fixture.whenStable();
    expect(TestBed.inject(Router).url).toBe('/login');
    expect(sessionStorage.getItem('stockguard.session')).toBeNull();
    await harness.navigateByUrl('/admin/existencias');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
  it('does not restore an expired session', async () => {
    storedSession('ADMINISTRADOR', Date.now() - 1000);
    await RouterTestingHarness.create('/admin');
    expect(TestBed.inject(Router).url).toBe('/login');
  });
  it('closes an open panel when the session expires', () => {
    vi.useFakeTimers();
    storedSession('ADMINISTRADOR', Date.now() + 1000);
    const navigate = vi.spyOn(TestBed.inject(Router), 'navigate').mockResolvedValue(true);
    const fixture = TestBed.createComponent(AdminLayout);
    fixture.detectChanges();
    vi.advanceTimersByTime(1001);
    expect(TestBed.inject(AuthService).session()).toBeNull();
    expect(navigate).toHaveBeenCalledWith(['/login'], {
      queryParams: { motivo: 'sesion-vencida' },
    });
  });

  it('opens a populated creation form when entering the create-user route directly', async () => {
    storedSession('ADMINISTRADOR');
    const original = HTMLDialogElement.prototype.showModal;
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    try {
      const harness = await RouterTestingHarness.create('/admin/usuarios/nuevo');
      await harness.fixture.whenStable();
      expect(harness.routeNativeElement?.querySelector('#field-username')).not.toBeNull();
      expect(harness.routeNativeElement?.querySelector('dialog[open]')).not.toBeNull();
    } finally {
      HTMLDialogElement.prototype.showModal = original;
    }
  });

  it('opens administrator modules and updates the breadcrumb', async () => {
    storedSession('ADMINISTRADOR');
    const harness = await RouterTestingHarness.create('/admin/usuarios');
    expect(harness.routeNativeElement?.querySelector('.ap-title')?.textContent).toBe('Usuarios');
    expect(harness.routeNativeElement?.querySelector('.breadcrumb strong')?.textContent).toBe(
      'Usuarios',
    );
    await harness.navigateByUrl('/admin/productos');
    expect(harness.routeNativeElement?.querySelector('.ap-title')?.textContent).toBe('Productos');
  });
  it.each<[Role, string, string]>([
    ['COMPRAS', '/compras/solicitudes', 'Solicitudes de compra'],
    ['SUPERVISOR', '/supervisor/indicadores', 'Indicadores'],
    ['CONSULTA_COMERCIAL', '/consulta/existencias', 'Existencias'],
  ])('opens the authorized area for %s with its own menu', async (role, path, label) => {
    storedSession(role);
    const harness = await RouterTestingHarness.create(path.split('/').slice(0, 2).join('/'));
    expect(TestBed.inject(Router).url).toBe(path);
    expect(harness.routeNativeElement?.querySelector('.ap-title')?.textContent).toContain(label);
    expect(harness.routeNativeElement?.querySelector('.role-badge')?.textContent).toContain(
      role === 'CONSULTA_COMERCIAL' ? 'CONSULTA COMERCIAL' : role,
    );
    expect(harness.routeNativeElement?.querySelector('a[href="/admin/usuarios"]')).toBeNull();
    if (role === 'CONSULTA_COMERCIAL') {
      expect(harness.routeNativeElement?.textContent).not.toContain('Solicitudes de compra');
      expect(harness.routeNativeElement?.textContent).not.toContain('Indicadores I05');
    }
  });
  it.each<Role>(['COMPRAS', 'SUPERVISOR', 'CONSULTA_COMERCIAL'])(
    'reuses the read-only catalog for %s',
    async (role) => {
      storedSession(role);
      const base = {
        COMPRAS: '/compras',
        SUPERVISOR: '/supervisor',
        CONSULTA_COMERCIAL: '/consulta',
        ALMACEN: '/almacen',
        ADMINISTRADOR: '/admin',
      }[role];
      const harness = await RouterTestingHarness.create(base + '/productos');
      expect(harness.routeNativeElement?.querySelector('.ap-title')?.textContent).toBe('Productos');
      expect(harness.routeNativeElement?.textContent).not.toContain('+ Nuevo');
    },
  );
});
