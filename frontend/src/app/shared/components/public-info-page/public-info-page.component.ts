import { Component, inject } from '@angular/core';
import { ActivatedRoute, RouterLink } from '@angular/router';

export interface PublicInfoLink {
  label: string;
  path: string;
}

export interface PublicInfoContent {
  title: string;
  intro: string;
  notice: string;
  links: PublicInfoLink[];
}

@Component({
  selector: 'app-public-info-page',
  imports: [RouterLink],
  template: `
    <section class="info-page" aria-labelledby="info-title">
      <p class="eyebrow">ELITE TUNISIA <span> / </span> {{ content.title }}</p>
      <h1 id="info-title">{{ content.title }}</h1>
      <p class="intro">{{ content.intro }}</p>
      <div class="state-panel" role="status">
        <span class="state-mark" aria-hidden="true">i</span>
        <p>{{ content.notice }}</p>
      </div>
      @if (content.links.length) {
        <nav class="links" aria-label="Pages utiles">
          @for (link of content.links; track link.path) {
            <a [routerLink]="link.path">{{ link.label }} <span aria-hidden="true">↗</span></a>
          }
        </nav>
      }
    </section>
  `,
  styles: `
    .info-page { max-width: 850px; margin: 0 auto; padding: clamp(4rem, 12vw, 9rem) 1.5rem; }
    .eyebrow { color: var(--color-olive); font-size: .72rem; font-weight: 700; letter-spacing: .12em; }
    .eyebrow span { margin: 0 .5rem; color: var(--color-metal); }
    h1 { max-width: 15ch; margin: 1rem 0; font: 600 clamp(2.7rem, 7vw, 5rem)/1.02 var(--font-display); }
    .intro { max-width: 52ch; color: var(--color-muted); font-size: 1.05rem; line-height: 1.75; }
    .state-panel { display: flex; align-items: center; gap: .9rem; margin-top: 2.5rem; padding: 1rem 1.2rem; border: 1px solid var(--color-line); background: var(--color-paper); }
    .state-panel p { margin: 0; color: var(--color-muted); font-size: .88rem; }
    .state-mark { display: grid; width: 1.6rem; aspect-ratio: 1; flex-shrink: 0; place-items: center; border-radius: 50%; background: var(--color-sage); color: var(--color-ink); font-weight: 700; }
    .links { display: flex; flex-wrap: wrap; gap: 1rem; margin-top: 2rem; }
    .links a { color: var(--color-ink); font-weight: 600; text-decoration: none; border-bottom: 1px solid var(--color-line); padding-bottom: .2rem; }
    .links a:hover, .links a:focus-visible { border-bottom-color: var(--color-olive); }
  `,
})
export class PublicInfoPageComponent {
  private readonly route = inject(ActivatedRoute);
  protected readonly content = this.route.snapshot.data['content'] as PublicInfoContent;
}
