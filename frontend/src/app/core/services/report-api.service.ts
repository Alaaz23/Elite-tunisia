import { inject, Injectable } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { API_BASE_URL } from '../config/api.config';

export interface CurrencyTotal { currency:string; count:number; amount:number }
export interface ReportSummary {
  from:string; to:string; bookingsCreated:number; bookingsByStatus:Record<string,number>;
  invoicesIssued:CurrencyTotal[]; paymentsCaptured:CurrencyTotal[]; refundsIssued:CurrencyTotal[];
}

@Injectable({providedIn:'root'})
export class ReportApiService {
  private readonly http = inject(HttpClient); private readonly root = inject(API_BASE_URL);
  summary(from:string, to:string) { return this.http.get<ReportSummary>(`${this.root}/api/admin/reports/summary`, { params: { from, to } }); }
}
