import { serve } from "https://deno.land/std@0.190.0/http/server.ts";
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.50.3';
import { getTrustedClientIp } from '../_shared/client-ip.ts';
import { isValidContactEmail } from '../_shared/contact-validation.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

interface ContactFormData {
  firstName: string;
  lastName: string;
  email: string;
  phone?: string;
  subject: string;
  message: string;
}

// Simple rate limiting using in-memory store
const rateLimitStore = new Map<string, number[]>();
const MAX_REQUESTS = 3;
const WINDOW_MS = 60 * 60 * 1000; // 1 hour

function checkRateLimit(ip: string): boolean {
  const now = Date.now();
  const requests = rateLimitStore.get(ip) || [];
  
  // Filter out old requests
  const recentRequests = requests.filter(time => now - time < WINDOW_MS);
  
  if (recentRequests.length >= MAX_REQUESTS) {
    return false; // Rate limit exceeded
  }
  
  recentRequests.push(now);
  rateLimitStore.set(ip, recentRequests);
  return true;
}

function validateName(name: unknown): name is string {
  if (typeof name !== 'string' || name.length > 50) return false;
  const nameRegex = /^[a-zA-Z\s\-']+$/;
  return name.length >= 1 && name.length <= 50 && nameRegex.test(name);
}

function validatePhone(phone: unknown): phone is string | undefined | null {
  if (phone === undefined || phone === null || phone === '') return true; // Optional field
  if (typeof phone !== 'string' || phone.length > 20) return false;
  const phoneRegex = /^\+?[\d\s\-\(\)]{10,}$/;
  return phone.length <= 20 && phoneRegex.test(phone);
}

function sanitize(input: string): string {
  return input.trim().slice(0, 1000);
}

serve(async (req) => {
  // Handle CORS preflight
  if (req.method === 'OPTIONS') {
    return new Response(null, { headers: corsHeaders });
  }

  if (req.method !== 'POST') {
    return new Response(
      JSON.stringify({ error: 'Method not allowed' }),
      { status: 405, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }

  try {
    // Get client IP for rate limiting
    const clientIP = getTrustedClientIp(req) || 'unknown';
    
    // Check rate limit
    if (!checkRateLimit(clientIP)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests. Please try again in an hour.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Parse and validate request body
    const raw = await req.text();
    if (raw.length > 10000) {
      return new Response(JSON.stringify({ error: 'Request is too large' }), {
        status: 413, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    let value: unknown;
    try { value = JSON.parse(raw); } catch {
      return new Response(JSON.stringify({ error: 'Invalid request' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    if (!value || typeof value !== 'object' || Array.isArray(value)) {
      return new Response(JSON.stringify({ error: 'Invalid request' }), {
        status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' },
      });
    }
    const data = value as Partial<ContactFormData>;

    // Validate all fields
    if (!validateName(data.firstName)) {
      return new Response(
        JSON.stringify({ error: 'Invalid first name' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!validateName(data.lastName)) {
      return new Response(
        JSON.stringify({ error: 'Invalid last name' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!isValidContactEmail(data.email)) {
      return new Response(
        JSON.stringify({ error: 'Invalid email address' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (!validatePhone(data.phone || '')) {
      return new Response(
        JSON.stringify({ error: 'Invalid phone number' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (typeof data.subject !== 'string' || data.subject.length < 3 || data.subject.length > 200) {
      return new Response(
        JSON.stringify({ error: 'Subject must be between 3 and 200 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    if (typeof data.message !== 'string' || data.message.length < 10 || data.message.length > 2000) {
      return new Response(
        JSON.stringify({ error: 'Message must be between 10 and 2000 characters' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    // Sanitize inputs
    const sanitizedData = {
      firstName: sanitize(data.firstName),
      lastName: sanitize(data.lastName),
      email: sanitize(data.email),
      phone: data.phone ? sanitize(data.phone) : null,
      subject: sanitize(data.subject),
      message: sanitize(data.message),
      ip_address: clientIP,
      user_agent: req.headers.get('user-agent')?.slice(0, 500) || null,
    };

    // Initialize Supabase client with service role key
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const supabaseServiceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    
    const supabase = createClient(supabaseUrl, supabaseServiceKey);

    // Insert into database
    const { error: dbError } = await supabase
      .from('contact_submissions')
      .insert([{
        first_name: sanitizedData.firstName,
        last_name: sanitizedData.lastName,
        email: sanitizedData.email,
        phone: sanitizedData.phone,
        subject: sanitizedData.subject,
        message: sanitizedData.message,
        ip_address: sanitizedData.ip_address,
        user_agent: sanitizedData.user_agent,
      }]);

    if (dbError) {
      console.error('Database error:', dbError);
      return new Response(
        JSON.stringify({ error: 'Failed to submit contact form' }),
        { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    return new Response(
      JSON.stringify({ 
        success: true,
        message: 'Thank you for contacting us! We will get back to you soon.' 
      }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );

  } catch (error) {
    console.error('Error processing contact form:', error);
    return new Response(
      JSON.stringify({ error: 'An error occurred processing your request' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
