import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { PartnerPortalComponent } from './partner-portal.component';

describe('PartnerPortalComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [PartnerPortalComponent],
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

  it('clears previously loaded vehicles and guarantees when a later request fails', () => {
    const fixture = TestBed.createComponent(PartnerPortalComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/partner/me')).flush({
      id: 'p-1', partnerType: 'INDIVIDUAL', name: 'Partenaire Test', email: null, phone: null,
      address: null, city: null, taxIdentifier: null, userId: null, active: true,
    });
    http.expectOne((r) => r.url.endsWith('/api/partner/vehicles')).flush([
      { id: 'v-1', brand: 'Renault', model: 'Clio', plate: 'TU-1' },
    ]);
    http.expectOne((r) => r.url.endsWith('/api/partner/guarantees')).flush({ message: 'boom' },
      { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    const component = fixture.componentInstance as unknown as Record<string, () => unknown>;
    expect(component['vehicles']()).toEqual([]);
    expect(component['guarantees']()).toEqual([]);
    expect(component['partner']()).toBeNull();
    expect(component['error']()).toContain('Impossible de charger');
  });
});
