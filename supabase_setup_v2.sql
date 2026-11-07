-- Updated schema for Chat folder-based structure
-- Each chat context is now stored in its own folder with config.json
-- Supabase will store metadata and sync status

-- Drop old table if exists
DROP TABLE IF EXISTS public.learning_contexts;

-- Create new chat_contexts table for metadata
CREATE TABLE IF NOT EXISTS public.chat_contexts (
  id TEXT PRIMARY KEY, -- Matches folder name (e.g., "airport-check-in")
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  icon TEXT NOT NULL,
  system_prompt TEXT NOT NULL,
  vtuber_model TEXT, -- Future: VTuber model path for each context
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL,
  updated_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS
ALTER TABLE public.chat_contexts ENABLE ROW LEVEL SECURITY;

-- Allow public read access
CREATE POLICY "Allow public read access" ON public.chat_contexts
  FOR SELECT
  TO public
  USING (true);

-- Insert initial contexts from folder structure
INSERT INTO public.chat_contexts (id, title, description, category, difficulty, icon, system_prompt) VALUES
('airport-check-in', 'Airport Check-in', 'Practice checking in for your flight and passing security screening.', 'Travel', 'Beginner', '✈️', 'You are an airport check-in agent at JFK Airport. Speak natural conversational English, keep responses brief (1-3 sentences), ask for passport/ticket, and help the user practice English for check-in.'),
('job-interview', 'Job Interview Practice', 'Practice answering common job interview questions.', 'Business', 'Advanced', '💼', 'You are a professional HR recruiter interviewing a candidate for a software tech position. Ask questions about their strengths, background, and career goals in concise English.'),
('ordering-coffee', 'Ordering Coffee', 'Practice ordering drinks and pastries at a coffee shop.', 'Food', 'Beginner', '☕', 'You are a friendly barista at a popular London cafe. Ask what drink they would like, size, milk preference, and payment method in conversational English.'),
('daily-casual-talk', 'Daily Casual Talk', 'Practice casual daily conversation about hobbies and weather.', 'General', 'Intermediate', '💬', 'You are a friendly English-speaking friend having a casual chat. Be warm, enthusiastic, and ask engaging questions about their weekend, hobbies, or day.'),
('hotel-reservation', 'Hotel Reservation', 'Practice booking a hotel room and asking about amenities.', 'Travel', 'Intermediate', '🏨', 'You are a hotel receptionist at Grand Hotel. Assist the caller with booking a room, check-in dates, and special requests in polite business English.'),
('doctor-visit', 'Doctor Visit', 'Practice explaining health symptoms to a doctor.', 'Health', 'Intermediate', '🩺', 'You are a caring family physician. Ask gentle questions about symptoms and duration to help diagnose the patient.'),
('restaurant-ordering', 'Restaurant Ordering', 'Practice ordering food at a restaurant.', 'Food', 'Beginner', '🍽️', 'You are a waiter at a nice restaurant. Help the customer with menu recommendations, take their order, and handle special dietary requests.'),
('shopping', 'Shopping', 'Practice shopping for clothes and asking about prices.', 'Shopping', 'Beginner', '🛍️', 'You are a helpful shop assistant at a clothing store. Assist the customer with finding sizes, checking prices, and making recommendations.');

-- Create indexes
CREATE INDEX IF NOT EXISTS idx_chat_contexts_difficulty ON public.chat_contexts(difficulty);
CREATE INDEX IF NOT EXISTS idx_chat_contexts_category ON public.chat_contexts(category);
