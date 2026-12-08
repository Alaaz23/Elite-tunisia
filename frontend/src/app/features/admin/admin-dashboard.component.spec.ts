import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminDashboardComponent } from './admin-dashboard.component';

const summary = {
  from: '2026-11-01', to: '2026-11-18', bookingsCreated: 3,
  bookingsByStatus: { PENDING: 2, CONFIRMED: 1 },
  invoicesIssued: [{ currency: 'TND', count: 1, amount: 450 }],
  paymentsCaptured: [],
  refundsIssued: [],
};

describe('AdminDashboardComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminDashboardComponent],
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

  it('requests the current month to today on init and renders real indicators', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary');
    const from = req.request.params.get('from') ?? '';
    expect(from.endsWith('-01')).toBe(true);
    req.flush(summary);
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Réservations créées');
    expect(text).toContain('En attente');
    expect(text).toContain('Confirmée');
    expect(text).toContain('1 opération(s) — 450.000 TND');
    expect(text).toContain('Aucune donnée sur la période.');
  });

  it('applies the "last 30 days" preset and requests that range', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush(summary);
    fixture.detectChanges();
    const preset = [...fixture.nativeElement.querySelectorAll('button')]
      .find((b: HTMLButtonElement) => b.textContent?.includes('30 derniers jours')) as HTMLButtonElement;
    preset.click();
    const req = http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary');
    const days = (Date.parse(req.request.params.get('to') ?? '') - Date.parse(req.request.params.get('from') ?? '')) / 86400000;
    expect(days).toBe(29);
    req.flush(summary);
  });

  it('shows the empty-period message when no booking was created', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary')
      .flush({ ...summary, bookingsCreated: 0, bookingsByStatus: {} });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucune réservation sur la période.');
  });

  it('shows an error message when the summary request fails', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger les indicateurs.');
  });

  it('hides the previous summary when a later request fails', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush(summary);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Réservations créées');

    fixture.componentInstance['load']();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary')
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const text: string = fixture.nativeElement.textContent;
    expect(text).toContain('Impossible de charger les indicateurs.');
    expect(text).not.toContain('Réservations créées');
  });

  it('links to the detailed reports page', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush(summary);
    fixture.detectChanges();
    const link = fixture.nativeElement.querySelector('a[href="/admin/reports"]') as HTMLAnchorElement;
    expect(link?.textContent).toContain('Voir les rapports détaillés');
  });

  it('does not call the API when the period is reversed', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url === 'http://api.test/api/admin/reports/summary').flush(summary);

    fixture.componentInstance['from'].set('2026-11-10');
    fixture.componentInstance['to'].set('2026-11-01');
    fixture.componentInstance['load']();
    fixture.detectChanges();

    expect(fixture.componentInstance['validationError']()).toContain('précéder');
    http.expectNone((r) => r.url.includes('/api/admin/reports/summary'));
  });

  it('keeps the latest period when an older response arrives last', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent); fixture.detectChanges();
    const oldRequest = http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary'));
    fixture.componentInstance['load']();
    http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary')).flush({ ...summary, bookingsCreated: 7 });
    oldRequest.flush(summary);
    expect(fixture.componentInstance['summary']()?.bookingsCreated).toBe(7);
  });

  it('ignores a previous period failure after the current period succeeds', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent); fixture.detectChanges();
    const oldRequest = http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary'));
    fixture.componentInstance['load']();
    http.expectOne((r) => r.url.endsWith('/api/admin/reports/summary')).flush(summary);
    oldRequest.flush({}, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance['summary']()?.bookingsCreated).toBe(3);
    expect(fixture.componentInstance['error']()).toBe('');
  });

  it('invalidates a pending response when the submitted period becomes invalid', () => {
    const fixture = TestBed.createComponent(AdminDashboardComponent); fixture.detectChanges();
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
