import { BreakpointObserver } from '@angular/cdk/layout';
import { TestBed } from '@angular/core/testing';
import { Router, provideRouter, withComponentInputBinding } from '@angular/router';
import { signal } from '@angular/core';
import { MATERIAL_ANIMATIONS } from '@angular/material/core';
import { of } from 'rxjs';
import { App } from './app';
import { ApiStatusService } from './api-status/api-status.service';
import { routes } from '../app.routes';
import { BRIGHTNESS_STORAGE_KEY } from '../theme/theme.service';

describe('App', () => {
  const apiStatus = { status: signal<'checking' | 'up' | 'down'>('checking') };

  beforeEach(async () => {
    localStorage.clear();
    document.documentElement.classList.remove('dark-theme');
    apiStatus.status.set('checking');
    vi.clearAllMocks();
    // jsdom has no element scrolling; the app scrolls its content to the top on each navigation.
    Element.prototype.scrollTo ??= () => undefined;
    await TestBed.configureTestingModule({
      imports: [App],
      providers: [
        { provide: BreakpointObserver, useValue: { observe: () => of({ matches: true }) } },
        { provide: ApiStatusService, useValue: apiStatus },
        { provide: MATERIAL_ANIMATIONS, useValue: { animationsDisabled: true } },
        provideRouter(routes, withComponentInputBinding()),
      ],
    }).compileComponents();
  });

  /** The app, opened at url (the dashboard by default) and settled. */
  async function createApp(url = '/') {
    const fixture = TestBed.createComponent(App);
    fixture.detectChanges();
    await TestBed.inject(Router).navigateByUrl(url);
    fixture.detectChanges();
    await fixture.whenStable();
    fixture.detectChanges();
    return fixture;
  }

  it('shows the dashboard without signing in', async () => {
    const fixture = await createApp();
    expect(fixture.nativeElement.querySelector('mat-sidenav-container')).not.toBeNull();
    expect(fixture.nativeElement.querySelector('main h1').textContent.trim()).toBe('Welcome!');
    expect(fixture.nativeElement.querySelector('button[aria-label="Profile"]')).toBeNull();
    expect(fixture.nativeElement.textContent).not.toMatch(/sign in|sign out|account/i);
  });

  it('lets the logo stand for the title\'s first letter, which is still read out', async () => {
    const fixture = await createApp();
    const title: HTMLElement = fixture.nativeElement.querySelector('mat-toolbar .app-title');
    expect(title.textContent).toBe('Adam Combs - Full Stack Developer');
    expect(title.querySelector('.cdk-visually-hidden')?.textContent).toBe('A');
    expect(fixture.nativeElement.querySelector('mat-toolbar svg.app-logo').getAttribute('aria-hidden')).toBe('true');
  });

  it('starts with the sidenav closed', async () => {
    const fixture = await createApp();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-controls="app-sidenav"]');
    expect(button.getAttribute('aria-expanded')).toBe('false');
  });

  it('credits the developer in the footer', async () => {
    const fixture = await createApp();
    const credit: HTMLElement = fixture.nativeElement.querySelector('footer.app-footer .app-credit');
    expect(credit.textContent?.trim()).toBe('Developed by Adam Combs');
    const name = credit.querySelector('a.app-credit-name') as HTMLAnchorElement;
    expect(name.textContent).toBe('Adam Combs');
    expect(name.href).toBe('https://acombs-dev.com/');
  });

  it('shows the current API health in the footer, not the toolbar', async () => {
    const fixture = await createApp();
    const icon: HTMLElement = fixture.nativeElement.querySelector('footer.app-footer .api-status');
    expect(icon).toBeTruthy();
    expect(fixture.nativeElement.querySelector('mat-toolbar .api-status')).toBeNull();
    expect(icon.getAttribute('aria-label')).toBe('Checking API status');
    expect(icon.textContent?.trim()).toBe('cloud_queue');
    // The label and icon link to the API's Swagger docs in a new tab.
    const link = icon.closest('a.api-link') as HTMLAnchorElement;
    expect(link.href).toMatch(/\/swagger-ui\.html$/);
    expect(link.target).toBe('_blank');
    expect(link.textContent).toContain('API');

    apiStatus.status.set('up');
    fixture.detectChanges();
    expect(icon.getAttribute('aria-label')).toBe('API is up');
    expect(icon.textContent?.trim()).toBe('cloud_done');

    apiStatus.status.set('down');
    fixture.detectChanges();
    expect(icon.getAttribute('aria-label')).toBe('API is unreachable');
    expect(icon.textContent?.trim()).toBe('cloud_off');
  });

  it('groups technology cards into front-end, back-end, cloud, and tools tabs', async () => {
    const fixture = await createApp();
    await fixture.whenStable();
    const tabs: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));
    expect(tabs.map((tab) => tab.textContent?.trim())).toEqual(['Front-end', 'Back-end', 'Cloud', 'Tools']);
    const expected = [
      ['Angular', 'Angular Material', 'Angular CDK', 'Angular Signals', 'TypeScript', 'RxJS', 'Sass', 'SVG',
        'Material Icons & Lato', 'Vitest', 'Angular CLI', 'Node.js & npm'],
      ['Java', 'Spring Boot', 'Spring Boot Actuator', 'Swagger UI', 'JUnit', 'Maven', 'Spring Boot DevTools'],
      ['AWS Lambda', 'Amazon CloudFront', 'Amazon S3', 'AWS Certificate Manager', 'Amazon Route 53', 'AWS CDK', 'Amazon CloudWatch Logs'],
      ['Claude', 'PowerShell scripts', 'GitHub Actions', 'AWS CLI'],
    ];
    const visibleCards = (label: string): HTMLElement[] => Array.from(
      fixture.nativeElement.querySelectorAll(`section.card-grid[aria-label="${label} technologies"] mat-card`),
    );
    for (const [index, tab] of tabs.entries()) {
      tab.click();
      fixture.detectChanges();
      await fixture.whenStable();
      const label = tab.textContent!.trim();
      const cards = visibleCards(label);
      expect(cards.map((card) => card.querySelector('mat-card-title')?.textContent?.trim())).toEqual(expected[index]);
      cards.forEach((card, cardIndex) => {
        expect(card.style.getPropertyValue('--card-index')).toBe(String(cardIndex));
        expect(card.querySelector('mat-card-content p')?.textContent?.trim().length).toBeGreaterThan(50);
        expect(card.querySelector('mat-card-content')?.textContent).not.toMatch(/cognito|account|sign-in|database/i);
        const logo = card.querySelector<HTMLImageElement>('mat-card-header img.technology-logo');
        const icon = card.querySelector<HTMLElement>('mat-card-header mat-icon.technology-icon');
        expect(Boolean(logo) !== Boolean(icon)).toBe(true);
        if (logo) {
          expect(logo.getAttribute('src')).toMatch(/^logos\/[a-z-]+\.svg$/);
          expect(logo.getAttribute('alt')).toBe('');
        } else {
          expect(icon?.textContent?.trim()).toMatch(/^[a-z_]+$/);
          expect(icon?.getAttribute('aria-hidden')).toBe('true');
        }
      });
    }
    const backEnd = visibleCards('Back-end');
    expect(backEnd).toHaveLength(0);
    const tools = visibleCards('Tools');
    expect(tools[0].querySelector('mat-icon.technology-icon')?.textContent?.trim()).toBe('smart_toy');
    expect(tools[0].querySelector('mat-card-content')?.textContent).toContain('starting from the template-0 starter');
    expect(tools[1].querySelector('mat-card-content')?.textContent).toContain('scripts/start-all.ps1');
    tabs[2].click();
    fixture.detectChanges();
    await fixture.whenStable();
    const cloud = visibleCards('Cloud');
    expect(cloud[0].querySelector('mat-icon.technology-icon')?.textContent?.trim()).toBe('bolt');
    expect(cloud[4].querySelector('mat-card-content')?.textContent).toContain('alias records');
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    const backEndCards = visibleCards('Back-end');
    expect(backEndCards[2].querySelector('mat-card-content')?.textContent).toContain('health check');
    expect(backEndCards[3].querySelector('img')?.getAttribute('src')).toBe('logos/swagger.svg');
    expect(backEndCards[4].querySelector('img')?.getAttribute('src')).toBe('logos/junit.svg');
  });

  it('selects technology tabs from the side menu', async () => {
    const fixture = await createApp();
    await fixture.whenStable();
    const navItems: HTMLElement[] = Array.from<HTMLElement>(fixture.nativeElement.querySelectorAll('mat-nav-list a[mat-list-item]:not(.cards-link, .interview-prep-link)'));
    expect(navItems.map((item) => item.querySelector('[matListItemTitle]')?.textContent?.trim()))    .toEqual(['Front-end', 'Back-end', 'Cloud', 'Tools']);
    navItems[2].click();
    fixture.detectChanges();
    await fixture.whenStable();
    const selected = fixture.nativeElement.querySelector('[role="tab"][aria-selected="true"]');
    expect(selected?.textContent?.trim()).toBe('Cloud');
    expect(navItems[2].getAttribute('aria-current')).toBe('page');
    expect(navItems[0].hasAttribute('aria-current')).toBe(false);
    expect(fixture.nativeElement.querySelector('section.card-grid[aria-label="Cloud technologies"]')).not.toBeNull();
  });

  it('links to the Cards and Interview Prep sites last in the side menu', async () => {
    const fixture = await createApp();
    const items: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('mat-nav-list a[mat-list-item]'));
    const [cards, interviewPrep] = items.slice(-2);
    expect(cards.querySelector('[matListItemTitle]')?.textContent?.trim()).toBe('Cards');
    expect(cards.getAttribute('href')).toBe('https://cards.acombs-dev.com/');
    expect(cards.previousElementSibling?.tagName).toBe('MAT-DIVIDER');
    // Its icon shows all four sports, two by two.
    expect(cards.querySelectorAll('svg.cards-icon[matListItemIcon] path').length).toBe(4);
    expect(interviewPrep.querySelector('[matListItemTitle]')?.textContent?.trim()).toBe('Interview Prep');
    expect(interviewPrep.getAttribute('href')).toBe('https://interview-prep.acombs-dev.com/');
    // The book of the Interview Prep logo.
    expect(interviewPrep.querySelector('mat-icon[matListItemIcon]')?.textContent?.trim()).toBe('menu_book');
  });

  it('toggles the sidenav from the hamburger button', async () => {
    const fixture = await createApp();
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-controls="app-sidenav"]');
    button.click();
    fixture.detectChanges();
    expect(button.getAttribute('aria-expanded')).toBe('true');
  });

  it('closes the sidenav from its toolbar', async () => {
    const fixture = await createApp();
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Toggle navigation menu"]');
    toggle.click();
    fixture.detectChanges();
    const close: HTMLButtonElement = fixture.nativeElement.querySelector('mat-sidenav button[aria-label="Close navigation menu"]');
    expect(fixture.nativeElement.querySelector('mat-sidenav mat-toolbar').textContent).toContain('Menu');
    close.click();
    fixture.detectChanges();
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('uses an overlay sidenav on narrow screens', async () => {
    TestBed.overrideProvider(BreakpointObserver, { useValue: { observe: () => of({ matches: false }) } });
    const fixture = await createApp();
    const sidenav = fixture.nativeElement.querySelector('mat-sidenav');
    expect(sidenav.classList.contains('mat-drawer-side')).toBe(false);
    expect(sidenav.classList.contains('mat-sidenav-fixed')).toBe(true);
    const button: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-controls="app-sidenav"]');
    button.click();
    fixture.detectChanges();
    await fixture.whenStable();
    expect(button.getAttribute('aria-expanded')).toBe('true');
    await vi.waitFor(() => expect(document.activeElement).toBe(sidenav.querySelector('h2')));
  });

  it('hides the slider until the brightness icon is clicked and toggles it closed', async () => {
    localStorage.setItem(BRIGHTNESS_STORAGE_KEY, '100');
    const fixture = await createApp();
    const toggle: HTMLButtonElement = fixture.nativeElement.querySelector('button[aria-label="Adjust brightness"]');
    const control: HTMLElement = fixture.nativeElement.querySelector('.brightness-control');
    expect(toggle.querySelector('mat-icon')?.textContent?.trim()).toBe('light_mode');
    expect(control.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
    toggle.click();
    fixture.detectChanges();
    expect(control.hidden).toBe(false);
    expect(toggle.getAttribute('aria-expanded')).toBe('true');
    expect(localStorage.getItem(BRIGHTNESS_STORAGE_KEY)).toBe('100');
    toggle.click();
    fixture.detectChanges();
    expect(control.hidden).toBe(true);
    expect(toggle.getAttribute('aria-expanded')).toBe('false');
  });

  it('adjusts brightness from an unlabeled horizontal slider before the theme button', async () => {
    const fixture = await createApp();
    const control: HTMLElement = fixture.nativeElement.querySelector('.brightness-control');
    (control.nextElementSibling as HTMLButtonElement).click();
    fixture.detectChanges();
    const slider: HTMLInputElement = control.querySelector('input[type="range"]')!;
    expect(slider.getAttribute('aria-orientation')).toBe('horizontal');
    expect(slider.getAttribute('aria-label')).toBe('Brightness');
    expect(control.textContent?.trim()).toBe('');
    expect(control.nextElementSibling?.getAttribute('aria-label')).toBe('Adjust brightness');
    for (const level of [0, 25, 50, 75, 100]) {
      slider.value = String(level);
      slider.dispatchEvent(new Event('input'));
      fixture.detectChanges();
      expect(slider.getAttribute('aria-valuetext')).toBe(`${level}% brightness`);
      expect(document.documentElement.getAttribute('data-brightness')).toBe(String(level));
      expect(control.nextElementSibling?.querySelector('mat-icon')?.textContent?.trim())
        .toBe(level < 45 ? 'dark_mode' : 'light_mode');
    }
  });

  it('places a more-options menu last in the toolbar with About, the API docs being in the footer', async () => {
    const fixture = await createApp();
    const toolbarButtons = fixture.nativeElement.querySelectorAll('.app-content > .app-toolbar > button');
    const more: HTMLButtonElement = toolbarButtons[toolbarButtons.length - 1];
    expect(more.getAttribute('aria-label')).toBe('More options');
    more.click();
    fixture.detectChanges();
    const panel = document.querySelector('.mat-mdc-menu-panel');
    expect(panel?.querySelector('a[mat-menu-item]')).toBeNull();
    const about = Array.from(panel?.querySelectorAll('button') ?? []).find((item) => item.textContent?.includes('About'));
    about?.click();
    fixture.detectChanges();
    const dialog = document.querySelector('[role="dialog"]');
    expect(dialog?.querySelector('h2')?.textContent).toContain('About');
    expect(dialog?.textContent).not.toMatch(/cognito|sign-in/i);
  });
  it('links every technology card to its own page', async () => {
    const fixture = await createApp();
    const links: HTMLAnchorElement[] = Array.from(fixture.nativeElement.querySelectorAll('section.card-grid a.card-link'));
    expect(links[0].getAttribute('href')).toBe('/technologies/angular');
    expect(links[0].querySelector('mat-card mat-card-title')?.textContent?.trim()).toBe('Angular');
    expect(links[0].querySelector('.card-more')?.textContent).toContain('Angular 22.2');
  });

  it('opens a technology page from its card and comes back to the same tab', async () => {
    const fixture = await createApp();
    const tabs: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('[role="tab"]'));
    tabs[1].click();
    fixture.detectChanges();
    await fixture.whenStable();
    const spring: HTMLAnchorElement = fixture.nativeElement.querySelector('section.card-grid[aria-label="Back-end technologies"] a[href="/technologies/spring-boot"]');
    spring.click();
    await fixture.whenStable();
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('main h1')?.textContent?.trim()).toBe('Spring Boot'));
    const page: HTMLElement = fixture.nativeElement.querySelector('main article.technology-page');
    expect(page.querySelector('.version-used')?.textContent).toContain('Version used');
    expect(page.querySelector('.version-used dd')?.textContent?.trim()).toBe('Spring Boot 3.5');
    expect(page.querySelectorAll('.highlights li').length).toBeGreaterThanOrEqual(4);
    const source = page.querySelector<HTMLAnchorElement>('.learn-more a')!;
    expect(source.href).toMatch(/^https:\/\//);
    expect(source.target).toBe('_blank');
    expect(document.title).toBe('Spring Boot - Adam Combs - Full Stack Developer');

    fixture.nativeElement.querySelector('a.back-link').click();
    await fixture.whenStable();
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('main h1')?.textContent?.trim()).toBe('Welcome!'));
    expect(fixture.nativeElement.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Back-end');
  });

  it('returns to the dashboard on the chosen tab from the side menu of a technology page', async () => {
    const fixture = await createApp('/technologies/aws-lambda');
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('main h1')?.textContent?.trim()).toBe('AWS Lambda'));
    const navItems: HTMLElement[] = Array.from(fixture.nativeElement.querySelectorAll('mat-nav-list a[mat-list-item]:not(.cards-link, .interview-prep-link)'));
    // The page's own group is the current one in the menu.
    expect(navItems[2].getAttribute('aria-current')).toBe('page');
    navItems[3].click();
    await fixture.whenStable();
    fixture.detectChanges();
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('[role="tab"][aria-selected="true"]')?.textContent?.trim()).toBe('Tools'));
    expect(TestBed.inject(Router).url).toBe('/');
  });

  it('explains when there is no page for a technology', async () => {
    const fixture = await createApp('/technologies/cobol');
    await vi.waitFor(() => expect(fixture.nativeElement.querySelector('main h1')?.textContent?.trim()).toBe('Technology not found'));
    expect(fixture.nativeElement.querySelector('main .not-found')?.textContent).toContain('"cobol"');
    expect(fixture.nativeElement.querySelector('main a.back-link')?.getAttribute('href')).toBe('/');
  });
});
