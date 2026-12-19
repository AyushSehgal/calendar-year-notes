export type Role = 'owner' | 'editor' | 'viewer'
export type Color = 'blue' | 'red' | 'green' | 'ink'

export interface Member {
  user_id: string
  role: Role
}

export interface Page {
  id: string
  name: string
  year: number
  owner_id: string
  created_at: string
  page_members: Member[]
}

export interface Item {
  id: string
  page_id: string
  month: number
  day: number | null
  end_day: number | null
  time: string | null
  text: string
  value: string | null
  score: number | null
  color: Color
  created_by: string | null
  created_at: string
}

export type ItemDraft = Omit<Item, 'id' | 'page_id' | 'created_by' | 'created_at'>

export interface Profile {
  id: string
  email: string | null
  display_name: string | null
  avatar_url: string | null
}

export interface Invite {
  page_id: string
  email: string
  role: Role
}

export const COLORS: [Color, string][] = [
  ['blue', 'Blue'],
  ['red', 'Red'],
  ['green', 'Green'],
  ['ink', 'Black'],
]

export const MONTHS = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December']
export const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'June', 'July', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec']
