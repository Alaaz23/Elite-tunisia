import { TestBed } from '@angular/core/testing';
import { provideRouter } from '@angular/router';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { API_BASE_URL } from '../../core/config/api.config';
import { AdminTaxonomyComponent } from './admin-taxonomy.component';

const emptyPage = { content: [], page: 0, size: 25, totalElements: 0, totalPages: 0, first: true, last: true };

describe('AdminTaxonomyComponent list errors', () => {
  let http: HttpTestingController;

  beforeEach(() => {
    TestBed.configureTestingModule({
      imports: [AdminTaxonomyComponent],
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
    const fixture = TestBed.createComponent(AdminTaxonomyComponent);
    fixture.detectChanges();
    http.expectOne((r) => r.url.includes('/api/admin/categories')).flush({}, { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')?.textContent).toContain('Impossible de charger la liste.');

    fixture.componentInstance['load']();
    http.expectOne((r) => r.url.includes('/api/admin/categories')).flush(emptyPage);
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
  });
});
