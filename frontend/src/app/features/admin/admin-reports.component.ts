import { DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { bookingStatus } from '../../core/services/booking-api.service';
import { ReportApiService, ReportSummary } from '../../core/services/report-api.service';
import { isoDay, reportPeriodError } from './report-period';

@Component({selector:'app-admin-reports', imports:[DecimalPipe], template:`
  <section class="admin-reports"><h1>Rapports et statistiques</h1>
    <form (submit)="$event.preventDefault(); load()">
      <label>Du <input type="date" name="from" [value]="from()" (input)="from.set($any($event.target).value)"></label>
      <label>Au <input type="date" name="to" [value]="to()" (input)="to.set($any($event.target).value)"></label>
      <button type="submit" [disabled]="loading()">Afficher</button>
    </form>
    @if(validationError()){<p class="alert">{{validationError()}}</p>}
    @if(loading()){<p>Chargement…</p>}
    @if(error()){<p class="alert">{{error()}}</p>}
    @if(summary(); as s){
      <h2>Réservations créées : {{s.bookingsCreated}}</h2>
      @if(s.bookingsCreated === 0){<p>Aucune réservation sur la période.</p>}
      @else{<ul>@for(entry of statusEntries(s); track entry[0]){<li>{{label(entry[0])}} : {{entry[1]}}</li>}</ul>}
      <h2>Factures émises</h2>
      @if(s.invoicesIssued.length === 0){<p>Aucune donnée sur la période.</p>}
      <ul>@for(t of s.invoicesIssued; track t.currency){<li>{{t.count}} opération(s) — {{t.amount | number: '1.3-3'}} {{t.currency}}</li>}</ul>
      <h2>Paiements capturés</h2>
      @if(s.paymentsCaptured.length === 0){<p>Aucune donnée sur la période.</p>}
      <ul>@for(t of s.paymentsCaptured; track t.currency){<li>{{t.count}} opération(s) — {{t.amount | number: '1.3-3'}} {{t.currency}}</li>}</ul>
      <h2>Remboursements enregistrés</h2>
      @if(s.refundsIssued.length === 0){<p>Aucune donnée sur la période.</p>}
      <ul>@for(t of s.refundsIssued; track t.currency){<li>{{t.count}} opération(s) — {{t.amount | number: '1.3-3'}} {{t.currency}}</li>}</ul>
    }
  </section>`})
export class AdminReportsComponent implements OnInit {
  private readonly api = inject(ReportApiService);
  private readonly destroyRef = inject(DestroyRef);
  private latestRequest = 0;
  protected readonly from = signal(isoDay(new Date(Date.now() - 30 * 86400000)));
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
      error: () => { if (requestId !== this.latestRequest) return; this.summary.set(null); this.error.set('Impossible de charger les rapports.'); this.loading.set(false); },
    });
  }

  protected statusEntries(s: ReportSummary): [string, number][] {
    return Object.entries(s.bookingsByStatus);
  }

  protected label(status: string): string {
    return bookingStatus(status as Parameters<typeof bookingStatus>[0]) ?? status;
  }
}
