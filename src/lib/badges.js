import { Briefcase, Code, Coffee, GraduationCap, Heart, MapPin, Mic, Moon, Rocket, Server, Star, Users } from 'lucide-react'

/** What members can be. The API knows the same ids. */
export const ROLES = { student: 'Student', professional: 'Working professional', community: 'Community organiser' }

/** Whose badges they are, as a heading in the shop. */
export const GROUPS = { student: 'For students', professional: 'For working professionals', community: 'For communities', '': 'For everyone' }

/** Icons for badges: [label, icon]. The API knows the same ids. */
export const ICONS = {
  cap: ['Graduation cap', GraduationCap], moon: ['Moon', Moon], rocket: ['Rocket', Rocket], case: ['Briefcase', Briefcase], coffee: ['Coffee', Coffee], server: ['Server', Server],
  users: ['People', Users], mic: ['Microphone', Mic], pin: ['Map pin', MapPin], star: ['Star', Star], code: ['Code', Code], heart: ['Heart', Heart],
}
