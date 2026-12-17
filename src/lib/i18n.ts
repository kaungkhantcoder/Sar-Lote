export type Locale = 'en';

export const COPY = {
  en: {
    brand: 'Sar Lote',
    nav: {
      desk: 'Desk',
      components: 'Components',
      tokens: 'Tokens',
      roadmap: 'Roadmap',
    },
    auth: {
      signIn: 'Sign in with Google',
      signingIn: 'Signing in...',
      signOut: 'Sign out',
      signedInAs: 'Signed in',
      guestBannerTitle: 'Browsing in local preview',
      guestBannerBody: 'Sign in with Google to sync your theme preferences, daily goal, and study workspace.',
      syncSuccess: 'Workspace synced to your account.',
      signOutSuccess: 'Signed out cleanly.',
    },
    desk: {
      eyebrow: 'Phase 1 Foundation · Design System & Workspace Shell',
      headline: 'A playful study desk you actually want to come back to.',
      subhead:
        'Sar Lote pairs pastel stationery warmth with focused dark studio clarity. Tune your palette, test the six core interface primitives, and set your daily focus goal.',
      workspaceLabel: 'Active workspace',
      renameWorkspace: 'Rename workspace',
      saveWorkspace: 'Save name',
      dailyGoalLabel: 'Daily focus goal',
      goalUnit: 'min active',
      freeTierNote: 'Free tier · English (i18n-ready) · Gentle streak freezes',
      activePreviewTitle: 'Today’s focus preview',
      addActiveMinute: '+5 active min',
      resetActiveMinutes: 'Reset preview',
    },
    themes: {
      title: 'Palette & appearance',
      lightLabel: 'Light',
      darkLabel: 'Dark',
      matcha: { name: 'Matcha Cream', note: 'Warm paper & botanical green' },
      strawberry: { name: 'Strawberry Milk', note: 'Blush stationery & berry ink' },
      blueberry: { name: 'Blueberry Ink', note: 'Crisp mist paper & cobalt' },
      midnight: { name: 'Midnight Studio', note: 'Obsidian desk & luminous mint' },
    },
    components: {
      sectionTitle: 'Six core components',
      sectionLead: 'Every primitive respects reduced motion, keyboard focus, and WCAG AA contrast across all four palettes.',
      buttonsTitle: '01. Playful Buttons',
      cardsTitle: '02. Tactile Surface Card',
      stickyTitle: '03. Interactive Sticky Note',
      stickersTitle: '04. Die-Cut Stickers',
      ringTitle: '05. Focus Progress Ring',
      modalToastTitle: '06. Accessible Modal & Toasts',
      openModal: 'Open goal settings modal',
      triggerSuccessToast: 'Show saved toast',
      triggerGentleToast: 'Show gentle freeze toast',
      triggerErrorToast: 'Show validation toast',
    },
    roadmap: {
      title: 'Phased build roadmap',
      subtitle: 'Phase 1 is live now. Each upcoming phase unlocks incrementally upon your approval.',
    },
    errors: {
      genericTitle: 'Something went wrong',
      retry: 'Try again',
    },
  },
} as const;

export function getCopy(locale: Locale = 'en') {
  return COPY[locale];
}
