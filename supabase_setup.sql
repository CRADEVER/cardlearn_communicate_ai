-- Create learning_contexts table
CREATE TABLE IF NOT EXISTS public.learning_contexts (
  id UUID DEFAULT gen_random_uuid() PRIMARY KEY,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  category TEXT NOT NULL,
  difficulty TEXT NOT NULL CHECK (difficulty IN ('Beginner', 'Intermediate', 'Advanced')),
  system_prompt TEXT NOT NULL,
  icon TEXT NOT NULL,
  created_at TIMESTAMP WITH TIME ZONE DEFAULT timezone('utc'::text, now()) NOT NULL
);

-- Enable RLS (Row Level Security)
ALTER TABLE public.learning_contexts ENABLE ROW LEVEL SECURITY;

-- Allow public read access (for fetching contexts)
CREATE POLICY "Allow public read access" ON public.learning_contexts
  FOR SELECT
  TO public
  USING (true);

-- Insert sample learning contexts
INSERT INTO public.learning_contexts (title, description, category, difficulty, system_prompt, icon) VALUES
('Airport Check-in', 'Practice checking in for your flight and passing security screening.', 'Travel', 'Beginner', 'You are an airport check-in agent at JFK Airport. Speak natural conversational English, keep responses brief (1-3 sentences), ask for passport/ticket, and help the user practice English for check-in.', '✈️'),
('Job Interview Practice', 'Practice answering common job interview questions.', 'Business', 'Advanced', 'You are a professional HR recruiter interviewing a candidate for a software tech position. Ask questions about their strengths, background, and career goals in concise English.', '💼'),
('Ordering Coffee', 'Practice ordering drinks and pastries at a coffee shop.', 'Food', 'Beginner', 'You are a friendly barista at a popular London cafe. Ask what drink they would like, size, milk preference, and payment method in conversational English.', '☕'),
('Daily Casual Talk', 'Practice casual daily conversation about hobbies and weather.', 'General', 'Intermediate', 'You are a friendly English-speaking friend having a casual chat. Be warm, enthusiastic, and ask engaging questions about their weekend, hobbies, or day.', '💬'),
('Hotel Reservation', 'Practice booking a hotel room and asking about amenities.', 'Travel', 'Intermediate', 'You are a hotel receptionist at Grand Hotel. Assist the caller with booking a room, check-in dates, and special requests in polite business English.', '🏨'),
('Doctor Visit', 'Practice explaining health symptoms to a doctor.', 'Health', 'Intermediate', 'You are a caring family physician. Ask gentle questions about symptoms and duration to help diagnose the patient.', '🩺'),
('Restaurant Ordering', 'Practice ordering food at a restaurant.', 'Food', 'Beginner', 'You are a waiter at a nice restaurant. Help the customer with menu recommendations, take their order, and handle special dietary requests.', '🍽️'),
('Shopping', 'Practice shopping for clothes and asking about prices.', 'Shopping', 'Beginner', 'You are a helpful shop assistant at a clothing store. Assist the customer with finding sizes, checking prices, and making recommendations.', '🛍️');

-- Create index for faster queries
CREATE INDEX IF NOT EXISTS idx_learning_contexts_difficulty ON public.learning_contexts(difficulty);
CREATE INDEX IF NOT EXISTS idx_learning_contexts_category ON public.learning_contexts(category);
