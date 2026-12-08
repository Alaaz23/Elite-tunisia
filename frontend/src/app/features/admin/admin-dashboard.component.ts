import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { RouterLink } from '@angular/router';
import { bookingStatus } from '../../core/services/booking-api.service';
import { CurrencyTotal, ReportApiService, ReportSummary } from '../../core/services/report-api.service';
import { isoDay, reportPeriodError } from './report-period';

type Preset = 'month' | 'last30' | 'year';

@Component({selector:'app-admin-dashboard', imports:[RouterLink], template:`
  <section class="admin-dashboard"><h1>Vue d’ensemble</h1>
    <div class="presets" role="group" aria-label="Raccourcis de période">
      <button type="button" (click)="applyPreset('month')" [disabled]="loading()">Ce mois</button>
      <button type="button" (click)="applyPreset('last30')" [disabled]="loading()">30 derniers jours</button>
      <button type="button" (click)="applyPreset('year')" [disabled]="loading()">Cette année</button>
    </div>
    <form (submit)="$event.preventDefault(); load()">
      <label>Du <input type="date" name="from" [value]="from()" (input)="from.set($any($event.target).value)"></label>
      <label>Au <input type="date" name="to" [value]="to()" (input)="to.set($any($event.target).value)"></label>
      <button type="submit" [disabled]="loading()">Afficher</button>
    </form>
    @if(validationError()){<p class="alert">{{validationError()}}</p>}
    @if(loading()){<p>Chargement…</p>}
    @if(error()){<p class="alert">{{error()}}</p>}
    @if(summary(); as s){
      <div class="indicators">
        <article><h2>Réservations créées</h2><p>{{s.bookingsCreated}}</p></article>
        <article><h2>Factures émises</h2>{{ totals(s.invoicesIssued) }}</article>
        <article><h2>Paiements capturés</h2>{{ totals(s.paymentsCaptured) }}</article>
        <article><h2>Remboursements enregistrés</h2>{{ totals(s.refundsIssued) }}</article>
      </div>
      <h2>Réservations par statut</h2>
      @if(s.bookingsCreated === 0){<p>Aucune réservation sur la période.</p>}
      <ul class="status-chart">
        @for(entry of statusEntries(s); track entry[0]){
          <li>
            <span class="label">{{ label(entry[0]) }}</span>
            <span class="bar-track"><span class="bar" [style.width.%]="percent(entry[1], s)"></span></span>
            <span class="count">{{entry[1]}}</span>
          </li>
        }
      </ul>
      <p><a routerLink="/admin/reports">Voir les rapports détaillés</a></p>
    }
  </section>`})
export class AdminDashboardComponent implements OnInit {
  private readonly api = inject(ReportApiService);
  private readonly destroyRef = inject(DestroyRef);
  private latestRequest = 0;
  protected readonly from = signal(isoDay(startOfMonth(new Date())));
  protected readonly to = signal(isoDay(new Date()));
  protected readonly summary = signal<ReportSummary | null>(null);
  protected readonly loading = signal(false);
  protected readonly error = signal('');
  protected readonly validationError = signal('');

  ngOnInit(): void {
    this.load();
  }

  protected load(): void {
    const requestId = ++this.latestRequest;
    const from = this.from(); const to = this.to();
    const periodError = reportPeriodError(from, to);
    this.summary.set(null);
    this.error.set('');
    if (periodError) { this.validationError.set(periodError); this.loading.set(false); return; }
    this.validationError.set('');
    this.loading.set(true);
    this.api.summary(from, to).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next: (res) => { if (requestId !== this.latestRequest) return; this.summary.set(res); this.error.set(''); this.loading.set(false); },
      error: () => { if (requestId !== this.latestRequest) return; this.summary.set(null); this.error.set('Impossible de charger les indicateurs.'); this.loading.set(false); },
    });
  }

  protected applyPreset(preset: Preset): void {
    const today = new Date();
    const start = preset === 'month' ? new Date(today.getFullYear(), today.getMonth(), 1)
      : preset === 'year' ? new Date(today.getFullYear(), 0, 1)
      : new Date(today.getTime() - 29 * 86400000);
    this.from.set(isoDay(start));
    this.to.set(isoDay(today));
    this.load();
  }

  protected statusEntries(s: ReportSummary): [string, number][] {
    return Object.entries(s.bookingsByStatus);
  }

  protected label(status: string): string {
    return bookingStatus(status as Parameters<typeof bookingStatus>[0]) ?? status;
  }

  protected percent(count: number, s: ReportSummary): number {
    const max = Math.max(0, ...Object.values(s.bookingsByStatus));
    return max === 0 ? 0 : Math.round((count / max) * 100);
  }

  protected totals(items: CurrencyTotal[]): string {
    if (items.length === 0) return 'Aucune donnée sur la période.';
    return items.map((t) => `${t.count} opération(s) — ${t.amount.toFixed(3)} ${t.currency}`).join(' ; ');
  }
}

function startOfMonth(date: Date): Date {
  return new Date(date.getFullYear(), date.getMonth(), 1);
}
