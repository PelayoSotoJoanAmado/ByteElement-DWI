import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { AdminApi } from './admin-api';
import { daysBefore, periodParams } from './presentation';
describe('Administrator API contracts', () => {
  let api: AdminApi;
  let http: HttpTestingController;
  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting()],
    });
    api = TestBed.inject(AdminApi);
    http = TestBed.inject(HttpTestingController);
  });
  afterEach(() => http.verify());
  it('loads a bounded page and can search beyond the first 10000 products', () => {
    let count = 0;
    api
      .productPage({ q: 'SKU-10001', tamanio: 20 })
      .subscribe((page) => (count = page.content.length));
    const req = http.expectOne((r) => r.url === '/api/v1/productos/pagina');
    expect(req.request.params.get('q')).toBe('SKU-10001');
    expect(req.request.params.get('tamanio')).toBe('20');
    req.flush({
      content: [{ id: 10001, sku: 'SKU-10001' }],
      totalElements: 1,
      totalPages: 1,
      number: 0,
      size: 20,
    });
    expect(count).toBe(1);
  });
  it('uses POST, PUT and PATCH for supported catalog operations', () => {
    api.save('productos', { sku: 'A' }).subscribe();
    const post = http.expectOne('/api/v1/productos');
    expect(post.request.method).toBe('POST');
    post.flush({});
    api.save('almacenes', { codigo: 'A', nombre: 'Principal' }, 2).subscribe();
    const put = http.expectOne('/api/v1/almacenes/2');
    expect(put.request.method).toBe('PUT');
    put.flush({});
    api.deactivate('productos', 3).subscribe();
    const patch = http.expectOne('/api/v1/productos/3/desactivar');
    expect(patch.request.method).toBe('PATCH');
    patch.flush({});
  });
  it('omits blank filters and preserves page zero', () => {
    api.get('movimientos', { sku: '', almacenId: null, pagina: 0, tamanio: 20 }).subscribe();
    const req = http.expectOne((r) => r.url === '/api/v1/movimientos');
    expect(req.request.params.has('sku')).toBe(false);
    expect(req.request.params.get('pagina')).toBe('0');
    req.flush({});
  });
});
describe('Reporting periods in Lima', () => {
  it('converts inclusive local dates to an exclusive UTC end', () =>
    expect(periodParams('2026-11-01', '2026-11-30')).toEqual({
      desde: '2026-11-01T05:00:00.000Z',
      hasta: '2026-12-01T05:00:00.000Z',
    }));
  it('accepts a single full day across leap years', () => {
    expect(periodParams('2024-02-29', '2024-02-29').hasta).toBe('2024-03-01T05:00:00.000Z');
    expect(daysBefore('2026-01-01', 1)).toBe('2025-12-31');
  });
  it('rejects inverted or invalid dates before sending a request', () => {
    expect(() => periodParams('2026-03-01', '2026-02-01')).toThrow();
    expect(() => periodParams('2026-02-30', '2026-03-01')).toThrow();
    expect(() => periodParams('', '')).toThrow();
  });
});
