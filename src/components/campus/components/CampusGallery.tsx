import { useCallback, useMemo, useRef, useState } from 'react'
import ModuleBoard from './ModuleBoard'
import Avatar from './Avatar'
import Controls from './Controls'
import World from './World'
import { MIN_SLOTS, slotAt } from '../lib/layout'
import { useFootsteps } from '../hooks/useFootsteps'
import { useAvatar } from '../hooks/useAvatar'

const OVERVIEW = { position: [0, 0, 0] as [number, number, number], rotationY: 0, distance: 0 }

interface IELTSModule {
  id: string
  title: string
  subtitle: string
  description: string
}

const IELTS_MODULES: IELTSModule[] = [
  {
    id: '0',
    title: 'IELTS Speaking Part 1',
    subtitle: 'Introduction & Interview',
    description: 'Practice answering questions about yourself, your work, studies, hobbies, and familiar topics.',
  },
  {
    id: '1',
    title: 'IELTS Speaking Part 2',
    subtitle: 'Cue Card',
    description: 'Speak for 1-2 minutes on a given topic card with key points to cover.',
  },
  {
    id: '2',
    title: 'IELTS Speaking Part 3',
    subtitle: 'Discussion',
    description: 'Discuss more abstract issues related to the Part 2 topic with the examiner.',
  },
  {
    id: '3',
    title: 'Pronunciation Diagnostics',
    subtitle: 'Vietnamese Speaker Focus',
    description: 'Identify and correct common pronunciation errors specific to Vietnamese learners.',
  },
]

interface CampusGalleryProps {
  onSelectModule: (moduleId: string) => void
}

const CampusGallery = ({ onSelectModule }: CampusGalleryProps) => {
  const slotCount = Math.max(IELTS_MODULES.length, MIN_SLOTS)
  const slots = useMemo(
    () => Array.from({ length: slotCount }, (_, i) => slotAt(i)),
    [slotCount]
  )

  const layoutRef = useRef<Record<number, { w: number; h: number; cy: number }>>({})
  const reportLayout = useCallback((index: number, layout: { w: number; h: number; cy: number }) => {
    layoutRef.current[index] = layout
  }, [])

  const [selectedId, setSelectedId] = useState<string | null>(null)
  const [focus, setFocus] = useState<{ kind: 'module' | 'overview'; id?: string } | null>(null)

  const target = useMemo(() => {
    if (focus?.kind === 'overview') return OVERVIEW
    if (selectedId !== null) {
      const idx = parseInt(selectedId)
      if (slots[idx]) {
        return { ...slots[idx], getFrame: () => layoutRef.current[idx] }
      }
    }
    return null
  }, [focus, selectedId, slots])

  const onStep = useFootsteps(true)
  const { avatar } = useAvatar()
  const playerRef = useRef({ x: 0, z: 0, facing: 0, speed: 0, phase: 0, visible: false, tp: 0 })
  const [view, setView] = useState<'first' | 'third'>('first')

  const handleSelectModule = (moduleId: string) => {
    setSelectedId(moduleId)
    setFocus({ kind: 'module', id: moduleId })
  }

  const handleModuleClick = (moduleId: string) => {
    onSelectModule(moduleId)
  }

  const getReservedBottom = useCallback(() => 0, [])

  return (
    <>
      <World artworkCount={IELTS_MODULES.length} />

      {slots.map((slot, i) => {
        const module = IELTS_MODULES[i]
        const isSelected = selectedId === module?.id
        return (
          <ModuleBoard
            key={i}
            id={module?.id || i.toString()}
            title={module?.title || ''}
            subtitle={module?.subtitle || ''}
            description={module?.description || ''}
            slot={slot}
            selected={isSelected}
            onSelect={module ? () => handleModuleClick(module.id) : () => {}}
            onLayout={reportLayout}
            index={i}
          />
        )
      })}

      <Avatar avatar={avatar} playerRef={playerRef} />

      <Controls
        target={target}
        focusKey={focus}
        view={view}
        playerRef={playerRef}
        onStep={onStep}
        getReservedBottom={getReservedBottom}
      />
    </>
  )
}

export default CampusGallery
