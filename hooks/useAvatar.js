import { useCallback, useEffect, useState } from 'react'

export const DEFAULT_NAME = 'Learner'
export const MAX_NAME = 20

export const AVATAR_STYLES = [
  { id: 'chibi', label: 'Cute Chibi', hint: 'Rounded' },
  { id: 'blocky', label: 'Blocky', hint: 'Cubes' },
  { id: 'sphere', label: 'Sphere', hint: 'Simple' },
]

export const AVATAR_COLORS = [
  '#FF477E', // hot
  '#FFD60A', // lemon
  '#FF8FB8', // sakura
  '#86EFAC', // mint
  '#7DD3FC', // sky
  '#C4B5FD', // lavender
  '#FDBA74', // peach
  '#F5F5F4', // milk
]

export const AVATAR_ACCESSORIES = [
  { id: 'none', label: 'None', icon: '🚫' },
  { id: 'cat', label: 'Cat Ears', icon: '🐱' },
  { id: 'bunny', label: 'Bunny Ears', icon: '🐰' },
  { id: 'beret', label: 'Artist Beret', icon: '🎨' },
  { id: 'halo', label: 'Halo', icon: '😇' },
]

export const DEFAULT_AVATAR = {
  name: DEFAULT_NAME,
  style: 'sphere',
  color: '#5F7AB5',
  accessory: 'none',
}

const STORAGE_KEY = 'cradlearn.avatar.v1'

// Name shown on the tag: never empty
export const displayName = avatar => avatar.name.trim() || DEFAULT_NAME

// Accept only known values, so a stale or hand-edited entry can never break the scene
const sanitize = raw => {
  const d = raw && typeof raw === 'object' ? raw : {}
  return {
    name: typeof d.name === 'string' ? d.name.slice(0, MAX_NAME) : DEFAULT_AVATAR.name,
    style: AVATAR_STYLES.some(s => s.id === d.style) ? d.style : DEFAULT_AVATAR.style,
    color: typeof d.color === 'string' && /^#[0-9a-f]{6}$/i.test(d.color) ? d.color : DEFAULT_AVATAR.color,
    accessory: AVATAR_ACCESSORIES.some(a => a.id === d.accessory) ? d.accessory : DEFAULT_AVATAR.accessory,
  }
}

const load = () => {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? sanitize(JSON.parse(raw)) : DEFAULT_AVATAR
  } catch {
    return DEFAULT_AVATAR
  }
}

export const useAvatar = () => {
  const [avatar, setAvatar] = useState(load)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(avatar))
    } catch {
      /* storage unavailable (private mode, quota): the avatar just won't persist */
    }
  }, [avatar])

  const update = useCallback(patch => setAvatar(prev => ({ ...prev, ...patch })), [])
  const reset = useCallback(() => setAvatar(DEFAULT_AVATAR), [])

  return { avatar, update, reset }
}
