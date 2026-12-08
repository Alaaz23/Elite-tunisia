import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminReportsComponent } from './admin-reports.component';
const summary = { from: '2026-11-01', to: '2026-11-18', bookingsCreated: 3, bookingsByStatus: { PENDING: 3 },
  invoicesIssued: [], paymentsCaptured: [], refundsIssued: [] };

describe('AdminReportsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminReportsComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api.test' }],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the default period on init', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary');
    req.flush({ from: '', to: '', bookingsCreated: 0, bookingsByStatus: {}, invoicesIssued: [], paymentsCaptured: [], refundsIssued: [] });
  });

  it('does not call the API when the period is reversed', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush({ from: '', to: '', bookingsCreated: 0, bookingsByStatus: {}, invoicesIssued: [], paymentsCaptured: [], refundsIssued: [] });

    fixture.componentInstance['from'].set('2024-02-10');
    fixture.componentInstance['to'].set('2024-02-01');
    fixture.componentInstance['load']();
    fixture.detectChanges();

    expect(fixture.componentInstance['validationError']()).toContain('précéder');
    http.expectNone((r) => r.url.includes('/api/admin/reports/summary'));
  });

  it('shows an empty message when the period has no booking', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush({ from: '', to: '', bookingsCreated: 0, bookingsByStatus: {}, invoicesIssued: [], paymentsCaptured: [], refundsIssued: [] });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Aucune réservation sur la période.');
  });

  it('keeps the latest report when an older response arrives last', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent); fixture.detectChanges();
    const oldRequest = http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary'));
    fixture.componentInstance['load']();
    http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary')).flush({ ...summary, bookingsCreated: 7 });
    oldRequest.flush(summary);
    expect(fixture.componentInstance['summary']()?.bookingsCreated).toBe(7);
  });

  it('ignores an older report failure after the current period succeeds', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent); fixture.detectChanges();
    const oldRequest = http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary'));
    fixture.componentInstance['load']();
    http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary')).flush(summary);
    oldRequest.flush({}, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance['summary']()?.bookingsCreated).toBe(3);
    expect(fixture.componentInstance['error']()).toBe('');
  });

  it('invalidates a pending report when the submitted period becomes invalid', () => {
    const fixture = TestBed.createComponent(AdminReportsComponent); fixture.detectChanges();
    const oldRequest = http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary'));
    fixture.componentInstance['from'].set('2026-11-10');
    fixture.componentInstance['to'].set('2026-11-01');
    fixture.componentInstance['load']();
    oldRequest.flush(summary);
    expect(fixture.componentInstance['summary']()).toBeNull();
    expect(fixture.componentInstance['loading']()).toBe(false);
    expect(fixture.componentInstance['validationError']()).toContain('précéder');
  });
});
