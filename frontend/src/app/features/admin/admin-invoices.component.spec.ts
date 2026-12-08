import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminInvoicesComponent } from './admin-invoices.component';

const INVOICE_ID = 'inv-1';
const page = (content: unknown[] = []) => ({ content, page: 0, size: 25, totalElements: content.length, totalPages: 1, first: true, last: true });
const summary = { id: INVOICE_ID, reference: 'INV-20260101-000001', totalAmount: 120, currency: 'TND', status: 'ISSUED', issuedAt: '2026-01-01T10:00:00Z' };
const detail = {
  ...summary, dueAt: null,
  lines: [{ id: 'l1', type: 'RENTAL', description: 'Location 1 jour', quantity: 1, unitPrice: 120, amount: 120, position: 0, metadata: {} }],
};

describe('AdminInvoicesComponent', () => {
  let http: HttpTestingController;

  function setup() {
    TestBed.configureTestingModule({
      imports: [AdminInvoicesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api.test' }],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminInvoicesComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('shows the date and status of each invoice from the real API', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('INV-20260101-000001');
    expect(text).toContain('ISSUED');
    expect(text).not.toContain('Aucune facture.');
  });

  it('shows an empty state when there are no invoices', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page());
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Aucune facture.');
  });

  it('shows an error when the list cannot be loaded', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger les factures.');
  });

  it('loads the detail with lines and history when an invoice is selected', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('tbody button') as HTMLButtonElement).click();
    http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}`).flush(detail);
    http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}/events`).flush([
      { id: 'e1', action: 'CREATED', message: 'Invoice created', createdAt: '2026-01-01T10:00:00Z' },
    ]);
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Location 1 jour');
    expect(text).toContain('CREATED : Invoice created');
    expect(text).toContain('Échéance : —');
  });

  it('keeps the latest selected invoice when an older detail arrives last', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.componentInstance['select'](INVOICE_ID);
    const oldDetail = http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}`);
    const oldEvents = http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}/events`);
    fixture.componentInstance['select']('inv-2');
    http.expectOne('http://api.test/api/admin/invoices/inv-2').flush({ ...detail, id: 'inv-2', reference: 'FAC-002' });
    http.expectOne('http://api.test/api/admin/invoices/inv-2/events').flush([]);
    oldDetail.flush(detail);
    oldEvents.flush([{ id: 'old', action: 'OLD', message: 'Old invoice', createdAt: summary.issuedAt }]);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.invoice-detail')?.textContent).toContain('FAC-002');
    expect(fixture.nativeElement.querySelector('.invoice-detail')?.textContent).not.toContain('Old invoice');
  });

  it('ignores the failure of a previously selected invoice', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.componentInstance['select'](INVOICE_ID);
    const oldDetail = http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}`);
    const oldEvents = http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}/events`);
    fixture.componentInstance['select']('inv-2');
    http.expectOne('http://api.test/api/admin/invoices/inv-2').flush({ ...detail, id: 'inv-2', reference: 'FAC-002' });
    http.expectOne('http://api.test/api/admin/invoices/inv-2/events').flush([]);
    oldDetail.flush({}, { status: 500, statusText: 'Server Error' });
    expect(oldEvents.cancelled).toBe(true);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.invoice-detail')?.textContent).toContain('FAC-002');
    expect(fixture.nativeElement.textContent).not.toContain('Impossible de charger le détail');
  });

  it('keeps the latest page and resets pagination when its reload fails', () => {
    const fixture = setup();
    const oldPage = http.expectOne('http://api.test/api/admin/invoices?page=0&size=25');
    fixture.componentInstance['load'](1);
    http.expectOne('http://api.test/api/admin/invoices?page=1&size=25').flush({
      ...page([{ ...summary, reference: 'FAC-002' }]), page: 1, totalPages: 3, first: false, last: false,
    });
    oldPage.flush(page([summary]));
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody')?.textContent).toContain('FAC-002');
    expect(fixture.nativeElement.textContent).toContain('Page 2 / 3');
    fixture.componentInstance['load'](2);
    http.expectOne('http://api.test/api/admin/invoices?page=2&size=25').flush({}, { status: 500, statusText: 'Server Error' });
    expect(fixture.componentInstance['page']()).toBe(0);
    expect(fixture.componentInstance['totalPages']()).toBe(0);
    expect(fixture.componentInstance['first']()).toBe(true);
    expect(fixture.componentInstance['last']()).toBe(true);
  });

  it('shows an error when the detail cannot be loaded', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.detectChanges();
    (fixture.nativeElement.querySelector('tbody button') as HTMLButtonElement).click();
    http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}`).flush({}, { status: 404, statusText: 'Not Found' });
    http.match(`http://api.test/api/admin/invoices/${INVOICE_ID}/events`).forEach((r) => { if (!r.cancelled) r.flush([]); });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger le détail de la facture.');
  });

  it('shows an alert when the PDF download fails', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('tbody button')[1] as HTMLButtonElement).click();
    http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}/pdf`).flush(new Blob(['boom']), { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert')?.textContent).toContain('Téléchargement échoué.');
  });

  it('shows an alert instead of failing when the PDF response has no body', () => {
    const fixture = setup();
    http.expectOne('http://api.test/api/admin/invoices?page=0&size=25').flush(page([summary]));
    fixture.detectChanges();
    (fixture.nativeElement.querySelectorAll('tbody button')[1] as HTMLButtonElement).click();
    http.expectOne(`http://api.test/api/admin/invoices/${INVOICE_ID}/pdf`).flush(null, { status: 200, statusText: 'OK' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('.alert')?.textContent).toContain('Téléchargement échoué.');
  });
});
