import {
  Award,
  BadgeCheck,
  BellRing,
  Building2,
  CalendarCheck2,
  Cctv,
  ClipboardList,
  ConciergeBell,
  Dog,
  Eye,
  Footprints,
  Globe2,
  Handshake,
  HeartPulse,
  LifeBuoy,
  Mail,
  MapPin,
  PhoneCall,
  Pin,
  ShieldCheck,
  Siren,
  Target,
  UserRound,
  Users,
  type LucideIcon,
  type LucideProps,
} from 'lucide-react'
import React from 'react'

import type { IconName } from '@/fields/icon'

const icons: Record<IconName, LucideIcon> = {
  award: Award,
  badgeCheck: BadgeCheck,
  bellRing: BellRing,
  building: Building2,
  calendarCheck: CalendarCheck2,
  cctv: Cctv,
  clipboardList: ClipboardList,
  conciergeBell: ConciergeBell,
  dog: Dog,
  eye: Eye,
  footprints: Footprints,
  globe: Globe2,
  handshake: Handshake,
  heartPulse: HeartPulse,
  lifeBuoy: LifeBuoy,
  mail: Mail,
  mapPin: MapPin,
  phoneCall: PhoneCall,
  pin: Pin,
  shieldCheck: ShieldCheck,
  siren: Siren,
  target: Target,
  userRound: UserRound,
  users: Users,
}

export const Icon: React.FC<{ name?: IconName | string | null } & Omit<LucideProps, 'name'>> = ({
  name,
  ...props
}) => {
  const Component = name ? icons[name as IconName] : undefined
  return Component ? <Component aria-hidden="true" {...props} /> : null
}
