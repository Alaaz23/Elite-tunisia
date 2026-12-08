import { ComponentFixture, TestBed } from '@angular/core/testing';
import { ActivatedRoute, provideRouter } from '@angular/router';
import { PublicInfoContent, PublicInfoPageComponent } from './public-info-page.component';

describe('PublicInfoPageComponent', () => {
  const content: PublicInfoContent = {
    title: 'Contact',
    intro: 'Les coordonnées officielles ne sont pas encore publiées.',
    notice: 'Aucun formulaire de contact n’est connecté.',
    links: [{ label: 'Voir la flotte', path: '/vehicles' }],
  };

  let fixture: ComponentFixture<PublicInfoPageComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [PublicInfoPageComponent],
      providers: [provideRouter([]), { provide: ActivatedRoute, useValue: { snapshot: { data: { content } } } }],
    }).compileComponents();
    fixture = TestBed.createComponent(PublicInfoPageComponent);
    fixture.detectChanges();
  });

  it('renders the title, the factual intro and the status notice from route data', () => {
    const element = fixture.nativeElement as HTMLElement;
    expect(element.querySelector('h1')?.textContent).toContain('Contact');
    expect(element.textContent).toContain('Les coordonnées officielles ne sont pas encore publiées.');
    expect(element.querySelector('[role="status"]')?.textContent).toContain('Aucun formulaire de contact');
  });

  it('links only to the destinations provided by the page content', () => {
    const links = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('nav a')) as HTMLAnchorElement[];
    expect(links.map((link) => link.getAttribute('href'))).toEqual(['/vehicles']);
  });
});
