import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { AdminPaymentDetail, PaymentApiService } from '../../core/services/payment-api.service';

@Component({selector:'app-admin-payment-detail', imports:[DatePipe, DecimalPipe, RouterLink], template:`
  <section class="admin-payment-detail"><h1>Paiement</h1>
    <a routerLink="/admin/payments">Retour aux paiements</a>
    @if(loading()){<p>Chargement…</p>}
    @if(error()){<p class="alert">{{error()}}</p>}
    @if(detail(); as d){
      <dl>
        <dt>Statut</dt><dd>{{d.payment.status}}</dd>
        <dt>Montant</dt><dd>{{d.payment.amount | number: '1.3-3'}} {{d.payment.currency}}</dd>
        <dt>Méthode</dt><dd>{{d.payment.method}}</dd>
        <dt>Créé le</dt><dd>{{d.payment.createdAt | date: 'dd/MM/yyyy HH:mm'}}</dd>
        <dt>Capturé le</dt><dd>{{d.payment.capturedAt ? (d.payment.capturedAt | date: 'dd/MM/yyyy HH:mm') : '—'}}</dd>
        <dt>Remboursé</dt><dd>{{d.payment.refundedAmount ?? 0 | number: '1.3-3'}} {{d.payment.currency}}</dd>
      </dl>
      <h2>Historique</h2>
      @if(d.events.length === 0){<p>Aucun événement.</p>}
      <ul>@for(e of d.events; track $index){<li>{{e.createdAt | date: 'dd/MM/yyyy HH:mm'}} — {{e.action}} {{e.message}}</li>}</ul>
    }
  </section>`})
export class AdminPaymentDetailComponent implements OnInit {
  private readonly api = inject(PaymentApiService);
  private readonly route = inject(ActivatedRoute);
  private readonly destroyRef = inject(DestroyRef);
  private latestRequest = 0;
  protected readonly detail = signal<AdminPaymentDetail | null>(null);
  protected readonly loading = signal(true);
  protected readonly error = signal('');

  ngOnInit(): void {
    this.route.paramMap.pipe(takeUntilDestroyed(this.destroyRef)).subscribe((params) => {
      const requestId = ++this.latestRequest;
      const id = params.get('id');
      this.detail.set(null);
      this.error.set('');
      this.loading.set(true);
      if (!id) {
        this.error.set('Identifiant de paiement absent.');
        this.loading.set(false);
        return;
      }
      this.api.getForAdmin(id).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
        next: (res) => {
          if (requestId !== this.latestRequest) return;
          this.detail.set(res); this.loading.set(false);
        },
        error: (e) => {
          if (requestId !== this.latestRequest) return;
          this.error.set(e?.status === 404 ? 'Paiement introuvable.' : 'Impossible de charger le paiement.');
          this.loading.set(false);
        },
      });
    });
  }
}
