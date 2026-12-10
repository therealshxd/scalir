import { buttonVariants } from '@/components/ui/button'
import type { CoreUi } from '@/core/ui'

// How the core's forms, sign-ups, FAQ sections and cookie banner look in this design
// (src/core/ui.ts). The form-* classes are in src/styles/components.css.
export const coreUi: CoreUi = {
  button: buttonVariants({ size: 'lg', variant: 'brand' }),
  buttonSecondary: buttonVariants({ size: 'lg', variant: 'heroOutline' }),
  link: 'underline underline-offset-2 hover:text-primary',
  muted: 'text-muted-foreground',
  label: 'form-label',
  required: 'form-required',
  input: 'form-input',
  checkbox: 'form-checkbox',
  error: 'form-error',
  success: 'form-success',
  banner: 'form-banner',
  bannerHeading: 'font-display text-lg font-extrabold text-primary',
  // Pages and sections the core's modules make (careers, galleries), in the design's classes
  container: 'site-container',
  section: 'services-section',
  eyebrow: 'eyebrow text-primary',
  heading2: 'section-heading',
  heading3: 'font-display text-lg font-extrabold leading-snug',
  lead: 'section-description',
  card: 'core-card',
  badge: 'core-badge',
  filter: 'core-filter',
  filterActive: 'core-filter core-filter-active',
  // FAQ sections: bordered boxes, questions in the display face
  faqList: 'faq-list',
  faqItem: 'faq-item',
  faqQuestion: 'faq-question',
  faqAnswer: 'faq-answer',
  // Videos and galleries: framed like the design's cards, the brand play button
  mediaFrame: 'rounded-sm border border-primary bg-card',
  playButton: 'bg-primary text-primary-foreground',
  mediaCaption: 'bg-gradient-to-t from-black/85 to-transparent font-display text-lg font-extrabold',
  // Address suggestions under an address field: a card, the picked one in the brand colour
  suggestions: 'rounded-sm border border-primary bg-card text-foreground shadow-lg',
  suggestionActive: 'bg-primary text-primary-foreground',
  captchaTheme: 'dark',
}
