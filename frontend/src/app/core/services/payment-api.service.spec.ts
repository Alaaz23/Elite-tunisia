import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../config/api.config';
import { PaymentApiService } from './payment-api.service';

describe('PaymentApiService', () => {
  let service: PaymentApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api.test' }],
    });
    service = TestBed.inject(PaymentApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('lists admin payments with status filter and paging', () => {
    service.listForAdmin('CAPTURED', 2).subscribe();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('status')).toBe('CAPTURED');
    expect(req.request.params.get('page')).toBe('2');
    req.flush({ content: [], page: 2, size: 25, totalElements: 0, totalPages: 0, first: true, last: true });
  });

  it('omits the status parameter when no filter is selected', () => {
    service.listForAdmin('').subscribe();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments');
    expect(req.request.params.has('status')).toBe(false);
    req.flush({ content: [], page: 0, size: 25, totalElements: 0, totalPages: 0, first: true, last: true });
  });

  it('loads a payment detail by id', () => {
    service.getForAdmin('p-1').subscribe();
    const req = http.expectOne('http://api.test/api/admin/payments/p-1');
    expect(req.request.method).toBe('GET');
    req.flush({ payment: {}, events: [] });
  });
});
