import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { CustomerInvoicesComponent } from './customer-invoices.component';

describe('CustomerInvoicesComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CustomerInvoicesComponent],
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

  it('shows the empty state when no invoice exists', () => {
    const fixture = TestBed.createComponent(CustomerInvoicesComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/invoices')).flush([]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucune facture pour le moment.');
  });

  it('clears the previously loaded invoices and shows an error when a reload fails', () => {
    const fixture = TestBed.createComponent(CustomerInvoicesComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/invoices')).flush([
      { id: 'i-1', reference: 'FAC-001', totalAmount: 120, currency: 'TND', issuedAt: '2026-01-10T10:00:00Z' },
    ]);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('FAC-001');

    fixture.componentInstance['ngOnInit']();
    http.expectOne((r) => r.url.endsWith('/api/invoices')).flush({ message: 'boom' },
      { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.textContent).not.toContain('FAC-001');
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger les factures.');
  });

  it('shows an alert when the PDF download fails', () => {
    const fixture = TestBed.createComponent(CustomerInvoicesComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/invoices')).flush([
      { id: 'i-1', reference: 'FAC-001', totalAmount: 120, currency: 'TND', issuedAt: '2026-01-10T10:00:00Z' },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    http.expectOne((r) => r.url.endsWith('/api/invoices/i-1/pdf')).flush(new Blob(['boom']), { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Téléchargement échoué.');
    expect(fixture.nativeElement.querySelector('[role="status"]')).toBeNull();
  });

  it('shows an alert instead of failing when the PDF response has no body', () => {
    const fixture = TestBed.createComponent(CustomerInvoicesComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/invoices')).flush([
      { id: 'i-1', reference: 'FAC-001', totalAmount: 120, currency: 'TND', issuedAt: '2026-01-10T10:00:00Z' },
    ]);
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('button') as HTMLButtonElement).click();
    http.expectOne((r) => r.url.endsWith('/api/invoices/i-1/pdf')).flush(null, { status: 200, statusText: 'OK' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Téléchargement échoué.');
  });
});
