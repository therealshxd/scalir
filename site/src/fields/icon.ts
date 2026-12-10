import type { SelectField } from 'payload'

// The icons the Lovable design uses (lucide-react). Rendered by
// src/components/Icon; add the component there when adding an option here.
export const iconOptions = [
  { label: 'Award', value: 'award' },
  { label: 'Badge with tick', value: 'badgeCheck' },
  { label: 'Bell ringing', value: 'bellRing' },
  { label: 'Building', value: 'building' },
  { label: 'Calendar with tick', value: 'calendarCheck' },
  { label: 'CCTV camera', value: 'cctv' },
  { label: 'Clipboard', value: 'clipboardList' },
  { label: 'Concierge bell', value: 'conciergeBell' },
  { label: 'Dog', value: 'dog' },
  { label: 'Eye', value: 'eye' },
  { label: 'Footprints', value: 'footprints' },
  { label: 'Globe', value: 'globe' },
  { label: 'Handshake', value: 'handshake' },
  { label: 'Heart pulse', value: 'heartPulse' },
  { label: 'Lifebuoy', value: 'lifeBuoy' },
  { label: 'Mail', value: 'mail' },
  { label: 'Map pin', value: 'mapPin' },
  { label: 'Phone', value: 'phoneCall' },
  { label: 'Pin', value: 'pin' },
  { label: 'Shield with tick', value: 'shieldCheck' },
  { label: 'Siren', value: 'siren' },
  { label: 'Target', value: 'target' },
  { label: 'Person', value: 'userRound' },
  { label: 'People', value: 'users' },
] as const

export type IconName = (typeof iconOptions)[number]['value']

export const iconField = (overrides: Partial<SelectField> = {}): SelectField =>
  ({
    name: 'icon',
    type: 'select',
    options: [...iconOptions],
    ...overrides,
  }) as SelectField
