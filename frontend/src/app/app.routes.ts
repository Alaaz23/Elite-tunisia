import { Routes } from '@angular/router';
import { authGuard } from './core/guards/auth.guard';
import { roleGuard } from './core/guards/role.guard';
import { AdminLayoutComponent } from './layout/admin-layout/admin-layout.component';
import { CustomerLayoutComponent } from './layout/customer-layout/customer-layout.component';
import { PartnerLayoutComponent } from './layout/partner-layout/partner-layout.component';
import { PublicLayoutComponent } from './layout/public-layout/public-layout.component';

const page = () => import('./shared/components/page-placeholder/page-placeholder.component').then((module) => module.PagePlaceholderComponent);
const home = () => import('./features/home/home.component').then((module) => module.HomeComponent);
const login = () => import('./features/auth/login.component').then((module) => module.LoginComponent);
const register = () => import('./features/auth/register.component').then((module) => module.RegisterComponent);
const customerDashboard = () => import('./features/customer/customer-dashboard.component').then((module) => module.CustomerDashboardComponent);
const customerProfile = () => import('./features/customer/customer-profile.component').then((module) => module.CustomerProfileComponent);
const customerInvoices = () => import('./features/customer/customer-invoices.component').then((module) => module.CustomerInvoicesComponent);
const customerInvoiceDetail = () => import('./features/customer/customer-invoice-detail.component').then((module) => module.CustomerInvoiceDetailComponent);
const adminUsers = () => import('./features/admin/admin-users.component').then((module) => module.AdminUsersComponent);
const vehicleCatalogue = () => import('./features/vehicles/vehicle-catalogue.component').then((module) => module.VehicleCatalogueComponent);
const vehicleDetail = () => import('./features/vehicles/vehicle-detail.component').then((module) => module.VehicleDetailComponent);
const taxonomy = () => import('./features/brands/catalogue-taxonomy.component').then((module) => module.CatalogueTaxonomyComponent);
const adminTaxonomy = () => import('./features/admin/admin-taxonomy.component').then((module) => module.AdminTaxonomyComponent);
const adminVehicles = () => import('./features/admin/admin-vehicles.component').then((module) => module.AdminVehiclesComponent);
const adminInvoices = () => import('./features/admin/admin-invoices.component').then((module) => module.AdminInvoicesComponent);
const adminPayments = () => import('./features/admin/admin-payments.component').then((module) => module.AdminPaymentsComponent);
const adminPaymentDetail = () => import('./features/admin/admin-payment-detail.component').then((module) => module.AdminPaymentDetailComponent);
const adminReports = () => import('./features/admin/admin-reports.component').then((module) => module.AdminReportsComponent);
const adminDashboard = () => import('./features/admin/admin-dashboard.component').then((module) => module.AdminDashboardComponent);
const adminDrivers = () => import('./features/admin/admin-drivers.component').then((module) => module.AdminDriversComponent);
const publicServices = () => import('./features/services/public-services.component').then((module) => module.PublicServicesComponent);
const publicInfo = () => import('./shared/components/public-info-page/public-info-page.component').then((module) => module.PublicInfoPageComponent);
const adminServices = () => import('./features/admin/admin-services.component').then((module) => module.AdminServicesComponent);
const adminCustomers = () => import('./features/admin/admin-customers.component').then((module) => module.AdminCustomersComponent);
const adminPartners = () => import('./features/admin/admin-partners.component').then((module) => module.AdminPartnersComponent);
const adminGuarantees = () => import('./features/admin/admin-guarantees.component').then((module) => module.AdminGuaranteesComponent);
const partnerPortal = () => import('./features/partner/partner-portal.component').then((module) => module.PartnerPortalComponent);
const forbidden = () => import('./features/customer/forbidden.component').then((module) => module.ForbiddenComponent);
const bookingsList = () => import('./features/bookings/bookings-list.component').then((module) => module.BookingsListComponent);
const bookingDetail = () => import('./features/bookings/booking-detail.component').then((module) => module.BookingDetailComponent);
const quotesList = () => import('./features/quotes/quotes-list.component').then((module) => module.QuotesListComponent);
const quoteDetail = () => import('./features/quotes/quote-detail.component').then((module) => module.QuoteDetailComponent);
const quoteEditor = () => import('./features/quotes/quote-editor.component').then((module) => module.QuoteEditorComponent);

export const routes: Routes = [
	{
		path: '',
		component: PublicLayoutComponent,
		children: [
			{ path: '', pathMatch: 'full', loadComponent: home },
			{ path: 'vehicles', loadComponent: vehicleCatalogue },
			{ path: 'vehicles/:id', loadComponent: vehicleDetail },
			{ path: 'brands', loadComponent: taxonomy, data: { catalogueType: 'brands' } },
			{ path: 'categories', loadComponent: taxonomy, data: { catalogueType: 'categories' } },
			{
				path: 'chauffeur',
				loadComponent: publicInfo,
				data: {
					content: {
						title: 'Chauffeur privé',
						intro: 'Elite Tunisie propose des véhicules avec tarif chauffeur, consultables dans la flotte. La demande de chauffeur privé n’est pas encore ouverte en ligne.',
						notice: 'Les règles d’affectation et de disponibilité des chauffeurs sont en cours de validation avant ouverture au public.',
						links: [
							{ label: 'Consulter la flotte', path: '/vehicles' },
							{ label: 'Voir les services', path: '/services' },
						],
					},
				},
			},
			{
				path: 'airport-transfer',
				loadComponent: publicInfo,
				data: {
					content: {
						title: 'Transfert aéroport',
						intro: 'Le transfert aéroport avec chauffeur n’est pas encore ouvert en ligne.',
						notice: 'Les règles de disponibilité des chauffeurs sur les transferts restent à confirmer avant ouverture.',
						links: [
							{ label: 'Consulter la flotte', path: '/vehicles' },
							{ label: 'Voir les services', path: '/services' },
						],
					},
				},
			},
			{ path: 'services', loadComponent: publicServices },
			{
				path: 'about',
				loadComponent: publicInfo,
				data: {
					content: {
						title: 'À propos',
						intro: 'Elite Tunisie est une plateforme de location de voitures premium et de services de mobilité haut de gamme en Tunisie.',
						notice: 'La présentation détaillée de l’entreprise sera publiée une fois validée par l’agence.',
						links: [
							{ label: 'Consulter la flotte', path: '/vehicles' },
							{ label: 'Découvrir les marques', path: '/brands' },
						],
					},
				},
			},
			{
				path: 'faq',
				loadComponent: publicInfo,
				data: {
					content: {
						title: 'Questions fréquentes',
						intro: 'Les réponses seront publiées une fois validées par l’agence (conditions de location, paiement, annulation).',
						notice: 'Aucune réponse n’est publiée à ce stade pour éviter toute information non confirmée.',
						links: [{ label: 'Consulter la flotte', path: '/vehicles' }],
					},
				},
			},
			{
				path: 'contact',
				loadComponent: publicInfo,
				data: {
					content: {
						title: 'Contact',
						intro: 'Les coordonnées officielles de l’agence ne sont pas encore publiées sur ce site.',
						notice: 'Aucun formulaire de contact n’est connecté pour le moment.',
						links: [
							{ label: 'Consulter la flotte', path: '/vehicles' },
							{ label: 'Créer un compte', path: '/auth/register' },
						],
					},
				},
			},
			{ path: 'forbidden', loadComponent: forbidden },
		],
	},
	{
		path: 'auth',
		component: PublicLayoutComponent,
		children: [
			{ path: 'login', loadComponent: login },
			{ path: 'admin-login', loadComponent: login, data: { adminMode: true } },
			{ path: 'register', loadComponent: register },
			{ path: 'forgot-password', loadComponent: page, data: { title: 'Mot de passe oublié', description: 'La récupération de compte reste à implémenter.' } },
		],
	},
	{
		path: 'customer',
		component: CustomerLayoutComponent,
		canActivate: [authGuard, roleGuard],
		data: { roles: ['CUSTOMER'] },
		children: [
			{ path: 'dashboard', loadComponent: customerDashboard },
			{ path: 'bookings', loadComponent: bookingsList },
			{ path: 'bookings/:id', loadComponent: bookingDetail },
			{ path: 'quotes', loadComponent: quotesList },
			{ path: 'quotes/:id', loadComponent: quoteDetail },
			{ path: 'invoices', loadComponent: customerInvoices, data: { title: 'Mes factures' } },
			{ path: 'invoices/:id', loadComponent: customerInvoiceDetail },
			{ path: 'profile', loadComponent: customerProfile },
			{ path: 'notifications', loadComponent: page, data: { title: 'Notifications', description: 'Les notifications client restent à implémenter.' } },
			{ path: '', pathMatch: 'full', redirectTo: 'dashboard' },
		],
	},
	{
		path: 'partner',
		component: PartnerLayoutComponent,
		canActivate: [authGuard, roleGuard],
		data: { roles: ['PARTNER'] },
		children: [
			{ path: '', pathMatch: 'full', loadComponent: partnerPortal },
		],
	},
	{
		path: 'admin',
		component: AdminLayoutComponent,
		canActivate: [authGuard, roleGuard],
		data: { roles: ['SUPER_ADMIN', 'MANAGER', 'AGENT', 'CONCIERGE', 'ACCOUNTANT'] },
		children: [
			{ path: '', pathMatch: 'full', loadComponent: adminDashboard, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER', 'ACCOUNTANT'] } },
			{ path: 'vehicles', loadComponent: adminVehicles },
			{ path: 'brands', loadComponent: adminTaxonomy, data: { catalogueType: 'brands' } },
			{ path: 'categories', loadComponent: adminTaxonomy, data: { catalogueType: 'categories' } },
			{ path: 'bookings', loadComponent: bookingsList, data: { adminBookings: true } },
			{ path: 'bookings/:id', loadComponent: bookingDetail, data: { adminBookings: true } },
			{ path: 'customers', loadComponent: adminCustomers, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER'] } },
			{ path: 'drivers', loadComponent: adminDrivers, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER', 'AGENT'] } },
			{ path: 'quotes', loadComponent: quotesList, data: { adminQuotes: true } },
			{ path: 'quotes/new', loadComponent: quoteEditor, canActivate: [roleGuard], data: { adminQuotes: true, roles: ['SUPER_ADMIN','MANAGER','AGENT'] } },
			{ path: 'quotes/:id', loadComponent: quoteDetail, data: { adminQuotes: true } },
			{ path: 'invoices', loadComponent: adminInvoices, data: { title: 'Factures' } },
			{ path: 'payments', loadComponent: adminPayments, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'ACCOUNTANT'] } },
			{ path: 'payments/:id', loadComponent: adminPaymentDetail, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'ACCOUNTANT'] } },
			{ path: 'services', loadComponent: adminServices },
			{ path: 'partners', loadComponent: adminPartners, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER', 'AGENT'] } },
			{ path: 'guarantees', loadComponent: adminGuarantees, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER', 'AGENT'] } },
			{ path: 'users', loadComponent: adminUsers, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN'] } },
			{ path: 'reports', loadComponent: adminReports, canActivate: [roleGuard], data: { roles: ['SUPER_ADMIN', 'MANAGER', 'ACCOUNTANT'] } },
		],
	},
	{ path: '**', redirectTo: '' },
];
