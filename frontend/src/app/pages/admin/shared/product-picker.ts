import {
  ChangeDetectionStrategy,
  Component,
  DestroyRef,
  computed,
  effect,
  forwardRef,
  inject,
  input,
  output,
  signal,
  untracked,
} from '@angular/core';
import {
  ControlValueAccessor,
  FormControl,
  NG_VALUE_ACCESSOR,
  ReactiveFormsModule,
} from '@angular/forms';
import { debounceTime, distinctUntilChanged, map, tap } from 'rxjs';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { AdminApi, Page, Product } from './admin-api';
import { RemoteState } from './remote-state';

let nextPicker = 0;

@Component({
  selector: 'app-product-picker',
  imports: [ReactiveFormsModule],
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => ProductPicker), multi: true },
  ],
  changeDetection: ChangeDetectionStrategy.OnPush,
  styles: [
    ':host { display: grid; gap: .4rem; min-width: 0; } label { display: grid; gap: .25rem; } .ap-help { margin: 0; }',
  ],
  template: `
    <label [for]="id + '-search'"
      >Buscar producto
      <input
        class="ap-input"
        type="search"
        [id]="id + '-search'"
        [formControl]="search"
        (keydown.enter)="onSearchEnter($event)"
        maxlength="120"
        autocomplete="off"
        autocorrect="off"
        [spellcheck]="false"
        placeholder="SKU, marca o modelo"
        [attr.aria-describedby]="id + '-help'"
      />
    </label>
    <label [for]="id"
      >Producto
      <select
        class="ap-select"
        [id]="id"
        [formControl]="selection"
        (change)="choose($any($event.target).value)"
        (blur)="onTouched()"
      >
        <option value="">Selecciona un producto</option>
        @for (p of options(); track p.id) {
          <option [value]="p.id">
            {{ p.sku }} · {{ p.marca }} {{ p.modelo }}{{ p.activo ? '' : ' (inactivo)' }}
          </option>
        }
      </select>
    </label>
    <p class="ap-help" [id]="id + '-help'" role="status">
      @if (results.loading()) {
        Buscando productos…
      } @else if (results.error() || selected.error()) {
        {{ results.error() || selected.error() }}
      } @else if (results.data(); as page) {
        {{ page.totalElements }} coincidencias. Hasta 20 resultados por búsqueda; se conserva la
        selección actual.
      }
    </p>
    <button
      type="button"
      class="ap-button"
      [disabled]="disabled() || results.loading()"
      (click)="retry()"
    >
      {{ results.error() || selected.error() ? 'Reintentar productos' : 'Actualizar productos' }}
    </button>
  `,
})
export class ProductPicker implements ControlValueAccessor {
  private readonly api = inject(AdminApi);
  private readonly destroy = inject(DestroyRef);
  readonly id = `product-picker-${++nextPicker}`;
  readonly activeOnly = input(true);
  readonly chosen = output<Product | null>();
  readonly search = new FormControl('', { nonNullable: true });
  readonly selection = new FormControl('', { nonNullable: true });
  readonly query = signal('');
  readonly value = signal('');
  readonly disabled = signal(false);
  readonly results = new RemoteState<Page<Product>>(this.destroy);
  readonly selected = new RemoteState<Product>(this.destroy);
  readonly options = computed(() => {
    const rows = (this.results.data()?.content ?? []).filter((p) => !this.activeOnly() || p.activo);
    const selected = this.selected.data();
    return selected &&
      (!this.activeOnly() || selected.activo) &&
      !rows.some((p) => p.id === selected.id)
      ? [selected, ...rows]
      : rows;
  });
  private onChange: (value: string) => void = () => {};
  onTouched: () => void = () => {};
  constructor() {
    effect(() => {
      const activo = this.activeOnly() ? true : null;
      untracked(() =>
        this.results.load(this.api.productPage({ q: this.query(), activo, tamanio: 20 })),
      );
    });
    this.search.valueChanges
      .pipe(
        map((q) => q.trim()),
        distinctUntilChanged(),
        tap(() => this.results.clear()),
        debounceTime(250),
        takeUntilDestroyed(),
      )
      .subscribe((q) => {
        this.query.set(q.trim());
        this.onTouched();
        this.results.load(
          this.api.productPage({
            q: this.query(),
            activo: this.activeOnly() ? true : null,
            tamanio: 20,
          }),
        );
      });
  }
  writeValue(value: string | number | null): void {
    const id = value == null ? '' : String(value);
    this.value.set(id);
    this.selection.setValue(id, { emitEvent: false });
    this.selected.clear();
    if (id) this.selected.load(this.api.get<Product>(`productos/${Number(id)}`));
  }
  registerOnChange(fn: (value: string) => void): void {
    this.onChange = fn;
  }
  onSearchEnter(event: Event): void {
    if (event instanceof KeyboardEvent && event.isComposing) return;
    event.preventDefault();
    event.stopPropagation();
  }
  registerOnTouched(fn: () => void): void {
    this.onTouched = fn;
  }
  setDisabledState(disabled: boolean): void {
    this.disabled.set(disabled);
    disabled ? this.search.disable({ emitEvent: false }) : this.search.enable({ emitEvent: false });
    disabled
      ? this.selection.disable({ emitEvent: false })
      : this.selection.enable({ emitEvent: false });
  }
  choose(value: string): void {
    const product = this.options().find((p) => String(p.id) === value) ?? null;
    this.value.set(value);
    this.selected.clear();
    this.selected.data.set(product);
    this.onChange(value);
    this.onTouched();
    this.chosen.emit(product);
  }
  retry(): void {
    this.results.load(
      this.api.productPage({
        q: this.query(),
        activo: this.activeOnly() ? true : null,
        tamanio: 20,
      }),
    );
    if (this.value())
      this.selected.load(this.api.get<Product>(`productos/${Number(this.value())}`));
  }
}
