import { NextResponse } from 'next/server'
import { ChatContext } from '@/types/chat'
import { supabase } from '@/lib/supabase'

export async function GET() {
  try {
    const { data, error } = await supabase
      .from('learning_contexts')
      .select('*')
      .order('title', { ascending: true })

    if (error) {
      console.error('Error fetching contexts:', error)
      return NextResponse.json({ error: 'Failed to fetch contexts' }, { status: 500 })
    }

    const contexts: ChatContext[] = data?.map((item: any) => ({
      id: item.id,
      title: item.title,
      description: item.description,
      category: item.category,
      difficulty: item.difficulty,
      system_prompt: item.system_prompt,
      icon: item.icon
    })) || []

    return NextResponse.json(contexts)
  } catch (error) {
    console.error('Error in contexts API:', error)
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 })
  }
}
