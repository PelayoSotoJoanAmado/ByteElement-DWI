import { ProductPicker } from '../admin/shared/product-picker';
import { Component, DestroyRef, computed, inject, signal } from '@angular/core';
import { ActivatedRoute } from '@angular/router';
import { FormBuilder, ReactiveFormsModule, Validators } from '@angular/forms';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { finalize, timeout, TimeoutError } from 'rxjs';
import { AuthService } from '../../core/auth/auth.service';
import { AdminApi, Page, Product, Row, Warehouse } from '../admin/shared/admin-api';
import { DataTable } from '../admin/shared/data-table';
import { RecordDetail } from '../admin/shared/record-detail';
import { Icon } from '../../shared/icon';
import { RemoteState, errorMessage } from '../admin/shared/remote-state';
import { daysBefore, periodParams, todayLima } from '../admin/shared/presentation';
@Component({
  selector: 'app-supervisor-control',
  imports: [ProductPicker, ReactiveFormsModule, DataTable, RecordDetail, Icon],
  template: `<header class="ap-page-header">
      <div>
        <h1 class="ap-title">{{ title() }}</h1>
        <p class="ap-subtitle">
          {{
            kind() === 'politicas'
              ? 'Define los límites de inventario para cada producto y almacén.'
              : kind() === 'cortes'
                ? 'Genera una fotografía del inventario y consulta los lotes anteriores.'
                : 'Revisa el conteo físico y compáralo con el saldo registrado.'
          }}
        </p>
      </div>
    </header>
    @if (error()) {
      <p class="ap-notice ap-error" role="alert">{{ error() }}</p>
    }
    @if (notice()) {
      <p class="ap-notice" role="status">{{ notice() }}</p>
    }
    @if (products.error() || warehouses.error()) {
      <p class="ap-notice ap-error" role="alert">{{ products.error() || warehouses.error() }}</p>
      <button class="ap-button" (click)="loadOptions()">Reintentar almacenes</button>
    }
    @if (kind() === 'politicas') {
      <section class="ap-panel">
        <div class="ap-section-header">
          <div>
            <h2>Configurar límites de stock</h2>
            <p>Selecciona un producto y un almacén para consultar o guardar su política.</p>
          </div>
        </div>
        <form [formGroup]="policy" (ngSubmit)="savePolicy()" class="ap-form-grid ap-policy-form">
          <app-product-picker formControlName="productoId" />
          <label
            >Almacén<select class="ap-select" formControlName="almacenId">
              <option value="">Selecciona almacén</option>
              @for (w of activeWarehouses(); track w.id) {
                <option [value]="w.id">{{ w.codigo }}</option>
              }
            </select></label
          >
          <label
            >Mínimo<input class="ap-input" type="number" min="0" step="1" formControlName="minimo"
          /></label>
          <label
            >Máximo<input class="ap-input" type="number" min="1" step="1" formControlName="maximo"
          /></label>
          <div class="ap-actions">
            <button class="ap-button" type="button" [disabled]="busy()" (click)="loadPolicy()">
              Consultar política</button
            ><button class="ap-button ap-primary" [disabled]="busy()">Guardar política</button>
          </div>
        </form>
        @if (selected()) {
          <app-record-detail [record]="selected()!" />
        }
      </section>
    }
    @if (kind() === 'cortes') {
      <section class="ap-panel ap-stock-cuts">
        <div class="ap-section-header">
          <div>
            <h2>Consultar corte</h2>
            <p>Selecciona un lote del historial o consulta su identificador.</p>
          </div>
          @if (supervisor) {
            <button
              class="ap-button ap-primary"
              type="button"
              [disabled]="busy() || cutLoading()"
              (click)="generateCut()"
            >
              <app-icon name="layers" />{{ busy() ? 'Generando…' : 'Generar corte de stock' }}
            </button>
          }
        </div>
        <form [formGroup]="cut" (ngSubmit)="loadCut()" class="ap-toolbar ap-stock-lookup">
          <label>Lote<input class="ap-input" formControlName="lote" maxlength="80" /></label
          ><button class="ap-button" [disabled]="busy() || cutLoading()">Consultar lote</button>
        </form>
        @if (cutLoading()) {
          <p class="ap-loading" role="status">Cargando página del corte…</p>
        }
        @if (cutRows().length) {
          <app-data-table [rows]="cutRows()" [columns]="cutColumns" caption="Corte de stock" />
        } @else if (!cutLoading()) {
          <p class="ap-cut-empty">
            Selecciona un lote del historial para ver su stock o genera un corte nuevo.
          </p>
        }
        @if (cutPage(); as page) {
          <nav class="ap-pager" aria-label="Páginas del corte de stock">
            <button
              type="button"
              class="ap-button"
              [disabled]="busy() || cutLoading() || page.number === 0"
              (click)="loadCutPage(page.number - 1)"
            >
              <app-icon class="ap-arrow-back" name="arrow" />Anterior
            </button>
            <span
              >Página {{ page.number + 1 }} de {{ page.totalPages || 1 }} ·
              {{ page.totalElements }} registros</span
            >
            <button
              type="button"
              class="ap-button"
              [disabled]="busy() || cutLoading() || page.number + 1 >= page.totalPages"
              (click)="loadCutPage(page.number + 1)"
            >
              Siguiente<app-icon name="arrow" />
            </button>
          </nav>
        }
      </section>
      <section class="ap-panel ap-stock-cuts">
        <div class="ap-section-header">
          <div>
            <h2>Lotes de stock anteriores</h2>
            <p>Busca un lote y abre su detalle. El stock se carga en páginas de 20 registros.</p>
          </div>
        </div>
        <form [formGroup]="lotFilters" (ngSubmit)="loadLots()" class="ap-toolbar ap-stock-lookup">
          <label
            >Buscar por lote<input class="ap-input" formControlName="lote" maxlength="36"
          /></label>
          <button class="ap-button" [disabled]="lots.loading()">Buscar lotes</button>
        </form>
        @if (lots.loading()) {
          <p role="status">Cargando lotes…</p>
        }
        @if (lots.error()) {
          <p class="ap-notice ap-error" role="alert">{{ lots.error() }}</p>
          <button class="ap-button" (click)="loadLots()">Reintentar historial</button>
        }
        @if (lots.data(); as page) {
          <app-data-table
            [rows]="page.content"
            [columns]="lotColumns"
            [detail]="true"
            (inspect)="selectLot($event)"
            caption="Lotes de stock anteriores"
          />
          <div class="ap-pager">
            <button
              class="ap-button"
              [disabled]="lots.loading() || page.number === 0"
              (click)="loadLots(page.number - 1)"
            >
              Anterior
            </button>
            <span
              >Página {{ page.number + 1 }} · {{ page.totalElements }}
              {{ page.totalElements === 1 ? 'lote' : 'lotes' }}</span
            >
            <button
              class="ap-button"
              [disabled]="lots.loading() || page.number + 1 >= page.totalPages"
              (click)="loadLots(page.number + 1)"
            >
              Siguiente
            </button>
          </div>
        }
      </section>
    }
    @if (kind() === 'conteos') {
      <section class="ap-panel">
        <form [formGroup]="filters" (ngSubmit)="loadCounts()" class="ap-toolbar ap-query-filters">
          <label>SKU<input class="ap-input" formControlName="sku" /></label
          ><label
            >Almacén<select class="ap-select" formControlName="almacenId">
              <option value="">Todos</option>
              @for (w of queryWarehouses(); track w.id) {
                <option [value]="w.id">{{ w.codigo }}{{ w.activo ? '' : ' (inactivo)' }}</option>
              }
            </select></label
          >
          <label class="ap-filter-wide"
            >Estado<select class="ap-select" formControlName="confirmado">
              <option value="">Todos</option>
              <option value="false">Pendientes</option>
              <option value="true">Confirmados</option>
            </select></label
          >
          <label>Desde<input class="ap-input" type="date" formControlName="desde" /></label
          ><label
            >Hasta (inclusive)<input class="ap-input" type="date" formControlName="hasta"
          /></label>
          <div class="ap-query-actions">
            <label class="ap-check">
              <input
                type="checkbox"
                [checked]="includeInactiveWarehouses()"
                (change)="setIncludeInactiveWarehouses($any($event.target).checked)"
              />
              Incluir inactivos
            </label>
            <button class="ap-button" [disabled]="busy()">Consultar</button>
          </div>
        </form>
        @if (counts.data(); as page) {
          <app-data-table
            [rows]="page.content"
            [columns]="countColumns"
            [detail]="true"
            (inspect)="selected.set($event)"
            caption="Conteos físicos"
          />
          <div class="ap-pager">
            <button
              class="ap-button"
              [disabled]="busy() || page.number === 0"
              (click)="loadCounts(page.number - 1)"
            >
              Anterior</button
            ><span>Página {{ page.number + 1 }} · {{ page.totalElements }} resultados</span
            ><button
              class="ap-button"
              [disabled]="busy() || page.number + 1 >= page.totalPages"
              (click)="loadCounts(page.number + 1)"
            >
              Siguiente
            </button>
          </div>
        }
        @if (counts.error()) {
          <p class="ap-notice ap-error" role="alert">{{ counts.error() }}</p>
        }
        @if (selected(); as row) {
          <div class="ap-comparison">
            <h2>Comparación al corte</h2>
            <app-record-detail [record]="row" />
            @if (!row['confirmado']) {
              <button class="ap-button ap-primary" [disabled]="busy()" (click)="confirmCount(row)">
                Confirmar ajuste
              </button>
            }
            <p class="ap-help">
              Si hubo movimientos posteriores, el servidor rechazará el ajuste con 409. Consulta un
              conteo nuevo; no se fuerza el anterior.
            </p>
          </div>
        }
      </section>
    }`,
})
export class SupervisorControl {
  private readonly api = inject(AdminApi);
  private readonly destroy = inject(DestroyRef);
  private readonly fb = inject(FormBuilder);
  readonly supervisor = inject(AuthService).user()?.rol === 'SUPERVISOR';
  readonly kind = signal('politicas');
  readonly title = signal('Políticas min/max');
  readonly selected = signal<Row | null>(null);
  readonly busy = signal(false);
  readonly error = signal('');
  readonly notice = signal('');
  readonly products = new RemoteState<Product[]>(this.destroy);
  readonly warehouses = new RemoteState<Warehouse[]>(this.destroy);
  readonly includeInactiveWarehouses = signal(false);
  readonly activeWarehouses = computed(() =>
    (this.warehouses.data() ?? []).filter((w) => w.activo),
  );
  readonly activeProducts = computed(() => (this.products.data() ?? []).filter((p) => p.activo));
  readonly queryWarehouses = computed(() =>
    this.includeInactiveWarehouses() ? (this.warehouses.data() ?? []) : this.activeWarehouses(),
  );
  readonly counts = new RemoteState<Page>(this.destroy);
  readonly cutRows = signal<Row[]>([]);
  readonly cutPage = signal<Page | null>(null);
  readonly cutLoading = signal(false);
  readonly loadedLot = signal('');
  readonly lots = new RemoteState<Page>(this.destroy);
  readonly lotFilters = this.fb.nonNullable.group({ lote: '' });
  readonly lotColumns = [
    { key: 'lote', label: 'Lote' },
    { key: 'fecha', label: 'Fecha', format: 'date' },
    { key: 'autor', label: 'Generado por' },
    { key: 'registros', label: 'Registros' },
  ];
  readonly countColumns = [
    { key: 'id', label: 'Conteo' },
    { key: 'productoId', label: 'Producto' },
    { key: 'almacenId', label: 'Almacén' },
    { key: 'cantidadFisica', label: 'Físico' },
    { key: 'saldoCorte', label: 'Saldo al corte' },
    { key: 'confirmado', label: 'Confirmado' },
    { key: 'fechaCorte', label: 'Fecha', format: 'date' },
  ];
  readonly cutColumns = [
    { key: 'lote', label: 'Lote' },
    { key: 'fecha', label: 'Fecha', format: 'date' },
    { key: 'sku', label: 'SKU' },
    { key: 'almacenId', label: 'Almacén' },
    { key: 'cantidad', label: 'Cantidad' },
    { key: 'minimo', label: 'Mínimo' },
    { key: 'maximo', label: 'Máximo' },
  ];
  readonly policy = this.fb.nonNullable.group({
    productoId: ['', Validators.required],
    almacenId: ['', Validators.required],
    minimo: [0, [Validators.required, Validators.min(0), Validators.pattern(/^\d+$/)]],
    maximo: [1, [Validators.required, Validators.min(1), Validators.pattern(/^\d+$/)]],
  });
  readonly cut = this.fb.nonNullable.group({ lote: ['', Validators.required] });
  readonly filters = this.fb.nonNullable.group({
    sku: '',
    almacenId: '',
    confirmado: 'false',
    desde: daysBefore(todayLima(), 29),
    hasta: todayLima(),
  });
  constructor() {
    this.policy.controls.productoId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.selected.set(null));
    this.policy.controls.almacenId.valueChanges
      .pipe(takeUntilDestroyed())
      .subscribe(() => this.selected.set(null));
    inject(ActivatedRoute)
      .data.pipe(takeUntilDestroyed())
      .subscribe((d) => {
        this.kind.set(d['control']);
        this.title.set(d['label']);
        this.selected.set(null);
        this.error.set('');
        if (this.kind() !== 'cortes') this.loadOptions();
        if (this.kind() === 'conteos') this.loadCounts();
        if (this.kind() === 'cortes') this.loadLots();
      });
  }
  loadOptions(): void {
    this.warehouses.load(this.api.get<Warehouse[]>('almacenes'));
  }
  setIncludeInactiveWarehouses(include: boolean): void {
    this.includeInactiveWarehouses.set(include);
    const selected = this.filters.controls.almacenId.value;
    if (!include && this.warehouses.data()?.some((w) => String(w.id) === selected && !w.activo)) {
      this.filters.controls.almacenId.setValue('');
      this.counts.clear();
      this.selected.set(null);
    }
  }
  private policyPath(): string | null {
    const v = this.policy.getRawValue();
    if (!v.productoId || !v.almacenId) {
      this.error.set('Selecciona producto y almacén.');
      return null;
    }
    return `productos/${Number(v.productoId)}/almacenes/${Number(v.almacenId)}/politica-stock`;
  }
  loadPolicy(): void {
    const path = this.policyPath();
    if (!path || this.busy()) return;
    this.run(this.api.get<Row>(path), (row) => {
      this.selected.set(row);
      this.policy.patchValue({ minimo: Number(row['minimo']), maximo: Number(row['maximo']) });
    });
  }
  savePolicy(): void {
    if (!this.supervisor || this.busy()) return;
    this.policy.markAllAsTouched();
    const v = this.policy.getRawValue();
    if (this.policy.invalid || v.maximo <= v.minimo) {
      this.error.set('Usa cantidades enteras: mínimo ≥ 0 y máximo mayor al mínimo.');
      return;
    }
    const path = this.policyPath();
    if (path)
      this.run(this.api.put<Row>(path, { minimo: v.minimo, maximo: v.maximo }), (row) => {
        this.selected.set(row);
        this.notice.set('Política guardada.');
      });
  }
  loadCut(): void {
    if (this.busy() || this.cutLoading()) return;
    const lote = this.cut.getRawValue().lote.trim();
    if (!lote) {
      this.error.set('Selecciona un lote del historial o escribe su identificador.');
      return;
    }
    this.loadedLot.set(lote);
    this.cutPage.set(null);
    this.cutRows.set([]);
    this.notice.set('');
    this.loadCutPage(0);
  }
  loadCutPage(page: number): void {
    if (this.busy() || this.cutLoading() || !this.loadedLot() || page < 0) return;
    this.cutLoading.set(true);
    this.error.set('');
    this.api
      .get<Page>(`cortes-stock/${encodeURIComponent(this.loadedLot())}/pagina`, {
        pagina: page,
        tamanio: 20,
      })
      .pipe(
        timeout(30000),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.cutLoading.set(false)),
      )
      .subscribe({
        next: (result) => {
          this.cutPage.set(result);
          this.cutRows.set(result.content);
          if (!result.totalElements) this.notice.set('No se encontró un corte con ese lote.');
        },
        error: (e) => this.error.set(errorMessage(e)),
      });
  }
  loadLots(page = 0): void {
    const lote = this.lotFilters.getRawValue().lote.trim();
    if (!/^[a-zA-Z0-9-]*$/.test(lote)) {
      this.lots.clear();
      this.lots.error.set('Usa letras, números y guiones para buscar el lote.');
      return;
    }
    this.lots.load(this.api.get<Page>('cortes-stock', { lote, pagina: page, tamanio: 20 }));
  }
  selectLot(row: Row): void {
    if (this.busy() || this.cutLoading()) return;
    this.cut.controls.lote.setValue(String(row['lote']));
    this.loadCut();
  }
  generateCut(): void {
    if (
      !this.supervisor ||
      this.busy() ||
      this.cutLoading() ||
      !window.confirm('¿Generar una fotografía del stock actual?')
    )
      return;
    this.run(
      this.api.post('cortes-stock/generar', null),
      (summary) => {
        this.cut.controls.lote.setValue(String(summary['lote']));
        this.loadCut();
        this.notice.set('Corte generado y disponible en el historial.');
        this.lotFilters.reset();
        this.loadLots();
      },
      true,
    );
  }
  loadCounts(page = 0): void {
    if (this.busy()) return;
    const v = this.filters.getRawValue();
    this.selected.set(null);
    try {
      this.counts.load(
        this.api.get<Page>('conteos', {
          ...v,
          ...periodParams(v.desde, v.hasta),
          pagina: page,
          tamanio: 20,
        }),
      );
    } catch (e) {
      this.error.set((e as Error).message);
    }
  }
  confirmCount(row: Row): void {
    if (
      !this.supervisor ||
      row['confirmado'] ||
      this.busy() ||
      !window.confirm('¿Confirmar este ajuste con los valores mostrados?')
    )
      return;
    this.run(this.api.post(`conteos/${Number(row['id'])}/confirmar`, null), (updated) => {
      this.loadCounts(this.counts.data()?.number ?? 0);
      this.selected.set(updated);
      this.notice.set('Ajuste confirmado.');
    });
  }
  private run<T>(
    request: import('rxjs').Observable<T>,
    success: (value: T) => void,
    generating = false,
  ): void {
    this.busy.set(true);
    this.error.set('');
    this.notice.set('');
    request
      .pipe(
        timeout(30000),
        takeUntilDestroyed(this.destroy),
        finalize(() => this.busy.set(false)),
      )
      .subscribe({
        next: (value) => {
          this.busy.set(false);
          success(value);
        },
        error: (e) => {
          if (generating) this.loadLots();
          this.error.set(
            generating && (e instanceof TimeoutError || e?.status === 0)
              ? 'No se pudo confirmar la generación. Actualiza el historial para comprobar si el corte se guardó antes de generar otro.'
              : errorMessage(e),
          );
        },
      });
  }
}
