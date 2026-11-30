import { Injectable, inject } from '@angular/core';
import { HttpClient, HttpParams } from '@angular/common/http';
import { Observable } from 'rxjs';

export type Row = Record<string, unknown>;
export type Params = Record<string, string | number | boolean | null | undefined>;
export interface Page<T = Row> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
}
export interface Product extends Row {
  id: number;
  sku: string;
  categoria: string;
  marca: string;
  modelo: string;
  especificacion: string;
  critico: boolean;
  activo: boolean;
}
export interface Warehouse extends Row {
  id: number;
  codigo: string;
  nombre: string;
  activo: boolean;
}
export type Resource = 'usuarios' | 'productos' | 'almacenes';

@Injectable({ providedIn: 'root' })
export class AdminApi {
  private readonly http = inject(HttpClient);
  get<T>(path: string, values: Params = {}): Observable<T> {
    let params = new HttpParams();
    for (const [key, value] of Object.entries(values))
      if (value !== '' && value !== null && value !== undefined)
        params = params.set(key, String(value));
    return this.http.get<T>(`/api/v1/${path}`, { params });
  }
  list(resource: Exclude<Resource, 'productos'>): Observable<Row[]> {
    return this.get<Row[]>(resource);
  }
  productPage(params: Params = {}): Observable<Page<Product>> {
    return this.get<Page<Product>>('productos/pagina', { pagina: 0, tamanio: 20, ...params });
  }
  put<T>(path: string, payload: Row): Observable<T> {
    return this.http.put<T>(`/api/v1/${path}`, payload);
  }
  postRows(path: string, payload: Row | null): Observable<Row[]> {
    return this.http.post<Row[]>(`/api/v1/${path}`, payload);
  }
  post(path: string, payload: Row | null): Observable<Row> {
    return this.http.post<Row>(`/api/v1/${path}`, payload);
  }
  save(resource: Resource, payload: Row, id?: number): Observable<Row> {
    return id
      ? this.http.put<Row>(`/api/v1/${resource}/${id}`, payload)
      : this.http.post<Row>(`/api/v1/${resource}`, payload);
  }
  deactivate(resource: 'productos' | 'almacenes', id: number): Observable<Row> {
    return this.http.patch<Row>(`/api/v1/${resource}/${id}/desactivar`, {});
  }
}
