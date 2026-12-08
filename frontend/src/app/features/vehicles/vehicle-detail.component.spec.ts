import { provideHttpClient, withInterceptors } from '@angular/common/http';
import { provideHttpClientTesting, HttpTestingController } from '@angular/common/http/testing';
import { TestBed } from '@angular/core/testing';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { BehaviorSubject } from 'rxjs';
import { errorInterceptor } from '../../core/interceptors/error.interceptor';
import { VehicleDetailComponent } from './vehicle-detail.component';

describe('VehicleDetailComponent', () => {
  let http: HttpTestingController;
  let params: BehaviorSubject<ReturnType<typeof convertToParamMap>>;

  beforeEach(async () => {
    params = new BehaviorSubject(convertToParamMap({ id: 'vehicle-1' }));
    await TestBed.configureTestingModule({
      imports: [VehicleDetailComponent],
      providers: [
        provideHttpClient(withInterceptors([errorInterceptor])),
        provideHttpClientTesting(),
        provideRouter([]),
        { provide: ActivatedRoute, useValue: { paramMap: params } },
      ],
    }).compileComponents();
    http = TestBed.inject(HttpTestingController);
  });


  it('shows the published rates and does not present the catalogue status as a date guarantee', () => {
    const fixture = TestBed.createComponent(VehicleDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/vehicles/vehicle-1').flush(vehicle());
    fixture.detectChanges();

    const text = (fixture.nativeElement as HTMLElement).textContent ?? '';
    expect(text).toContain('Aster');
    expect(text).toContain('Touring');
    expect(text).toContain('Ouvert à la réservation');
    expect(text).not.toContain('Disponible');
    expect(text).toContain('À la journée');
    expect(text).toContain('À la semaine');
  });

  it('shows the backend detail when the vehicle cannot be loaded', () => {
    const fixture = TestBed.createComponent(VehicleDetailComponent);
    fixture.detectChanges();
    http.expectOne('/api/vehicles/vehicle-1').flush({ detail: 'Véhicule introuvable.' }, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();

    const alert = (fixture.nativeElement as HTMLElement).querySelector('[role="alert"]');
    expect(alert?.textContent).toContain('Véhicule introuvable.');
  });

  it('does not replace the selected vehicle with an older route response', () => {
    const fixture = TestBed.createComponent(VehicleDetailComponent);
    fixture.detectChanges();
    const oldRequest = http.expectOne('/api/vehicles/vehicle-1');
    params.next(convertToParamMap({ id: 'vehicle-2' }));
    http.expectOne('/api/vehicles/vehicle-2').flush({ ...vehicle(), id: 'vehicle-2', model: 'Current' });
    oldRequest.flush(vehicle());
    fixture.detectChanges();
    const text = fixture.nativeElement.textContent;
    expect(text).toContain('Current');
    expect(text).not.toContain('Touring');
  });

  it('ignores an older failure and removes the vehicle when the route has no id', () => {
    const fixture = TestBed.createComponent(VehicleDetailComponent);
    fixture.detectChanges();
    const oldRequest = http.expectOne('/api/vehicles/vehicle-1');
    params.next(convertToParamMap({ id: 'vehicle-2' }));
    http.expectOne('/api/vehicles/vehicle-2').flush({ ...vehicle(), id: 'vehicle-2', model: 'Current' });
    oldRequest.flush({}, { status: 404, statusText: 'Not Found' });
    fixture.detectChanges();
    expect(fixture.nativeElement.querySelector('[role="alert"]')).toBeNull();
    params.next(convertToParamMap({}));
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Identifiant de véhicule absent.');
    expect(fixture.nativeElement.textContent).not.toContain('Current');
  });
});

function vehicle() {
  return {
    id: 'vehicle-1', brand: { id: 'brand-1', name: 'Aster', slug: 'aster', description: '', logoUrl: null, active: true },
    model: 'Touring', year: 2025, category: { id: 'category-1', name: 'Berline', slug: 'berline', description: '', active: true },
    description: 'Un véhicule de test.', pricePerDay: 80, pricePerWeek: 500, priceWithDriver: null, currency: 'TND',
    passengers: 5, doors: 4, transmission: 'AUTOMATIC' as const, fuel: 'HYBRID' as const, withDriverAvailable: false,
    status: 'AVAILABLE' as const, images: [], features: [],
  };
}
