/**
 * The class names core components draw with (forms, the cookie banner, the reCAPTCHA notice), so
 * they match each site's design. Each site sets them in src/core.ui.ts. Layout (grids, gaps) is
 * the core's own, in Tailwind classes.
 */
export type CoreUi = {
  /** The main button */
  button: string
  /** A secondary button beside it */
  buttonSecondary: string
  /** A text link inside running text */
  link: string
  /** Small print and descriptions */
  muted: string
  /** A field's label */
  label: string
  /** Marks a required field's label */
  required: string
  /** Text inputs, text areas and drop-downs */
  input: string
  /** Tick boxes */
  checkbox: string
  /**
   * Optional. A span round each input, text area and drop-down, for a design that draws on the
   * field's own edge (a line round it when it is hovered or in use). A field with a mistake in it
   * is `:has([aria-invalid='true'])`.
   */
  control?: string
  /**
   * Optional. With it, drop-downs are the core's own box and list wherever there is a mouse
   * (src/core/forms/Select.tsx), in this base class and its parts (`<base>__button`, `__list`,
   * `__option` and so on, listed there). Without it they are the system's own everywhere.
   */
  select?: string
  /** A chosen answer in a "Select several" field, when `select` is set */
  selectTag?: string
  /** A field's error, and a whole form's */
  error: string
  /** The box a form becomes once sent */
  success: string
  /** The cookie banner's box (it is placed by the core) and its heading */
  banner: string
  bannerHeading: string
  /** FAQ sections (src/core/faqs): the list, each question's box, the question and the answer */
  faqList: string
  faqItem: string
  faqQuestion: string
  faqAnswer: string
  /**
   * Optional. The open and close sign beside a question, for a design that draws its own (a plus
   * that becomes a minus, say): a span holding one empty <i>, in place of the chevron
   */
  faqSign?: string
  /**
   * Pages and sections the core's modules make (galleries, careers): the page width, a section's
   * spacing, small capitals above a heading, section and card headings, a lead paragraph
   */
  container: string
  section: string
  eyebrow: string
  heading2: string
  heading3: string
  lead: string
  /** A card that links somewhere: border, background and its hover (gallery and job cards) */
  card: string
  /** A small label on a card, e.g. a photo count or "Full-time" */
  badge: string
  /** Filter buttons (galleries by category and year, jobs) and the one chosen */
  filter: string
  filterActive: string
  /** A video's or photo's frame (videos, galleries) */
  mediaFrame: string
  /** The round play button over a video's thumbnail */
  playButton: string
  /** A video's title over its thumbnail (on a dark fade, so it stays readable) */
  mediaCaption: string
  /** Address suggestions under an address field (the maps module): the list's box, and the one picked */
  suggestions: string
  suggestionActive: string
  /** Turnstile's box, on the rare visit it asks for a tick */
  captchaTheme: 'light' | 'dark' | 'auto'
}
