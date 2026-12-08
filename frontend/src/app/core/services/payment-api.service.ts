import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../config/api.config';

export interface AdminPaymentView {
  id:string; bookingId:string|null; customerId:string; amount:number; currency:string; method:string; status:string;
  createdAt:string; capturedAt:string|null; refundedAt:string|null; refundedAmount:number|null;
}
export interface AdminPaymentPage { content:AdminPaymentView[]; page:number; size:number; totalElements:number; totalPages:number; first:boolean; last:boolean }
export interface AdminPaymentEvent { action:string; message:string|null; createdAt:string }
export interface AdminPaymentDetail { payment:AdminPaymentView; events:AdminPaymentEvent[] }

@Injectable({providedIn:'root'})
export class PaymentApiService {
  private readonly http = inject(HttpClient); private readonly root = inject(API_BASE_URL);
  listForAdmin(status:string, page = 0, size = 25) {
    const params: Record<string, string | number> = { page, size };
    if (status) params['status'] = status;
    return this.http.get<AdminPaymentPage>(`${this.root}/api/admin/payments`, { params });
  }
  getForAdmin(id:string) { return this.http.get<AdminPaymentDetail>(`${this.root}/api/admin/payments/${id}`); }
}
