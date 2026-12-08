import { TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminCustomersComponent } from './admin-customers.component';

const customer = {
  id: 'customer-1', firstName: 'Alice', lastName: 'Test', email: 'alice@example.test',
  phone: '12345678', customerLevel: 'STANDARD', enabled: true, createdAt: '2026-01-01T00:00:00Z',
};
const page = { content: [customer], number: 0, totalElements: 30, totalPages: 2 };

describe('AdminCustomersComponent', () => {
  let http: HttpTestingController;

  function setup() {
    TestBed.configureTestingModule({
      imports: [AdminCustomersComponent],
      providers: [provideHttpClient(), provideHttpClientTesting(), { provide: API_BASE_URL, useValue: 'http://api.test' }],
    });
    http = TestBed.inject(HttpTestingController);
    const fixture = TestBed.createComponent(AdminCustomersComponent);
    fixture.detectChanges();
    return fixture;
  }

  afterEach(() => http.verify());

  it('does not replace the current search with an older response', () => {
    const fixture = setup();
    const oldRequest = http.expectOne((request) => request.url.endsWith('/api/admin/customers'));
    fixture.componentInstance['form'].controls.search.setValue('Alice');
    fixture.componentInstance['search']();
    http.expectOne((request) => request.params.get('search') === 'Alice').flush(page);
    oldRequest.flush({ ...page, content: [{ ...customer, firstName: 'Old' }] });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('tbody')?.textContent).toContain('Alice');
    expect(fixture.nativeElement.querySelector('tbody')?.textContent).not.toContain('Old');
  });

  it('resets counts on the current failure and ignores an older failure', () => {
    const fixture = setup();
    const oldRequest = http.expectOne((request) => request.url.endsWith('/api/admin/customers'));
    fixture.componentInstance['search']();
    http.expectOne((request) => request.url.endsWith('/api/admin/customers')).flush(page);
    oldRequest.flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    expect(fixture.componentInstance['total']()).toBe(30);
    fixture.componentInstance['search']();
    http.expectOne((request) => request.url.endsWith('/api/admin/customers')).flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.componentInstance['total']()).toBe(0);
    expect(fixture.componentInstance['totalPages']()).toBe(0);
    expect(fixture.componentInstance['page']()).toBe(0);
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger les clients.');
    expect(fixture.nativeElement.querySelector('tbody')).toBeNull();
  });
});
