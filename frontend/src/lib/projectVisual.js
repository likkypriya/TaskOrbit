import {
  BookOpen, BrainCircuit, CalendarCheck, Code2, FolderKanban, Globe, GraduationCap,
  HeartPulse, HelpCircle, Megaphone, Palette, ShoppingBag, UtensilsCrossed, UserRound,
  Wallet,
} from 'lucide-react'

/**
 * Picks an icon for a project from its name, so every card reads as the thing it
 * is about (events, books, attendance, food, …) instead of the same generic
 * folder.
 *
 * The glyph varies with the topic, but the accent is one theme colour for every
 * project — brand indigo into violet — so all tiles stay consistent with the
 * rest of the product instead of competing with each other.
 *
 * Rules are ordered: the first matching keyword wins, and the most specific
 * topics come before generic words such as "app" or "website".
 */
const THEME_GRADIENT = 'from-brand-500 to-violet-500'
const THEME_SOFT = 'bg-lav-100 text-brand-700'

const RULES = [
  { test: /(event|fest|booking|ticket|conference|seminar|workshop)/, Icon: CalendarCheck },
  { test: /(quiz|trivia|test series|question bank)/, Icon: HelpCircle },
  { test: /(library|book|reading|novel|journal|notes)/, Icon: BookOpen },
  { test: /(machine learning|deep learning|neural|algorithm|dataset|analytics|data science|\bml\b|\bai\b)/, Icon: BrainCircuit },
  { test: /(attendance|student|class|school|college|university|education|course|exam|study)/, Icon: GraduationCap },
  { test: /(portfolio|profile|resume|\bcv\b|personal|blog)/, Icon: UserRound },
  { test: /(hostel|mess|menu|food|cafe|canteen|recipe|restaurant)/, Icon: UtensilsCrossed },
  { test: /(health|fitness|gym|workout|clinic|hospital)/, Icon: HeartPulse },
  { test: /(budget|expense|finance|payment|invoice|wallet|money)/, Icon: Wallet },
  { test: /(shop|store|ecommerce|cart|inventory|product)/, Icon: ShoppingBag },
  { test: /(design|ui|ux|brand|theme|palette)/, Icon: Palette },
  { test: /(marketing|campaign|social|promo|advert)/, Icon: Megaphone },
  { test: /(api|code|developer|software|system|app)/, Icon: Code2 },
  { test: /(website|web|portal|site|dashboard)/, Icon: Globe },
]

const FALLBACK = { Icon: FolderKanban }

export function projectVisual(project) {
  const name = typeof project === 'string' ? project : project?.project_name || ''
  const rule = RULES.find(({ test }) => test.test(name.toLowerCase())) || FALLBACK
  return { Icon: rule.Icon, gradient: THEME_GRADIENT, soft: THEME_SOFT }
}

export default projectVisual
