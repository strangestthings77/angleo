// Shared by Nauka (WordStudy) and Sprawdzian (WordQuiz) so the two look alike.

const pill =
  'inline-flex h-14 w-full items-center justify-center gap-2 rounded-full px-4 text-base font-medium whitespace-nowrap sm:px-6 transition-[background-color,border-color,scale] duration-200 ease-out active:scale-97 focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-accent disabled:opacity-60';
export const inkButton = `${pill} bg-foreground text-background hover:bg-foreground/85`;
export const knownButton = `${pill} bg-success text-background hover:bg-success/90`;
export const repeatButton = `${pill} border border-foreground/20 bg-surface text-foreground hover:border-foreground/50`;

/** "Wróć" above a round. */
export const backButton =
  '-ml-3 inline-flex h-10 shrink-0 items-center gap-1.5 rounded-full px-3 text-sm font-medium text-foreground-muted transition-colors duration-150 hover:bg-surface-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-accent';
