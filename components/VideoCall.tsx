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
    <div className="fixed inset-0 bg-black/90 backdrop-blur-xl z-50 flex flex-col transition-all">
      {/* Call Header */}
      <div className="h-16 border-b border-gray-800 px-6 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-3 h-3 rounded-full bg-red-500 animate-ping"></div>
          <div>
            <h3 className="font-bold text-white text-base">AI Language Tutor - {context.title}</h3>
            <p className="text-xs text-gray-400 flex items-center gap-1">
              <span>Live VTuber Interactive Stream</span> • <span className="text-emerald-400">Connected</span>
            </p>
          </div>
        </div>
        
        <button
          onClick={handleEndCall}
          className="p-2 rounded-xl bg-red-500/20 text-red-400 hover:bg-red-500/30 transition-colors"
        >
          <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Call Body Area */}
      <div className="flex-1 flex flex-col md:flex-row overflow-hidden relative">
        
        {/* Main VTuber Visual Canvas Area */}
        <div className="flex-1 relative bg-gradient-to-b from-gray-950 via-cyber-dark to-gray-950 flex flex-col items-center justify-center p-4">
          
          {/* VTuber Character Interactive Canvas */}
          <div className="relative w-72 h-72 md:w-96 md:h-96 flex items-center justify-center">
            <Canvas>
              <ambientLight intensity={0.6} />
              <pointLight position={[10, 10, 10]} intensity={1} />
              <VTuberAvatar isSpeaking={isSpeaking} />
              <OrbitControls enableZoom={true} enablePan={true} enableRotate={true} />
            </Canvas>

            {/* Avatar Status Tag */}
            <div className="absolute bottom-2 left-1/2 -translate-x-1/2 px-4 py-1 rounded-full bg-black/60 border border-gray-800 backdrop-blur-md text-xs text-gray-300 flex items-center gap-2">
              <span className={`w-2 h-2 rounded-full ${isListening ? 'bg-yellow-400' : isSpeaking ? 'bg-brand-400' : 'bg-emerald-400'}`}></span>
              <span>{isListening ? 'User Speaking...' : isSpeaking ? 'Speaking...' : 'Listening...'}</span>
            </div>
          </div>

          {/* Audio Equalizer Spectrum */}
          <div className="flex items-end gap-1.5 h-8 my-4">
            <div className="w-1.5 bg-brand-500 rounded-full animate-sound-wave" style={{ animationDelay: '0.1s' }}></div>
            <div className="w-1.5 bg-cyber-neon rounded-full animate-sound-wave" style={{ animationDelay: '0.3s' }}></div>
            <div className="w-1.5 bg-emerald-400 rounded-full animate-sound-wave" style={{ animationDelay: '0.2s' }}></div>
            <div className="w-1.5 bg-brand-400 rounded-full animate-sound-wave" style={{ animationDelay: '0.4s' }}></div>
            <div className="w-1.5 bg-purple-400 rounded-full animate-sound-wave" style={{ animationDelay: '0.15s' }}></div>
          </div>

          {/* Live Subtitles / Caption Overlay */}
          <div className="w-full max-w-xl px-4 py-3 rounded-2xl bg-gray-900/80 border border-gray-800 text-center backdrop-blur-md">
            <p className="text-xs text-gray-400 uppercase font-semibold mb-1">AI Speech Transcript</p>
            <p className="text-sm font-medium text-white italic">
              {aiResponse || "Hello! I am ready to practice English with you. What would you like to say?"}
            </p>
          </div>
        </div>

        {/* Call Sidebar: Live Transcript & Voice Controls */}
        <div className="w-full md:w-80 border-t md:border-t-0 md:border-l border-gray-800 bg-gray-950 p-4 flex flex-col gap-4">
          <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider flex items-center gap-2">
            <svg className="w-4 h-4 text-emerald-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
            </svg>
            <span>Real-time Voice Controls</span>
          </h4>

          {/* Big Voice Mic Button */}
          <button
            onClick={toggleListening}
            className={`w-full py-6 rounded-2xl font-semibold flex flex-col items-center justify-center gap-2 shadow-lg transition-all ${
              isListening
                ? 'bg-red-600 text-white hover:bg-red-700'
                : 'bg-gradient-to-r from-brand-600 to-cyber-neon text-white hover:opacity-90'
            }`}
          >
            <div className="w-12 h-12 rounded-full bg-white/20 flex items-center justify-center">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </div>
            <span className="text-sm">{isListening ? 'Stop Listening' : 'Click to Speak (Push to Talk)'}</span>
          </button>

          {/* Audio Synthesis Settings */}
          <div className="bg-gray-900/60 p-3 rounded-xl border border-gray-800 space-y-2 text-xs">
            <div className="flex justify-between text-gray-300">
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
              className="w-full accent-brand-500"
            />

            <div className="flex justify-between text-gray-300 pt-2">
              <span>Voice Accent</span>
              <span>US English</span>
            </div>
          </div>

          {/* Transcript Display */}
          <div className="flex-1 bg-gray-900 rounded-xl border border-gray-800 p-3 overflow-y-auto">
            <h4 className="text-xs font-bold text-gray-400 uppercase tracking-wider mb-2">Conversation</h4>
            <div className="space-y-2 text-sm">
              {transcript && (
                <div className="text-brand-400">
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

          {/* Call Tip */}
          <div className="p-3 rounded-xl bg-brand-500/10 border border-brand-500/20 text-xs text-brand-300 space-y-1">
            <p className="font-semibold flex items-center gap-1">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9.663 17h4.673M12 3v1m6.364 1.636l-.707.707M21 12h-1M4 12H3m3.343-5.657l-.707-.707m2.828 9.9a5 5 0 117.072 0l-.548.547A3.374 3.374 0 0014 18.469V19a2 2 0 11-4 0v-.531c0-.895-.356-1.754-.988-2.386l-.548-.547z" />
              </svg>
              Tip for practice:
            </p>
            <p className="text-gray-400">Speak clearly into your microphone. The VTuber character will parse your speech, correct mistakes, and reply in character!</p>
          </div>
        </div>
      </div>
    </div>
  )
}
