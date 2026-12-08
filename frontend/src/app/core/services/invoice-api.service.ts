import { inject, Injectable } from '@angular/core';
import { HttpClient, HttpResponse } from '@angular/common/http';
import { Observable } from 'rxjs';
import { API_BASE_URL } from '../config/api.config';

export interface InvoiceSummary { id:string; reference:string; totalAmount:number; currency:string; issuedAt:string }
export interface AdminInvoiceSummary { id:string; reference:string; totalAmount:number; currency:string; status:string; issuedAt:string }
export interface AdminInvoicePage { content:AdminInvoiceSummary[]; page:number; size:number; totalElements:number; totalPages:number; first:boolean; last:boolean }
export interface InvoiceLine { id:string; type:string; description:string; quantity:number; unitPrice:number; amount:number; position:number; metadata:Record<string,string> }
export interface InvoiceDetail extends InvoiceSummary { lines: InvoiceLine[] }
export interface AdminInvoiceDetail extends AdminInvoiceSummary { dueAt:string|null; lines: InvoiceLine[] }
export interface InvoiceEvent { id:string; action:string; message:string; createdAt:string }

@Injectable({providedIn:'root'})
export class InvoiceApiService {
  private readonly http = inject(HttpClient); private readonly root = inject(API_BASE_URL);
  listForCustomer() { return this.http.get<InvoiceSummary[]>(`${this.root}/api/invoices`); }
  listForAdmin(page = 0, size = 25) { return this.http.get<AdminInvoicePage>(`${this.root}/api/admin/invoices`, { params: { page, size } }); }
  get(id:string, admin = false) { return this.http.get<InvoiceDetail>(`${this.root}/api/${admin ? 'admin/' : ''}invoices/${id}`); }
  getForAdmin(id:string) { return this.http.get<AdminInvoiceDetail>(`${this.root}/api/admin/invoices/${id}`); }
  listEventsForAdmin(id:string) { return this.http.get<InvoiceEvent[]>(`${this.root}/api/admin/invoices/${id}/events`); }
  downloadPdf(id:string, admin = false): Observable<HttpResponse<Blob>> {
    return this.http.get(`${this.root}/api/${admin ? 'admin/' : ''}invoices/${id}/pdf`, { observe: 'response', responseType: 'blob' });
  }
}
