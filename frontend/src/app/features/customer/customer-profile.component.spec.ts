import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { CustomerProfileComponent } from './customer-profile.component';

describe('CustomerProfileComponent', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [CustomerProfileComponent],
      providers: [
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: API_BASE_URL, useValue: 'http://api.test' },
      ],
    });
    http = TestBed.inject(HttpTestingController);
  });

  afterEach(() => http.verify());

  it('hides the editable form and shows an error when the profile fails to load', () => {
    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/customer/profile')).flush({ message: 'boom' },
      { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).toBeNull();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
  });

  it('shows the form once the profile is loaded', () => {
    const fixture = TestBed.createComponent(CustomerProfileComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/customer/profile')).flush({
      id: 'c-1', firstName: 'Ali', lastName: 'Ben', email: 'ali@example.tn', phone: '+21620000000', roles: [], status: 'ACTIVE',
    });
    fixture.detectChanges();

    expect(fixture.nativeElement.querySelector('form')).not.toBeNull();
    expect((fixture.nativeElement.querySelector('#profile-first') as HTMLInputElement).value).toBe('Ali');
  });
});
