import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { DatePipe } from '@angular/common';
import { forkJoin } from 'rxjs';
import { AdminInvoiceDetail, AdminInvoicePage, AdminInvoiceSummary, InvoiceApiService, InvoiceEvent } from '../../core/services/invoice-api.service';

@Component({selector:'app-admin-invoices', imports:[DatePipe], template:`
  <section class="admin-invoices"><h1>Factures (admin)</h1>
    @if(loading()){<p>Chargement…</p>}
    @if(error()){<p class="alert">{{error()}}</p>}
    @if(!loading() && !error() && invoices().length === 0){<p>Aucune facture.</p>}
    @if(invoices().length > 0){
      <table><thead><tr><th>Référence</th><th>Date d'émission</th><th>Statut</th><th>Montant</th><th>Devise</th><th>Actions</th></tr></thead><tbody>
        @for(inv of invoices();track inv.id){<tr><td>{{inv.reference}}</td><td>{{inv.issuedAt | date:'short'}}</td><td>{{inv.status}}</td><td>{{inv.totalAmount}}</td><td>{{inv.currency}}</td><td><button (click)="select(inv.id)">Détails</button> <button (click)="download(inv.id)">PDF</button></td></tr>}
      </tbody></table>
      <nav><button [disabled]="loading() || first()" (click)="load(page()-1)">Précédent</button> <span>Page {{page()+1}} / {{totalPages()}}</span> <button [disabled]="loading() || last()" (click)="load(page()+1)">Suivant</button></nav>
    }
    @if(detailLoading()){<p>Chargement du détail…</p>}
    @if(detailError()){<p class="alert">{{detailError()}}</p>}
    @if(selected(); as detail){
      <article class="invoice-detail"><h2>Facture {{detail.reference}}</h2>
        <p>Statut : {{detail.status}}</p>
        <p>Émise le : {{detail.issuedAt | date:'short'}}</p>
        <p>Échéance : {{detail.dueAt ? (detail.dueAt | date:'short') : '—'}}</p>
        <p>Total : {{detail.totalAmount}} {{detail.currency}}</p>
        <table><thead><tr><th>Type</th><th>Description</th><th>Quantité</th><th>Prix unitaire</th><th>Montant</th></tr></thead><tbody>
          @for(line of detail.lines;track line.id){<tr><td>{{line.type}}</td><td>{{line.description}}</td><td>{{line.quantity}}</td><td>{{line.unitPrice}}</td><td>{{line.amount}}</td></tr>}
        </tbody></table>
        <h3>Historique</h3>
        @if(events().length === 0){<p>Aucun événement.</p>}
        <ul>@for(event of events();track event.id){<li>{{event.createdAt | date:'short'}} — {{event.action}} : {{event.message}}</li>}</ul>
      </article>
    }
  </section>`})
export class AdminInvoicesComponent implements OnInit{
  private readonly api=inject(InvoiceApiService);
  private readonly destroyRef=inject(DestroyRef);
  private latestListRequest=0;
  private latestDetailRequest=0;
  protected readonly invoices=signal<AdminInvoiceSummary[]>([]);
  protected readonly loading=signal(true); protected readonly error=signal('');
  protected readonly page=signal(0); protected readonly totalPages=signal(0);
  protected readonly first=signal(true); protected readonly last=signal(true);
  protected readonly selected=signal<AdminInvoiceDetail|null>(null);
  protected readonly events=signal<InvoiceEvent[]>([]);
  protected readonly detailLoading=signal(false); protected readonly detailError=signal('');
  ngOnInit():void{this.load(0)}
  protected load(page:number):void{
    const requestId=++this.latestListRequest;
    this.loading.set(true); this.error.set('');
    this.api.listForAdmin(page).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:(res:AdminInvoicePage)=>{
        if(requestId!==this.latestListRequest) return;
        this.invoices.set(res.content); this.page.set(res.page); this.totalPages.set(res.totalPages);
        this.first.set(res.first); this.last.set(res.last); this.loading.set(false);
      },
      error:()=>{
        if(requestId!==this.latestListRequest) return;
        this.invoices.set([]); this.page.set(0); this.totalPages.set(0); this.first.set(true); this.last.set(true);
        this.error.set('Impossible de charger les factures.'); this.loading.set(false);
      }
    });
  }
  protected select(id:string):void{
    const requestId=++this.latestDetailRequest;
    this.detailLoading.set(true); this.detailError.set(''); this.selected.set(null); this.events.set([]);
    forkJoin({detail:this.api.getForAdmin(id), events:this.api.listEventsForAdmin(id)}).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:({detail,events})=>{
        if(requestId!==this.latestDetailRequest) return;
        this.selected.set(detail);this.events.set(events);this.detailLoading.set(false);
      },
      error:()=>{
        if(requestId!==this.latestDetailRequest) return;
        this.detailError.set('Impossible de charger le détail de la facture.');this.detailLoading.set(false);
      }
    });
  }
  protected download(id:string){this.error.set('');this.api.downloadPdf(id,true).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:resp=>{const blob=resp.body; if(!blob){this.error.set('Téléchargement échoué.');return;} const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='invoice-'+id+'.pdf'; document.body.appendChild(a); a.click(); a.remove(); URL.revokeObjectURL(url);},error:()=>this.error.set('Téléchargement échoué.')});}
}
