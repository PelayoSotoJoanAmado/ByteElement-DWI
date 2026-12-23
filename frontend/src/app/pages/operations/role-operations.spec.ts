import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { of, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AdminQueries } from '../admin/queries/admin-queries';
import { SupervisorControl } from './supervisor-control';
import { AdminApi, Row } from '../admin/shared/admin-api';
import { AuthService } from '../../core/auth/auth.service';
import { Role } from '../../core/auth/auth.models';
function setup(role: Role, control?: string, catalog: Row[] = []) {
  const empty = { content: [], totalPages: 0, totalElements: 0, number: 0, size: 20 };
  const api = {
    get: vi.fn((path: string) => of(path === 'almacenes' ? [] : empty)),
    products: vi.fn(() => of([])),
    productPage: vi.fn(() =>
      of({
        content: catalog.filter((p) => p['activo'] === true),
        totalElements: catalog.length,
        totalPages: 1,
        number: 0,
        size: 20,
      }),
    ),
    post: vi.fn((path: string, _body: unknown) =>
      of(
        path === 'cortes-stock/generar'
          ? ({ lote: 'known-cut', registros: 45 } as Row)
          : ({ id: 1, estado: 'APROBADA' } as Row),
      ),
    ),
    put: vi.fn(() => of({ minimo: 2, maximo: 10 })),
    postRows: vi.fn(() => of([{ lote: 'known-cut', sku: 'RAM' }])),
  };
  TestBed.configureTestingModule({
    providers: [
      provideRouter([]),
      { provide: AuthService, useValue: { user: () => ({ id: 1, rol: role }) } },
      { provide: AdminApi, useValue: api },
      {
        provide: ActivatedRoute,
        useValue: { data: of(control ? { control, label: control } : { query: 'compras' }) },
      },
    ],
  });
  const fixture = control
    ? TestBed.createComponent(SupervisorControl)
    : TestBed.createComponent(AdminQueries);
  fixture.detectChanges();
  return { fixture, api, c: fixture.componentInstance };
}
describe('Purchase and supervision role actions (simulated API)', () => {
  beforeEach(() => {
    HTMLDialogElement.prototype.showModal = function () {
      this.open = true;
    };
    HTMLDialogElement.prototype.close = function () {
      this.open = false;
    };
    vi.spyOn(window, 'confirm').mockReturnValue(true);
  });
  afterEach(() => vi.restoreAllMocks());
  const warehouses = [
    { id: 1, codigo: 'A01', nombre: 'Activo', activo: true },
    { id: 2, codigo: 'ANTIGUO', nombre: 'Inactivo', activo: false },
    { id: 4, codigo: 'A04', nombre: 'Nuevo', activo: true },
  ];
  const products = [
    {
      id: 1,
      sku: 'ACTIVO',
      categoria: 'RAM',
      marca: 'Demo',
      modelo: 'A',
      especificacion: 'A',
      critico: false,
      activo: true,
    },
    {
      id: 2,
      sku: 'INACTIVO',
      categoria: 'RAM',
      marca: 'Demo',
      modelo: 'B',
      especificacion: 'B',
      critico: false,
      activo: false,
    },
  ];
  it('keeps inactive warehouses and products out of the purchase form even when history includes them', () => {
    const { c, fixture } = setup('COMPRAS', undefined, products);
    const q = c as AdminQueries;
    q.warehouses.data.set(warehouses);
    q.products.data.set(products);
    q.setIncludeInactiveWarehouses(true);
    q.prepare();
    fixture.detectChanges();
    const form = fixture.nativeElement
      .querySelector('[formcontrolname="montoEstimado"]')
      .closest('form');
    const values = (key: string) =>
      [
        ...form.querySelectorAll(
          `${key === 'productoId' ? 'app-product-picker select' : `select[formcontrolname="${key}"]`} option`,
        ),
      ].map((option) => (option as HTMLOptionElement).value);
    expect(values('almacenId')).toEqual(['', '1', '4']);
    expect(values('productoId')).toEqual(['', '1']);
  });
  it('offers only active records when configuring stock policies', () => {
    const { c, fixture } = setup('SUPERVISOR', 'politicas', products);
    const q = c as SupervisorControl;
    q.warehouses.data.set(warehouses);
    q.products.data.set(products);
    fixture.detectChanges();
    const values = (key: string) =>
      [
        ...fixture.nativeElement.querySelectorAll(
          `${key === 'productoId' ? 'app-product-picker select' : `select[formcontrolname="${key}"]`} option`,
        ),
      ].map((option) => (option as HTMLOptionElement).value);
    expect(values('almacenId')).toEqual(['', '1', '4']);
    expect(values('productoId')).toEqual(['', '1']);
  });
  it('allows historical count lookup in inactive warehouses and resets that selection when excluded', () => {
    const { c, fixture, api } = setup('SUPERVISOR', 'conteos');
    const q = c as SupervisorControl;
    q.warehouses.data.set(warehouses);
    fixture.detectChanges();
    const select = fixture.nativeElement.querySelector(
      'select[formcontrolname="almacenId"]',
    ) as HTMLSelectElement;
    const toggle = fixture.nativeElement.querySelector(
      'input[type="checkbox"]',
    ) as HTMLInputElement;
    expect([...select.options].map((o) => o.value)).toEqual(['', '1', '4']);
    toggle.click();
    fixture.detectChanges();
    expect(select.options[2].textContent).toContain('(inactivo)');
    select.value = '2';
    select.dispatchEvent(new Event('change'));
    q.loadCounts();
    expect(api.get).toHaveBeenLastCalledWith(
      'conteos',
      expect.objectContaining({ almacenId: '2' }),
    );
    q.selected.set({ id: 99 });
    toggle.click();
    fixture.detectChanges();
    expect(q.filters.controls.almacenId.value).toBe('');
    expect(q.counts.data()).toBeNull();
    expect(q.selected()).toBeNull();
  });
  it('prepares a suggested request without sending anything', () => {
    const { c, api } = setup('COMPRAS');
    const q = c as AdminQueries;
    q.prepare({ productoId: 2, almacenId: 3, cantidadSugerida: 12, urgenciaSugerida: true });
    expect(api.post).not.toHaveBeenCalled();
    expect(q.tab()).toBe('solicitudes');
    expect(q.requestForm.getRawValue()).toEqual(
      expect.objectContaining({ productoId: '2', almacenId: '3', cantidad: 12, urgente: true }),
    );
  });
  it('preserves an idempotency key after a timeout and prevents duplicate submits', () => {
    const { c, api } = setup('COMPRAS');
    const q = c as AdminQueries;
    q.prepare();
    q.requestForm.setValue({
      productoId: '2',
      almacenId: '3',
      cantidad: 12,
      montoEstimado: 120,
      motivo: 'Reposición',
      urgente: false,
      motivoUrgencia: '',
    });
    const pending = new Subject<Row>();
    api.post.mockReturnValue(pending as never);
    q.sendRequest();
    q.sendRequest();
    expect(api.post).toHaveBeenCalledTimes(1);
    const first = api.post.mock.calls[0] as unknown as [string, Row];
    expect(first[0]).toBe('solicitudes-compra');
    pending.error(new HttpErrorResponse({ status: 0 }));
    api.post.mockReturnValue(throwError(() => new HttpErrorResponse({ status: 0 })) as never);
    q.sendRequest();
    expect(api.post.mock.calls[1]).toEqual(first);
    q.requestForm.patchValue({ cantidad: 13 });
    q.sendRequest();
    expect(api.post).toHaveBeenCalledTimes(2);
    expect(q.actionError()).toContain('mismos datos');
  });
  it('emits an order only through the approved request API', () => {
    const { c, api } = setup('COMPRAS');
    const q = c as AdminQueries;
    q.selected.set({ id: 5, estado: 'APROBADA' });
    q.decide('emitir-orden');
    expect(api.post).toHaveBeenCalledWith('solicitudes-compra/5/emitir-orden', null);
    expect(q.tab()).toBe('ordenes');
  });
  it.each<Role>(['ADMINISTRADOR', 'ALMACEN', 'CONSULTA_COMERCIAL'])(
    'does not submit operational writes as %s',
    (role) => {
      const { c, api } = setup(role);
      const q = c as AdminQueries;
      q.selected.set({ id: 5, estado: 'APROBADA' });
      q.decide('emitir-orden');
      q.decide('aprobar');
      q.prepare();
      q.sendRequest();
      expect(api.post).not.toHaveBeenCalled();
    },
  );
  it('sends supervisor justification, duplicate original, rejection and cancellation reasons', () => {
    const { c, api } = setup('SUPERVISOR');
    const q = c as AdminQueries;
    for (const action of ['aprobar', 'rechazar', 'confirmar-duplicidad', 'cancelar'] as const) {
      q.selected.set({ id: 5, estado: action === 'cancelar' ? 'EMITIDA' : 'PENDIENTE' });
      q.decisionForm.setValue({
        justificacion: 'Monto autorizado',
        motivo: 'Revisión documentada',
        originalId: '2',
      });
      q.decide(action);
    }
    expect(api.post).toHaveBeenCalledWith('solicitudes-compra/5/aprobar', {
      justificacion: 'Monto autorizado',
    });
    expect(api.post).toHaveBeenCalledWith('solicitudes-compra/5/rechazar', {
      motivo: 'Revisión documentada',
    });
    expect(api.post).toHaveBeenCalledWith('solicitudes-compra/5/confirmar-duplicidad', {
      originalId: 2,
      motivo: 'Revisión documentada',
    });
    expect(api.post).toHaveBeenCalledWith('ordenes-compra/5/cancelar', {
      motivo: 'Revisión documentada',
    });
  });
  it('validates min/max and saves a policy for the selected pair', () => {
    const { c, api } = setup('SUPERVISOR', 'politicas');
    const q = c as SupervisorControl;
    q.policy.setValue({ productoId: '2', almacenId: '3', minimo: 10, maximo: 5 });
    q.savePolicy();
    expect(api.put).not.toHaveBeenCalled();
    q.policy.patchValue({ maximo: 20 });
    q.savePolicy();
    expect(api.put).toHaveBeenCalledWith('productos/2/almacenes/3/politica-stock', {
      minimo: 10,
      maximo: 20,
    });
  });
  it('keeps a stale-count 409 visible and does not retry an adjustment', () => {
    const { c, api } = setup('SUPERVISOR', 'conteos');
    const q = c as SupervisorControl;
    api.post.mockReturnValue(
      throwError(
        () => new HttpErrorResponse({ status: 409, error: { detail: 'Conteo obsoleto' } }),
      ) as never,
    );
    q.confirmCount({ id: 5, confirmado: false });
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(q.error()).toBe('Conteo obsoleto');
  });
  it('generates a stock cut and keeps its returned lot available', () => {
    const { c, api } = setup('SUPERVISOR', 'cortes');
    const q = c as SupervisorControl;
    q.generateCut();
    expect(api.post).toHaveBeenCalledWith('cortes-stock/generar', null);
    expect(api.get).toHaveBeenCalledWith('cortes-stock/known-cut/pagina', {
      pagina: 0,
      tamanio: 20,
    });
    expect(q.cut.controls.lote.value).toBe('known-cut');
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock', { lote: '', pagina: 0, tamanio: 20 });
  });
  it('loads, searches and pages the lot history and opens the selected cut', () => {
    const { c, api, fixture } = setup('SUPERVISOR', 'cortes');
    const q = c as SupervisorControl;
    expect(api.get).toHaveBeenCalledWith('cortes-stock', { lote: '', pagina: 0, tamanio: 20 });
    q.lotFilters.controls.lote.setValue(' abc-123 ');
    q.loadLots(1);
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock', {
      lote: 'abc-123',
      pagina: 1,
      tamanio: 20,
    });
    q.lots.data.set({
      content: [{ lote: 'abc-123', registros: 4 }],
      number: 1,
      totalElements: 21,
      totalPages: 2,
      size: 20,
    });
    fixture.detectChanges();
    const detail = fixture.nativeElement.querySelector(
      'button[aria-label="Ver detalle de abc-123"]',
    ) as HTMLButtonElement;
    detail.click();
    expect(q.cut.controls.lote.value).toBe('abc-123');
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock/abc-123/pagina', {
      pagina: 0,
      tamanio: 20,
    });
  });
  it('does not send a blank cut lookup', () => {
    const { c, api } = setup('SUPERVISOR', 'cortes');
    const q = c as SupervisorControl;
    api.get.mockClear();
    q.cut.controls.lote.setValue('   ');
    q.loadCut();
    expect(api.get).not.toHaveBeenCalled();
    expect(q.error()).toContain('Selecciona un lote');
  });
  it('prevents repeated generation and recovers history after an uncertain network result', () => {
    const { c, api } = setup('SUPERVISOR', 'cortes');
    const q = c as SupervisorControl;
    const pending = new Subject<Row>();
    api.post.mockReturnValue(pending as never);
    q.generateCut();
    q.generateCut();
    expect(api.post).toHaveBeenCalledTimes(1);
    expect(q.busy()).toBe(true);
    pending.error(new HttpErrorResponse({ status: 0 }));
    expect(q.busy()).toBe(false);
    expect(q.error()).toContain('comprobar si el corte se guardó');
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock', { lote: '', pagina: 0, tamanio: 20 });
  });
  it('allows administrator cut lookup but never generation', () => {
    const { c, api } = setup('ADMINISTRADOR', 'cortes');
    const q = c as SupervisorControl;
    q.generateCut();
    expect(api.post).not.toHaveBeenCalled();
    q.cut.controls.lote.setValue('known-cut');
    q.loadCut();
    expect(api.get).toHaveBeenCalledWith('cortes-stock/known-cut/pagina', {
      pagina: 0,
      tamanio: 20,
    });
  });
  it('requests the next page for the loaded lot and keeps the current page after failure', () => {
    const { c, api, fixture } = setup('SUPERVISOR', 'cortes');
    const q = c as SupervisorControl;
    const first = {
      content: [{ lote: 'known-cut', sku: 'RAM' }],
      number: 0,
      size: 20,
      totalElements: 45,
      totalPages: 3,
    };
    api.get.mockReturnValue(of(first) as never);
    q.cut.controls.lote.setValue('known-cut');
    q.loadCut();
    fixture.detectChanges();
    q.cut.controls.lote.setValue('another-lot');
    const pending = new Subject<typeof first>();
    api.get.mockReturnValue(pending as never);
    const next = fixture.nativeElement.querySelector(
      'nav[aria-label="Páginas del corte de stock"] button:last-child',
    ) as HTMLButtonElement;
    next.click();
    q.loadCutPage(1);
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock/known-cut/pagina', {
      pagina: 1,
      tamanio: 20,
    });
    expect(api.get).toHaveBeenCalledTimes(3);
    expect(q.cutLoading()).toBe(true);
    pending.error(new HttpErrorResponse({ status: 0 }));
    expect(q.cutPage()).toEqual(first);
    expect(q.cutRows()).toEqual(first.content);
    expect(q.cutLoading()).toBe(false);
    expect(q.error()).toContain('No se pudo conectar');
    api.get.mockReturnValue(
      of({ ...first, number: 1, content: [{ lote: 'known-cut', sku: 'SSD' }] }) as never,
    );
    q.loadCutPage(1);
    expect(q.cutPage()?.number).toBe(1);
    expect(q.cutRows()[0]['sku']).toBe('SSD');
    q.selectLot({ lote: 'new-cut' });
    expect(api.get).toHaveBeenLastCalledWith('cortes-stock/new-cut/pagina', {
      pagina: 0,
      tamanio: 20,
    });
  });
});
