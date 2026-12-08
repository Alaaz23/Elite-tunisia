import { ChangeDetectionStrategy, Component, DestroyRef, inject, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { CatalogueService, ServiceCatalogueApiService } from '../../core/services/service-catalogue-api.service';

@Component({
  selector: 'app-public-services',
  changeDetection: ChangeDetectionStrategy.OnPush,
  template: `
    <section class="public-services" aria-labelledby="services-title">
      <p class="eyebrow">ELITE TUNISIA <span> / </span> SERVICES</p>
      <h1 id="services-title">Services complémentaires</h1>

      @if (loading()) {
        <p class="state" role="status">Chargement des services…</p>
      } @else if (error()) {
        <p class="state state-error" role="alert">Les services sont indisponibles pour le moment. Réessayez plus tard.</p>
      } @else if (services().length === 0) {
        <p class="state" role="status">Aucun service complémentaire n'est proposé pour le moment.</p>
      } @else {
        <ul class="service-list">
          @for (service of services(); track service.id) {
            <li class="service-item">
              <h2>{{ service.name }}</h2>
              @if (service.description) {
                <p>{{ service.description }}</p>
              }
              <p class="price">{{ service.price }} {{ service.currency }}</p>
            </li>
          }
        </ul>
      }
    </section>
  `,
  styles: `
    .public-services { max-width: 850px; margin: 0 auto; padding: clamp(3rem, 8vw, 6rem) 1.5rem; }
    .eyebrow { color: var(--color-olive); font-size: .72rem; font-weight: 700; letter-spacing: .12em; }
    .eyebrow span { margin: 0 .5rem; color: var(--color-metal); }
    h1 { margin: 1rem 0 2rem; font: 600 clamp(2.2rem, 6vw, 4rem)/1.05 var(--font-display); }
    .state { padding: 1rem 1.2rem; border: 1px solid var(--color-line); background: var(--color-paper); color: var(--color-muted); }
    .state-error { color: var(--color-ink); }
    .service-list { display: grid; gap: 1rem; padding: 0; list-style: none; }
    .service-item { padding: 1.2rem; border: 1px solid var(--color-line); background: var(--color-paper); }
    .service-item h2 { margin: 0 0 .4rem; font-size: 1.2rem; }
    .service-item p { margin: .3rem 0; color: var(--color-muted); }
    .price { color: var(--color-ink); font-weight: 600; }
  `,
})
export class PublicServicesComponent {
  private readonly api = inject(ServiceCatalogueApiService);
  private readonly destroyRef = inject(DestroyRef);

  protected readonly services = signal<CatalogueService[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal(false);

  constructor() {
    this.api.listPublic().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (services) => {
        this.services.set(services);
        this.loading.set(false);
      },
      error: () => {
        this.error.set(true);
        this.loading.set(false);
      },
    });
  }
}
