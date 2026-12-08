import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminVehiclesComponent } from './admin-vehicles.component';

const emptyPage = { content: [], page: 0, size: 25, totalElements: 0, totalPages: 0, first: true, last: true };

describe('AdminVehiclesComponent list errors', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminVehiclesComponent],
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

  function flushReferenceData() {
    http.match((r) => r.url.includes('/brands')).forEach((r) => r.flush(emptyPage));
    http.match((r) => r.url.includes('/categories')).forEach((r) => r.flush(emptyPage));
  }

  it('clears a previous list error after a successful reload', () => {
    const fixture = TestBed.createComponent(AdminVehiclesComponent);
    fixture.detectChanges();
    flushReferenceData();
    http.expectOne((r) => r.url.includes('/vehicles')).flush({ detail: 'boom' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('boom');

    fixture.componentInstance['changePage'](0);
    http.expectOne((r) => r.url.includes('/vehicles')).flush(emptyPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });

  it('keeps a reference-data error visible when the vehicle list reloads successfully', () => {
    const fixture = TestBed.createComponent(AdminVehiclesComponent);
    fixture.detectChanges();
    http.match((r) => r.url.includes('/brands')).forEach((r) => r.flush({}, { status: 500, statusText: 'Server Error' }));
    http.match((r) => r.url.includes('/categories')).forEach((r) => r.flush(emptyPage));
    http.expectOne((r) => r.url.includes('/vehicles')).flush(emptyPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger les marques.');
  });
});
