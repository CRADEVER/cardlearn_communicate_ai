import { Canvas } from '@react-three/fiber'
import { Suspense } from 'react'
import CampusGallery from './components/CampusGallery'

interface CampusViewProps {
  onSelectModule: (moduleId: string) => void
}

const CampusView = ({ onSelectModule }: CampusViewProps) => {
  return (
    <div className="relative h-full w-full">
      <Canvas
        camera={{ fov: 62, near: 0.1, far: 300 }}
        dpr={[1, 2]}
        gl={{ 
          antialias: true,
          powerPreference: 'high-performance',
          preserveDrawingBuffer: false
        }}
        className="absolute inset-0 h-full w-full"
      >
        <Suspense fallback={null}>
          <CampusGallery onSelectModule={onSelectModule} />
        </Suspense>
      </Canvas>
    </div>
  )
}

export default CampusView
