import { DatePipe, DecimalPipe } from '@angular/common';
import { Component, inject, OnInit, signal } from '@angular/core';
import { RouterLink } from '@angular/router';
import { AdminPaymentPage, AdminPaymentView, PaymentApiService } from '../../core/services/payment-api.service';

const STATUSES = ['PENDING', 'AUTHORIZED', 'CAPTURED', 'FAILED', 'REFUNDED', 'CANCELLED', 'UNKNOWN', 'MANUAL_REVIEW'];

@Component({selector:'app-admin-payments', imports:[DatePipe, DecimalPipe, RouterLink], template:`
  <section class="admin-payments"><h1>Paiements (lecture seule)</h1>
    <label>Statut
      <select (change)="setStatus($any($event.target).value)">
        <option value="">Tous</option>
        @for(s of statuses; track s){<option [value]="s" [selected]="s === status()">{{s}}</option>}
      </select>
    </label>
    @if(loading()){<p>Chargement…</p>}
    @if(error()){<p class="alert">{{error()}}</p>}
    @if(!loading() && !error() && payments().length === 0){<p>Aucun paiement trouvé.</p>}
    <table>
      <thead><tr><th>Date</th><th>Montant</th><th>Devise</th><th>Statut</th><th>Méthode</th><th>Détail</th></tr></thead>
      <tbody>@for(p of payments(); track p.id){<tr>
        <td>{{p.createdAt | date: 'dd/MM/yyyy HH:mm'}}</td>
        <td>{{p.amount | number: '1.3-3'}}</td>
        <td>{{p.currency}}</td>
        <td>{{p.status}}</td>
        <td>{{p.method}}</td>
        <td><a [routerLink]="['/admin/payments', p.id]">Voir</a></td>
      </tr>}</tbody>
    </table>
    <nav><button [disabled]="first()" (click)="load(page()-1)">Précédent</button> <span>Page {{page()+1}} / {{totalPages()}}</span> <button [disabled]="last()" (click)="load(page()+1)">Suivant</button></nav>
  </section>`})
export class AdminPaymentsComponent implements OnInit {
  private readonly api = inject(PaymentApiService);
  protected readonly statuses = STATUSES;
  protected readonly status = signal('');
  protected readonly payments = signal<AdminPaymentView[]>([]);
  protected readonly loading = signal(true);
  protected readonly error = signal('');
  protected readonly page = signal(0);
  protected readonly totalPages = signal(0);
  protected readonly first = signal(true);
  protected readonly last = signal(true);
  private latestRequest = 0;

  ngOnInit(): void {
    this.load(0);
  }

  protected setStatus(value: string): void {
    this.status.set(value);
    this.load(0);
  }

  protected load(page: number): void {
    const requestId = ++this.latestRequest;
    this.loading.set(true);
    this.api.listForAdmin(this.status(), page).subscribe({
      next: (res: AdminPaymentPage) => {
        if (requestId !== this.latestRequest) return;
        this.payments.set(res.content); this.page.set(res.page); this.totalPages.set(res.totalPages);
        this.first.set(res.first); this.last.set(res.last); this.error.set(''); this.loading.set(false);
      },
      error: () => {
        if (requestId !== this.latestRequest) return;
        this.payments.set([]); this.page.set(0); this.totalPages.set(0); this.first.set(true); this.last.set(true);
        this.error.set('Impossible de charger les paiements.'); this.loading.set(false);
      },
    });
  }
}
