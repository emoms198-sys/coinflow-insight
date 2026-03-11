
-- Create audio storage bucket
INSERT INTO storage.buckets (id, name, public) VALUES ('audio', 'audio', true);

-- Allow public read access
CREATE POLICY "Public read access for audio" ON storage.objects FOR SELECT TO public USING (bucket_id = 'audio');

-- Allow authenticated users to upload
CREATE POLICY "Authenticated upload audio" ON storage.objects FOR INSERT TO authenticated WITH CHECK (bucket_id = 'audio');
