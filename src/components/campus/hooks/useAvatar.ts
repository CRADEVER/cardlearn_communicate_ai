import { useState, useCallback } from 'react'

export interface AvatarConfig {
  style: 'sphere' | 'chibi' | 'blocky'
  color: string
  accessory: 'none' | 'cat' | 'bunny' | 'beret' | 'halo'
}

const DEFAULT_AVATAR: AvatarConfig = {
  style: 'sphere',
  color: '#60a5fa',
  accessory: 'none',
}

export const useAvatar = () => {
  const [avatar, setAvatar] = useState<AvatarConfig>(DEFAULT_AVATAR)

  const update = useCallback((updates: Partial<AvatarConfig>) => {
    setAvatar(prev => ({ ...prev, ...updates }))
  }, [])

  const reset = useCallback(() => {
    setAvatar(DEFAULT_AVATAR)
  }, [])

  return { avatar, update, reset }
}

export const displayName = (avatar: AvatarConfig): string => {
  const styleNames = { sphere: 'Student', chibi: 'Learner', blocky: 'Scholar' }
  const accNames = { none: '', cat: 'Cat', bunny: 'Bunny', beret: 'Artist', halo: 'Angel' }
  const acc = accNames[avatar.accessory]
  return `${styleNames[avatar.style]}${acc ? ' ' + acc : ''}`
}
