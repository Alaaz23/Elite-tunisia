import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminServicesComponent } from './admin-services.component';

const emptyPage = { content: [], page: 0, size: 25, totalElements: 0, totalPages: 0, first: true, last: true };

describe('AdminServicesComponent list errors', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminServicesComponent],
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

  it('clears a previous list error after a successful reload', () => {
    const fixture = TestBed.createComponent(AdminServicesComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.endsWith('/api/admin/services')).flush({ detail: 'boom' }, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('boom');

    fixture.componentInstance['load'](0);
    http.expectOne((r) => r.url.endsWith('/api/admin/services')).flush(emptyPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
