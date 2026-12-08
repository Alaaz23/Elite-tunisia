import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminPartnersComponent } from './admin-partners.component';

const emptyPage = { content: [], page: 0, size: 20, totalElements: 0, totalPages: 0, first: true, last: true };

describe('AdminPartnersComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminPartnersComponent],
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

  it('drops the previous partners when a later page request fails', () => {
    const fixture = TestBed.createComponent(AdminPartnersComponent);
    fixture.detectChanges();
    const partner = {
      id: 'partner-1', partnerType: 'INDIVIDUAL', name: 'Partenaire Test', email: null, phone: null,
      address: null, city: null, taxIdentifier: null, userId: null, active: true,
    };
    http.expectOne((r) => r.url.includes('/api/admin/partners') && r.params.get('page') === '0')
      .flush({ ...emptyPage, content: [partner], totalElements: 1, totalPages: 2, last: false });
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Partenaire Test');

    fixture.componentInstance['load'](1);
    http.expectOne((r) => r.url.includes('/api/admin/partners') && r.params.get('page') === '1')
      .flush({ message: 'boom' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.componentInstance['partners']()).toEqual([]);
    expect(fixture.nativeElement.textContent).not.toContain('Partenaire Test');
    expect(fixture.componentInstance['error']()).toContain('Impossible de charger');
  });
});
