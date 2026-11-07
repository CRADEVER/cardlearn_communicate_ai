'use client'

import { useState, useRef, useEffect } from 'react'
import { ChatContext } from '@/types/chat'
import { Canvas } from '@react-three/fiber'
import { OrbitControls } from '@react-three/drei'

interface VideoCallProps {
  context: ChatContext
  onClose: () => void
}

function Avatar({ color, isSpeaking }: { color: string; isSpeaking: boolean }) {
  const meshRef = useRef<any>(null)

  useEffect(() => {
    if (meshRef.current) {
      if (isSpeaking) {
        meshRef.current.scale.setScalar(1.1)
      } else {
        meshRef.current.scale.setScalar(1)
      }
    }
  }, [isSpeaking])

  return (
    <mesh ref={meshRef}>
      <sphereGeometry args={[1, 32, 32]} />
      <meshStandardMaterial color={color} />
    </mesh>
  )
}

export default function VideoCall({ context, onClose }: VideoCallProps) {
  const [isListening, setIsListening] = useState(false)
  const [isSpeaking, setIsSpeaking] = useState(false)
  const [transcript, setTranscript] = useState('')
  const [aiResponse, setAiResponse] = useState('')
  const [isLoading, setIsLoading] = useState(false)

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
    utterance.rate = 0.9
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
    <div className="fixed inset-0 bg-black bg-opacity-75 flex items-center justify-center z-50">
      <div className="bg-white rounded-lg shadow-2xl w-full max-w-4xl h-[600px] flex flex-col">
        <div className="flex items-center justify-between p-4 border-b">
          <div className="flex items-center gap-3">
            <span className="text-3xl">{context.icon}</span>
            <div>
              <h2 className="font-semibold text-gray-900">{context.title} - Video Call</h2>
              <p className="text-sm text-gray-500">Interactive 3D Avatar with Voice</p>
            </div>
          </div>
          <button
            onClick={handleEndCall}
            className="px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors flex items-center gap-2"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M16 8l2-2m0 0l2-2m-2 2l-2-2m2 2l2 2M5 3a2 2 0 00-2 2v1c0 8.284 6.716 15 15 15h1a2 2 0 002-2v-3.28a1 1 0 00-.684-.948l-4.493-1.498a1 1 0 00-1.21.502l-1.13 2.257a11.042 11.042 0 01-5.516-5.517l2.257-1.128a1 1 0 00.502-1.21L9.228 3.683A1 1 0 008.279 3H5z" />
            </svg>
            End Call
          </button>
        </div>
        
        <div className="flex-1 bg-gray-900 relative">
          <Canvas>
            <ambientLight intensity={0.5} />
            <pointLight position={[10, 10, 10]} />
            <Avatar color="#4ECDC4" isSpeaking={isSpeaking} />
            <OrbitControls enableZoom={true} enablePan={true} enableRotate={true} />
          </Canvas>
          
          <div className="absolute top-4 left-4 right-4 bg-black bg-opacity-50 rounded-lg p-4 text-white">
            <div className="text-sm text-gray-300 mb-2">
              {isListening ? '🎤 Listening...' : 'Tap microphone to speak'}
            </div>
            {transcript && (
              <div className="text-lg font-medium">{transcript}</div>
            )}
            {aiResponse && (
              <div className="mt-2 text-green-300">
                <div className="text-sm text-gray-400">AI Response:</div>
                <div>{aiResponse}</div>
              </div>
            )}
            {isLoading && (
              <div className="text-yellow-300">AI is thinking...</div>
            )}
          </div>
          
          <div className="absolute bottom-4 left-1/2 transform -translate-x-1/2 flex gap-2">
            <button
              onClick={toggleListening}
              className={`p-4 rounded-full transition-colors ${
                isListening
                  ? 'bg-red-500 text-white hover:bg-red-600'
                  : 'bg-green-500 text-white hover:bg-green-600'
              }`}
            >
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 11a7 7 0 01-7 7m0 0a7 7 0 01-7-7m7 7v4m0 0H8m4 0h4m-4-8a3 3 0 01-3-3V5a3 3 0 116 0v6a3 3 0 01-3 3z" />
              </svg>
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
