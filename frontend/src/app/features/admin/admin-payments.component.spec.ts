import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminPaymentsComponent } from './admin-payments.component';

const emptyPage = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true };

describe('AdminPaymentsComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminPaymentsComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('loads the first page without a status filter', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments');
    expect(req.request.params.has('status')).toBe(false);
    req.flush(emptyPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucun paiement trouvé.');
  });

  it('reloads from page 0 with the selected status when the filter changes', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments').flush(emptyPage);

    fixture.componentInstance['setStatus']('CAPTURED');

    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments');
    expect(req.request.params.get('status')).toBe('CAPTURED');
    expect(req.request.params.get('page')).toBe('0');
    req.flush(emptyPage);
  });

  it('links each payment row to its detail page', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    const row = {
      id: 'pay-42', bookingId: null, customerId: 'c-1', amount: 80, currency: 'TND', method: 'CARD',
      status: 'CAPTURED', createdAt: '2025-01-10T10:00:00Z', capturedAt: null, refundedAt: null, refundedAmount: null,
    };
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({ ...emptyPage, content: [row], totalElements: 1, totalPages: 1, last: true });
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a[href="/admin/payments/pay-42"]') as HTMLAnchorElement;
    expect(link?.textContent).toContain('Voir');
  });

  it('shows an error message when loading fails', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance['error']()).toContain('Impossible de charger');
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger');
  });

  it('drops the previous rows when a later filter request fails', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    const row = {
      id: 'pay-7', bookingId: null, customerId: 'c-1', amount: 10, currency: 'TND', method: 'CARD',
      status: 'CAPTURED', createdAt: '2025-01-10T10:00:00Z', capturedAt: null, refundedAt: null, refundedAmount: null,
    };
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({ ...emptyPage, content: [row], totalElements: 1, totalPages: 1, last: true });
    fixture.detectChanges();

    fixture.componentInstance['setStatus']('FAILED');
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/admin/payments/pay-7"]')).toBeNull();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger');
  });

  it('resets pagination state when a later request fails', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({ ...emptyPage, totalElements: 41, totalPages: 3, first: true, last: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Page 1 / 3');

    fixture.componentInstance['load'](1);
    http.expectOne((r) => r.url === 'http://api.test/api/admin/payments')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).toContain('Page 1 / 0');
    expect(fixture.componentInstance['last']()).toBe(true);
  });

  it('ignores a stale response superseded by a newer status filter', () => {
    const fixture = TestBed.createComponent(AdminPaymentsComponent);
    fixture.detectChanges();
    const stale = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments');
    fixture.componentInstance['setStatus']('FAILED');
    const current = http.expectOne((r) => r.url === 'http://api.test/api/admin/payments' && r.params.get('status') === 'FAILED');

    const row = (id: string, status: string) => ({
      id, bookingId: null, customerId: 'c-1', amount: 10, currency: 'TND', method: 'CARD',
      status, createdAt: '2025-01-10T10:00:00Z', capturedAt: null, refundedAt: null, refundedAmount: null,
    });
    current.flush({ ...emptyPage, content: [row('pay-new', 'FAILED')], totalElements: 1, totalPages: 1, last: true });
    stale.flush({ ...emptyPage, content: [row('pay-old', 'CAPTURED')], totalElements: 1, totalPages: 1, last: true });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('a[href="/admin/payments/pay-new"]')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('a[href="/admin/payments/pay-old"]')).toBeNull();
  });
});
