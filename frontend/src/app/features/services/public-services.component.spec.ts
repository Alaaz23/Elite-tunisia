import { provideHttpClient } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { ComponentFixture, TestBed } from '@angular/core/testing';
import { PublicServicesComponent } from './public-services.component';

describe('PublicServicesComponent', () => {
  let fixture: ComponentFixture<PublicServicesComponent>;
  let http: HttpTestingController;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicServicesComponent],
      providers: [provideHttpClient(), provideHttpClientTesting()],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
    fixture = TestBed.createComponent(PublicServicesComponent);
  });

  afterEach(() => http.verify());

  const text = () => (fixture.nativeElement as HTMLElement).textContent ?? '';

  it('shows a loading state until the public catalogue answers', () => {
    fixture.detectChanges();
    expect(text()).toContain('Chargement des services');
    http.expectOne('/api/services').flush([]);
  });

  it('lists only the services returned by the public endpoint', () => {
    fixture.detectChanges();
    http.expectOne('/api/services').flush([
      { id: '1', name: 'Siège enfant', description: 'Homologué', price: 12.5, currency: 'TND', active: true },
    ]);
    fixture.detectChanges();
    expect(text()).toContain('Siège enfant');
    expect(text()).toContain('12.5 TND');
  });

  it('shows an empty state when no service is active', () => {
    fixture.detectChanges();
    http.expectOne('/api/services').flush([]);
    fixture.detectChanges();
    expect(text()).toContain("Aucun service complémentaire n'est proposé");
    expect(fixture.nativeElement.querySelector('.service-list')).toBeNull();
  });

  it('shows an error state when the API fails', () => {
    fixture.detectChanges();
    http.expectOne('/api/services').flush('boom', { status: 500, statusText: 'Server Error' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).not.toBeNull();
    expect(text()).not.toContain('Chargement des services');
  });
});
