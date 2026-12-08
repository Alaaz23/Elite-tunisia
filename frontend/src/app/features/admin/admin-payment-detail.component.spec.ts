import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminPaymentDetailComponent } from './admin-payment-detail.component';

const PAYMENT_ID = '11111111-2222-3333-4444-555555555555';
const detail = {
  payment: {
    id: PAYMENT_ID, bookingId: null, customerId: null, amount: 120, currency: 'TND', method: 'CARD',
    status: 'CAPTURED', createdAt: '2025-01-10T10:00:00Z', capturedAt: '2025-01-10T10:01:00Z',
    refundedAt: null, refundedAmount: 0,
  },
  events: [],
};

describe('AdminPaymentDetailComponent', () => {
  let http: HttpTestingController;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  function setup(id = PAYMENT_ID) {
    params = new BehaviorSubject(convertToParamMap({ id }));
    TestBed.configureTestingModule({
      imports: [AdminPaymentDetailComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
        { provide: ActivatedRoute, useValue: { paramMap: params } },
      ],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminPaymentDetailComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('shows a loading state and then the payment details', () => {
    const fixture = setup();
    expect(fixture.nativeElement.textContent).toContain('Chargement');
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`).flush(detail);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('CAPTURED');
    expect(fixture.nativeElement.textContent).toContain('Aucun événement.');
    expect(fixture.nativeElement.textContent).not.toContain('Chargement');
  });

  it('shows a not-found message on 404', () => {
    const fixture = setup();
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`)
      .flush({ code: 'PAYMENT_NOT_FOUND' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Paiement introuvable.');
    expect(fixture.nativeElement.textContent).not.toContain('Montant');
  });

  it('loads a changed route and ignores an older payment response', () => {
    const fixture = setup();
    const oldRequest = http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`);
    params.next(convertToParamMap({ id: 'payment-2' }));
    http.expectOne('http://api.test/api/admin/payments/payment-2').flush({
      ...detail, payment: { ...detail.payment, id: 'payment-2', status: 'UNKNOWN' },
    });
    oldRequest.flush(detail);
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('UNKNOWN');
    expect(fixture.nativeElement.textContent).not.toContain('CAPTURED');
  });

  it('clears the previous detail on navigation and ignores its late failure', () => {
    const fixture = setup();
    const oldRequest = http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`);
    params.next(convertToParamMap({ id: 'payment-2' }));
    http.expectOne('http://api.test/api/admin/payments/payment-2').flush({
      ...detail, payment: { ...detail.payment, id: 'payment-2', status: 'PENDING' },
    });
    oldRequest.flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('PENDING');
    expect(fixture.nativeElement.textContent).not.toContain('Paiement introuvable.');
    params.next(convertToParamMap({}));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Identifiant de paiement absent.');
    expect(fixture.nativeElement.textContent).not.toContain('Montant');
  });

  it('shows a generic error message on other failures', () => {
    const fixture = setup();
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`)
      .flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Impossible de charger le paiement.');
  });

  it('shows refunded amount and events when present', () => {
    const fixture = setup();
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`).flush({
      ...detail,
      payment: { ...detail.payment, status: 'PARTIALLY_REFUNDED', refundedAmount: 12.5, refundedAt: '2025-01-11T09:00:00Z' },
      events: [{ action: 'REFUND_RECORDED', message: 'Remboursement partiel', createdAt: '2025-01-11T09:00:00Z' }],
    });
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('12.500 TND');
    expect(text).toContain('REFUND_RECORDED');
    expect(text).toContain('Remboursement partiel');
    expect(text).not.toContain('Aucun événement.');
  });

  it('displays a dash for a missing capture date and zero for a missing refund amount', () => {
    const fixture = setup();
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`).flush({
      ...detail,
      payment: { ...detail.payment, status: 'PENDING', capturedAt: null, refundedAmount: null },
    });
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Capturé le');
    expect(text).toContain('—');
    expect(text).toContain('0.000 TND');
  });

  it('offers a link back to the payments list', () => {
    const fixture = setup();
    http.expectOne(`http://api.test/api/admin/payments/${PAYMENT_ID}`).flush(detail);
    fixture.detectChanges();
    const back = fixture.nativeElement.querySelector('a[href="/admin/payments"]') as HTMLAnchorElement;
    expect(back?.textContent).toContain('Retour aux paiements');
  });
});
