'use client'

import { useState, useRef, useEffect } from 'react'
import { ChatContext } from '@/types/chat'
import { Canvas, useFrame } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'
import * as THREE from 'three'

interface VideoCallProps {
  context: ChatContext
  onClose: () => void
}

function VTuberAvatar({ isSpeaking }: { isSpeaking: boolean }) {
  const groupRef = useRef<THREE.Group>(null)
  const leftEyeRef = useRef<THREE.Mesh>(null)
  const rightEyeRef = useRef<THREE.Mesh>(null)
  const mouthRef = useRef<THREE.Mesh>(null)
  
  const [blinkState, setBlinkState] = useState(0) // 0: open, 1-6: closing/opening
  const [mouthOpen, setMouthOpen] = useState(0)

  // Blink animation
  useEffect(() => {
    const blinkInterval = setInterval(() => {
      if (Math.random() < 0.02) {
        setBlinkState(1)
      }
    }, 100)

    return () => clearInterval(blinkInterval)
  }, [])

  // Blink state progression
  useEffect(() => {
    if (blinkState > 0) {
      const timer = setTimeout(() => {
        setBlinkState(prev => prev >= 6 ? 0 : prev + 1)
      }, 50)
      return () => clearTimeout(timer)
    }
  }, [blinkState])

  // Mouth animation during speech
  useFrame((state) => {
    if (isSpeaking) {
      const time = state.clock.getElapsedTime()
      setMouthOpen(0.05 + Math.sin(time * 15) * 0.03)
    } else {
      setMouthOpen(0.02)
    }

    // Gentle floating animation
    if (groupRef.current) {
      groupRef.current.position.y = Math.sin(state.clock.getElapsedTime() * 2) * 0.05
      groupRef.current.rotation.y = Math.sin(state.clock.getElapsedTime() * 1.2) * 0.05
    }

    // Apply blink to eyes
    const eyeScale = blinkState > 0 ? 0.1 : 1
    if (leftEyeRef.current) {
      leftEyeRef.current.scale.y = eyeScale
    }
    if (rightEyeRef.current) {
      rightEyeRef.current.scale.y = eyeScale
    }

    // Apply mouth opening
    if (mouthRef.current) {
      mouthRef.current.scale.y = mouthOpen
    }
  })

  return (
    <group ref={groupRef}>
      {/* Head */}
      <mesh>
        <sphereGeometry args={[1, 32, 32]} />
        <meshStandardMaterial color="#ffedd5" />
      </mesh>

      {/* Hair */}
      <mesh position={[0, 0.2, -0.05]}>
        <sphereGeometry args={[1.05, 16, 16]} />
        <meshStandardMaterial color="#6d28d9" />
      </mesh>

      {/* Left Eye */}
      <mesh ref={leftEyeRef} position={[-0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
      </mesh>

      {/* Right Eye */}
      <mesh ref={rightEyeRef} position={[0.35, 0.15, 0.85]}>
        <sphereGeometry args={[0.12, 16, 16]} />
        <meshBasicMaterial color="#1e1b4b" />
      </mesh>

      {/* Eye Highlights */}
      <mesh position={[-0.38, 0.18, 0.95]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>
      <mesh position={[0.32, 0.18, 0.95]}>
        <sphereGeometry args={[0.04, 8, 8]} />
        <meshBasicMaterial color="#ffffff" />
      </mesh>

      {/* Cheeks */}
      <mesh position={[-0.4, -0.1, 0.8]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#f472b6" transparent opacity={0.3} />
      </mesh>
      <mesh position={[0.4, -0.1, 0.8]}>
        <sphereGeometry args={[0.15, 16, 16]} />
        <meshStandardMaterial color="#f472b6" transparent opacity={0.3} />
      </mesh>

      {/* Mouth */}
      <mesh ref={mouthRef} position={[0, -0.35, 0.88]}>
        <boxGeometry args={[0.25, 0.05, 0.1]} />
        <meshBasicMaterial color="#e11d48" />
      </mesh>
    </group>
  )
}

export default function VideoCall({ context, onClose }: VideoCallProps) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [aiResponse, setAiResponse] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [speechRate, setSpeechRate] = useState(1.0)

  const recognitionRef = useRef<any>(null)
  const synthesisRef = useRef<SpeechSynthesis | null>(null)

  useEffect(() => {
    if (typeof window !== 'undefined') {
      synthesisRef.current = window.speechSynthesis

      if ('webkitSpeechRecognition' in window || 'SpeechRecognition' in window) {
        const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition
        recognitionRef.current = new SpeechRecognition()
        recognitionRef.current.continuous = false
        recognitionRef.current.interimResults = false
        recognitionRef.current.lang = 'en-US'

        recognitionRef.current.onresult = (event: any) => {
          const text = event.results[0][0].transcript
          setTranscript(text)
          handleSendMessage(text)
        }

        recognitionRef.current.onerror = (event: any) => {
          console.error('Speech recognition error:', event.error)
          setIsListening(false)
        }

        recognitionRef.current.onend = () => {
          setIsListening(false)
        }
      }
    }

    return () => {
      if (recognitionRef.current) {
        recognitionRef.current.stop()
      }
      if (synthesisRef.current) {
        synthesisRef.current.cancel()
      }
    }
  }, [])

  const handleSendMessage = async (text: string) => {
    if (!text.trim()) return

    setIsLoading(true)
    setTranscript('')

    try {
      const response = await fetch('/api/chat', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          message: text,
          systemPrompt: context.system_prompt,
          conversationHistory: []
        })
      })

      const data = await response.json()

      if (data.error) {
        throw new Error(data.error)
      }

      setAiResponse(data.response)
      speakResponse(data.response)
    } catch (error) {
      console.error('Error sending message:', error)
      setAiResponse('Sorry, I encountered an error. Please try again.')
    } finally {
      setIsLoading(false)
    }
  }

  const speakResponse = (text: string) => {
    if (!synthesisRef.current) return

    synthesisRef.current.cancel()

    const utterance = new SpeechSynthesisUtterance(text)
    utterance.lang = 'en-US'
    utterance.rate = speechRate
    utterance.pitch = 1

    utterance.onstart = () => setIsSpeaking(true)
    utterance.onend = () => setIsSpeaking(false)
    utterance.onerror = () => setIsSpeaking(false)

    synthesisRef.current.speak(utterance)
  }

  const toggleListening = () => {
    if (!recognitionRef.current) {
      alert('Speech recognition is not supported in your browser')
      return
    }

    if (isListening) {
      recognitionRef.current.stop()
      setIsListening(false)
    } else {
      recognitionRef.current.start()
      setIsListening(true)
    }
  }

  const handleEndCall = () => {
    if (recognitionRef.current) {
      recognitionRef.current.stop()
    }
    if (synthesisRef.current) {
      synthesisRef.current.cancel()
    }
    onClose()
  }

  return (
    <div className="fixed inset-0 bg-black bg-opacity-90 flex items-center justify-center z-50">
      <div className="bg-gray-900 rounded-2xl shadow-2xl w-full max-w-5xl h-[650px] flex flex-col border border-gray-800">
        <div className="flex items-center justify-between p-4 border-b border-gray-800 bg-gray-950">
          <div className="flex items-center gap-3">
            <div className="w-3 h-3 rounded-full bg-red-500 animate-ping"></div>
            <div>
              <h2 className="font-semibold text-white">{context.title} - Video Call</h2>
              <p className="text-sm text-gray-400">Interactive 3D VTuber Avatar</p>
            </div>
          </div>
          <button
            onClick={handleEndCall}
            className="px-4 py-2 bg-red-600 text-white rounded-lg hover:bg-red-700 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" />
            </svg>
            End Call
          </button>
        </div>
        
        <div className="flex-1 flex flex-col md:flex-row relative overflow-hidden">
          {/* 3D Avatar Area */}
          <div className="flex-1 bg-gradient-to-b from-gray-900 to-gray-950 relative">
            <Canvas>
              <ambientLight intensity={0.6} />
              <pointLight position={[10, 10, 10]} intensity={1} />
              <VTuberAvatar isSpeaking={isSpeaking} />
              <OrbitControls enableZoom={true} enablePan={true} enableRotate={true} />
            </Canvas>
            
            {/* Subtitles Overlay */}
            <div className="absolute bottom-6 left-4 right-4 bg-black/70 backdrop-blur-md rounded-xl p-4 border border-gray-800">
              <div className="text-xs text-gray-400 uppercase font-semibold mb-1">AI Speech Transcript</div>
              <div className="text-white font-medium">
                {aiResponse || "Hello! I'm ready to practice English with you."}
              </div>
            </div>

            {/* Mic Status Badge */}
            {isListening && (
              <div className="absolute top-4 left-4 bg-emerald-500/20 backdrop-blur-md px-3 py-1.5 rounded-full border border-emerald-500/40 text-emerald-400 text-sm flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></div>
                <span>Listening...</span>
              </div>
            )}
          </div>

          {/* Control Sidebar */}
          <div className="w-full md:w-80 bg-gray-950 border-t md:border-t-0 md:border-l border-gray-800 p-4 flex flex-col gap-4">
            {/* Voice Controls */}
            <div className="space-y-3">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider">Voice Controls</h4>
              
              <button
                onClick={toggleListening}
                className={`w-full py-4 rounded-xl font-semibold flex flex-col items-center justify-center gap-2 transition-all ${
                  isListening
                    ? 'bg-red-600 text-white hover:bg-red-700'
                    : 'bg-gradient-to-r from-indigo-600 to-purple-600 text-white hover:opacity-90'
                }`}
              >
                <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
                  <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
                  </svg>
                </div>
                <span className="text-sm">{isListening ? 'Stop Listening' : 'Click to Speak'}</span>
              </button>

              {/* Speech Rate Control */}
              <div className="bg-gray-900 p-3 rounded-xl border border-gray-800 space-y-2">
                <div className="flex justify-between text-xs text-gray-300">
                  <span>Speech Rate</span>
                  <span>{speechRate.toFixed(1)}x</span>
                </div>
                <input
                  type="range"
                  min="0.7"
                  max="1.3"
                  step="0.1"
                  value={speechRate}
                  onChange={(e) => setSpeechRate(parseFloat(e.target.value))}
                  className="w-full accent-indigo-500"
                />
              </div>
            </div>

            {/* Transcript Display */}
            <div className="flex-1 bg-gray-900 rounded-xl border border-gray-800 p-3 overflow-y-auto">
              <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Conversation</h4>
              <div className="space-y-2 text-sm">
                {transcript && (
                  <div className="text-indigo-400">
                    <span className="text-gray-500 text-xs">You:</span> {transcript}
                  </div>
                )}
                {aiResponse && (
                  <div className="text-emerald-400">
                    <span className="text-gray-500 text-xs">AI:</span> {aiResponse}
                  </div>
                )}
                {isLoading && (
                  <div className="text-yellow-400 animate-pulse">AI is thinking...</div>
                )}
              </div>
            </div>

            {/* Tips */}
            <div className="p-3 rounded-xl bg-indigo-500/10 border border-indigo-500/20 text-xs text-indigo-300">
              <p className="font-semibold mb-1">💡 Tip:</p>
              <p className="text-gray-400">Speak clearly in English. The VTuber will respond in character!</p>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
