import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../config/api.config';
import { ReportApiService } from './report-api.service';

describe('ReportApiService', () => {
  let service: ReportApiService;
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api.test' }],
    });
    service = TestBed.inject(ReportApiService);
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('requests the summary for the given period', () => {
    service.summary('2024-01-01', '2024-01-31').subscribe();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary');
    expect(req.request.method).toBe('GET');
    expect(req.request.params.get('from')).toBe('2024-01-01');
    expect(req.request.params.get('to')).toBe('2024-01-31');
    req.flush({ from: '2024-01-01', to: '2024-01-31', bookingsCreated: 0, bookingsByStatus: {}, invoicesIssued: [], paymentsCaptured: [], refundsIssued: [] });
  });
});
