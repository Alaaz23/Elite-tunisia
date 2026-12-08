import { Component, DestroyRef, inject, OnInit, signal } from '@angular/core';
import { takeUntilDestroyed } from '@angular/core/rxjs-interop';
import { FormBuilder, ReactiveFormsModule } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { Quote, QuoteApiService, quoteStatus } from '../../core/services/quote-api.service';
import { BookingApiService, bookingDate, bookingMoney, toBookingInstant } from '../../core/services/booking-api.service';
@Component({selector:'app-quotes-list',imports:[ReactiveFormsModule,RouterLink],template:`
  <section class="quotes-page"><header><h1>{{ admin() ? 'Devis agence' : 'Mes devis' }}</h1><span>{{ total() }} propositions</span></header>
    <form class="filters" [formGroup]="form" (ngSubmit)="search()"><label class="field"><span>Référence devis</span><input formControlName="reference"></label><label class="field"><span>Statut</span><select formControlName="status"><option value="">Tous</option><option value="DRAFT">Brouillon</option><option value="SENT">Envoyé</option><option value="ACCEPTED">Accepté</option><option value="REJECTED">Refusé</option><option value="EXPIRED">Expiré</option><option value="CANCELLED">Annulé</option></select></label>
      @if(admin()){<label class="field"><span>Identifiant client</span><input formControlName="customer"></label><label class="field"><span>Identifiant réservation</span><input formControlName="booking"></label><label class="field"><span>Identifiant véhicule</span><input formControlName="vehicle"></label><label class="field"><span>Créé depuis</span><input type="datetime-local" formControlName="date"></label><label class="field"><span>Validité avant</span><input type="datetime-local" formControlName="validUntil"></label>}
      <button class="button button-secondary" [disabled]="loading()">Rechercher</button></form>
    @if(error()){<p class="alert alert-error" role="alert">{{error()}}</p>} @if(loading()){<p class="loading-state" role="status">Chargement des devis…</p>}
    @if(!loading()&&!error()&&quotes().length===0){<div class="empty-state"><strong>Aucun devis</strong><p>Aucune proposition ne correspond à votre recherche.</p></div>}
    @if(!loading()&&quotes().length>0){<div class="table-wrap"><table><thead><tr><th>Référence</th><th>Version</th><th>Réservation</th><th>Véhicule</th><th>Total</th><th>Validité</th><th>Statut</th></tr></thead><tbody>@for(quote of quotes();track quote.id){<tr><td><a [routerLink]="[admin()?'/admin/quotes':'/customer/quotes',quote.id]">{{quote.reference}}</a></td><td>{{quote.version}}</td><td>{{quote.bookingReference}}</td><td>{{quote.vehicleName}}</td><td>{{money(quote.totalAmount,quote.currency)}}</td><td>{{date(quote.validUntil,quote.businessTimeZone)}}</td><td><span class="badge">{{status(quote.status)}}</span></td></tr>}</tbody></table></div>}
    @if(pages()>1){<nav class="pagination"><button class="button button-secondary" [disabled]="page()===0||loading()" (click)="paginate(page()-1)">Précédent</button><span>{{page()+1}} / {{pages()}}</span><button class="button button-secondary" [disabled]="page()+1>=pages()||loading()" (click)="paginate(page()+1)">Suivant</button></nav>}
  </section>`,styles:`.quotes-page{max-width:1450px;margin:auto;padding:2rem;}header{display:flex;justify-content:space-between;align-items:center;gap:1rem;}h1{font:500 2.4rem var(--font-display);}header span{color:var(--color-muted);font-size:.8rem;}.filters{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:.8rem;align-items:end;margin-bottom:1.5rem;}.field{min-width:0;}.field>span{font-size:.75rem;}input{min-width:0;}td a{color:var(--color-olive);}.pagination{display:flex;justify-content:center;gap:1rem;align-items:center;margin:1rem 0;}@media(max-width:650px){.quotes-page{padding:1.2rem;}.filters{grid-template-columns:1fr;}header{align-items:start;flex-direction:column;}h1{font-size:2rem;}}`})
export class QuotesListComponent implements OnInit {
  private readonly api=inject(QuoteApiService);private readonly bookingApi=inject(BookingApiService);private readonly route=inject(ActivatedRoute);
  private readonly destroyRef=inject(DestroyRef);
  private latestRequest=0;
  protected readonly admin=signal(false);protected readonly quotes=signal<Quote[]>([]);protected readonly total=signal(0);protected readonly pages=signal(0);protected readonly page=signal(0);protected readonly loading=signal(true);protected readonly error=signal('');
  protected readonly date=bookingDate;protected readonly money=bookingMoney;protected readonly status=quoteStatus;private zone='';
  protected readonly form=inject(FormBuilder).nonNullable.group({reference:'',status:'',customer:'',booking:'',vehicle:'',date:'',validUntil:''});
  ngOnInit():void{this.admin.set(this.route.snapshot.data['adminQuotes']===true);this.form.controls.booking.setValue(this.route.snapshot.queryParamMap.get('booking')??'');this.bookingApi.policy().pipe(takeUntilDestroyed(this.destroyRef)).subscribe({next:policy=>this.zone=policy.businessTimeZone,error:()=>this.error.set('Le fuseau métier est indisponible.')});this.load();}
  protected search():void{this.page.set(0);this.load();}protected paginate(page:number):void{this.page.set(page);this.load();}
  private load():void{
    const requestId=++this.latestRequest;
    const fail=(message:string)=>{this.quotes.set([]);this.total.set(0);this.pages.set(0);this.page.set(0);this.loading.set(false);this.error.set(message);};
    const value=this.form.getRawValue();let filters:Record<string,string|number>;
    if((value.date||value.validUntil)&&!this.zone){fail('Fuseau horaire métier indisponible : filtre de date impossible.');return;}
    try{filters={...value,page:this.page(),size:25,date:value.date?toBookingInstant(value.date,this.zone):'',validUntil:value.validUntil?toBookingInstant(value.validUntil,this.zone):''};}
    catch{fail('Dates de filtre invalides.');return;}
    this.loading.set(true);this.error.set('');
    this.api.list(filters,this.admin()).pipe(takeUntilDestroyed(this.destroyRef)).subscribe({
      next:page=>{if(requestId!==this.latestRequest)return;this.quotes.set(page.content);this.total.set(page.totalElements);this.pages.set(page.totalPages);this.loading.set(false);},
      error:error=>{if(requestId!==this.latestRequest)return;fail(error instanceof Error?error.message:'Liste indisponible.');}
    });
  }
}