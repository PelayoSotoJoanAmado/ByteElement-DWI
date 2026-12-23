import { Component } from '@angular/core';
import { TestBed } from '@angular/core/testing';
import { By } from '@angular/platform-browser';
import { FormControl, FormGroup, ReactiveFormsModule } from '@angular/forms';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { ProductPicker } from './product-picker';

@Component({
  imports: [ProductPicker, ReactiveFormsModule],
  template:
    '<form [formGroup]="form" (ngSubmit)="submitted=true"><app-product-picker formControlName="product" /></form>',
})
class Host {
  product = new FormControl('', { nonNullable: true });
  form = new FormGroup({ product: this.product });
  submitted = false;
}
const product = (id: number) => ({
  id,
  sku: `SKU-${id}`,
  marca: 'Marca',
  modelo: 'Modelo',
  activo: true,
});
const page = (id = 1) => ({
  content: [product(id)],
  totalElements: 10002,
  totalPages: 501,
  number: 0,
  size: 20,
});
function setup() {
  TestBed.configureTestingModule({ providers: [provideHttpClient(), provideHttpClientTesting()] });
  const fixture = TestBed.createComponent(Host);
  fixture.detectChanges();
  const http = TestBed.inject(HttpTestingController);
  const picker = fixture.debugElement.query(By.directive(ProductPicker))
    .componentInstance as ProductPicker;
  http.expectOne((r) => r.url === '/api/v1/productos/pagina').flush(page());
  fixture.detectChanges();
  return { fixture, http, picker };
}
afterEach(() => {
  TestBed.inject(HttpTestingController).verify();
  vi.useRealTimers();
});

it('keeps Enter in the search field from submitting an inventory operation', () => {
  const { fixture } = setup();
  const event = new KeyboardEvent('keydown', { key: 'Enter', bubbles: true, cancelable: true });
  fixture.nativeElement.querySelector('input').dispatchEvent(event);
  expect(event.defaultPrevented).toBe(true);
  expect(fixture.componentInstance.submitted).toBe(false);
  expect(fixture.nativeElement.querySelector('button').type).toBe('button');
});

it('debounces searches and finds products beyond the initial page', async () => {
  vi.useFakeTimers();
  const { fixture, http, picker } = setup();
  picker.search.setValue('S');
  picker.search.setValue('SKU-10001');
  http.expectNone((r) => r.url === '/api/v1/productos/pagina');
  await vi.advanceTimersByTimeAsync(250);
  const req = http.expectOne((r) => r.url === '/api/v1/productos/pagina');
  expect(req.request.params.get('q')).toBe('SKU-10001');
  expect(req.request.params.get('activo')).toBe('true');
  expect(req.request.params.get('tamanio')).toBe('20');
  req.flush(page(10001));
  fixture.detectChanges();
  const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  select.value = '10001';
  select.dispatchEvent(new Event('change'));
  fixture.detectChanges();
  expect(fixture.componentInstance.product.value).toBe('10001');
});

it('cancels a pending request when a new search starts', async () => {
  vi.useFakeTimers();
  const { http, picker } = setup();
  picker.search.setValue('primero');
  await vi.advanceTimersByTimeAsync(250);
  const old = http.expectOne((r) => r.params.get('q') === 'primero');
  picker.search.setValue('segundo');
  expect(old.cancelled).toBe(true);
  await vi.advanceTimersByTimeAsync(250);
  http.expectOne((r) => r.params.get('q') === 'segundo').flush(page(10001));
  expect(picker.options()[0].id).toBe(10001);
});

it('preserves a preselected product outside the page and disables both controls', () => {
  const { fixture, http } = setup();
  fixture.componentInstance.product.setValue('10001');
  http.expectOne('/api/v1/productos/10001').flush(product(10001));
  fixture.detectChanges();
  const select = fixture.nativeElement.querySelector('select') as HTMLSelectElement;
  expect(select.value).toBe('10001');
  fixture.componentInstance.product.disable();
  fixture.detectChanges();
  expect(select.disabled).toBe(true);
  expect(fixture.nativeElement.querySelector('input').disabled).toBe(true);
});
